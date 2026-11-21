package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/game"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

func TestRecoveryHTTPWebSocketSnapshotsAndHiddenRevisions(t *testing.T) {
	h, db := setup(t)
	srv := httptest.NewServer(h)
	defer srv.Close()
	actors := newGameMatchActors(t, h)
	players, users := actors.players[:5], actors.users[:5]
	room := createLobby(t, players[0], h)
	base := "/api/v1/rooms/" + room.Room.Id
	for i, b := range players {
		if i > 0 {
			expectLobby(t, b, h, "PUT", base+"/members/me", "", 200, "RoomView")
		}
		expectLobby(t, players[0], h, "PUT", base+"/members/"+users[i]+"/seat", fmt.Sprintf(`{"seat":%d}`, i), 204, "")
	}
	for _, b := range players {
		expectLobby(t, b, h, "PUT", base+"/ready", `{"ready":true}`, 204, "")
	}
	sequence := 0
	request := func(b *browser, path string, c any, key string, status int) game.View {
		t.Helper()
		if key == "" {
			sequence++
			key = fmt.Sprintf("123e4567-e89b-42d3-a456-%012d", sequence)
		}
		payload, _ := json.Marshal(c)
		wrapped := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { r.Header.Set("Idempotency-Key", key); h.ServeHTTP(w, r) })
		schema := "GameView"
		if status != 200 {
			schema = "APIError"
		}
		data := expectLobby(t, b, wrapped, "POST", path, string(payload), status, schema)
		var view game.View
		if status == 200 {
			_ = json.Unmarshal(data, &view)
		}
		return view
	}
	request(players[0], base+"/game/start", access.StartGame{}, "", 200)
	finishHTTPDeal(t, h, base, players, users)
	// Keep a second private turn pending while the first effect is applied.
	var timed access.GameRecord
	if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&timed).Error; err != nil {
		t.Fatal(err)
	}
	assignments := []game.Assignment{}
	for i, role := range []string{"imp", "poisoner", "fortuneteller", "chef", "slayer"} {
		assignments = append(assignments, game.Assignment{PlayerID: users[i], Role: role})
	}
	state, err := game.NewForScript("trouble_brewing", timed.State.Players, assignments, []string{"monk", "soldier", "mayor"}, users[4])
	if err != nil {
		t.Fatal(err)
	}
	if err = game.Apply(state, "st", true, game.Command{Kind: "advance"}); err != nil {
		t.Fatal(err)
	}
	state.Program = timed.State.Program
	state.Program.Decisions = map[string]game.Command{}
	state.Program.Timing = nil
	state.StartProgramTiming(time.Now())
	timed.State = state
	if err := db.Save(&timed).Error; err != nil {
		t.Fatal(err)
	}
	dialRoom := func(b *browser) *websocket.Conn {
		t.Helper()
		c, _, err := dial(t, srv.URL, b, testOrigin, []string{"blood.v1"})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.CloseNow() })
		exchange(t, c, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, room.Room.Id)))
		return c
	}
	owner := dialRoom(players[0])
	initial := readLive(t, owner, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
	if !strings.Contains(string(initial), `"viewRevision":"1"`) {
		t.Fatal("Неверная начальная ревизия")
	}
	readLive(t, owner, func(kind string, _ json.RawMessage) bool { return kind == "room.conversations.snapshot" })
	order := game.Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{users[3]}}
	key := "123e4567-e89b-42d3-a456-999999999999"
	request(players[1], base+"/game/commands", order, key, 200)
	turn := readLive(t, owner, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
	if !strings.Contains(string(turn), `"viewRevision":"2"`) ||
		!strings.Contains(string(turn), `"nightTurnSeat":`) || strings.Contains(string(turn), `"timer":`) ||
		strings.Contains(string(turn), `"nightAction":`) || strings.Contains(string(turn), `"poisoned":`) {
		t.Fatal("Смена ночного игрока должна публиковать только номер места и не раскрывать детали хода")
	}
	request(players[1], base+"/game/commands", game.Command{Kind: "rule_query"}, "", 200)
	// Закрытый запрос не порождает кадров и не увеличивает чужую ревизию.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := owner.Write(ctx, websocket.MessageText, []byte(command("ping", `{}`))); err != nil {
		t.Fatal(err)
	}
	var response struct {
		Type    string
		Payload json.RawMessage
	}
	if err := wsjson.Read(ctx, owner, &response); err != nil || response.Type != "pong" {
		t.Fatal("Скрытые события изменили публичный поток", err, response.Type, string(response.Payload))
	}
	request(players[1], base+"/game/commands", game.Command{Kind: "voice_claim", Text: "Общее заявление"}, "", 200)
	public := readLive(t, owner, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
	if !strings.Contains(string(public), `"viewRevision":"3"`) {
		t.Fatal("Ревизия раскрывает количество скрытых событий", string(public))
	}
	conversation := expectLobby(t, players[1], h, "POST", base+"/conversations", fmt.Sprintf(`{"participantId":%q}`, users[2]), 201, "Conversation")
	var private contracts.Conversation
	_ = json.Unmarshal(conversation, &private)
	expectLobby(t, players[1], h, "POST", "/api/v1/conversations/"+private.Id+"/messages", `{"text":"Закрытое сообщение"}`, 201, "Message")
	expectLobby(t, players[1], h, "POST", base+"/messages", `{"text":"Сообщение до сбоя"}`, 201, "Message")
	var before access.GameRecord
	if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&before).Error; err != nil {
		t.Fatal(err)
	}
	// Транспорт и фоновые обработчики закрываются; следующий экземпляр
	// восстанавливает партию до открытия новых соединений, как cmd/api.
	h.(*Handler).Close()
	srv.Close()
	policy := access.New(db)
	if err := policy.RecoverGames(ctx); err != nil {
		t.Fatal(err)
	}
	authService, err := auth.New(db)
	if err != nil {
		t.Fatal(err)
	}
	restarted := New(database.Ready(db), Options{Auth: authService, Access: policy, PublicOrigin: testOrigin, CookieSecure: true})
	defer restarted.Close()
	h = restarted
	srv = httptest.NewServer(h)
	defer srv.Close()
	c := dialRoom(players[1])
	payload := readLive(t, c, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
	var snapshot struct {
		ViewRevision string    `json:"viewRevision"`
		View         game.View `json:"view"`
	}
	if err := json.Unmarshal(payload, &snapshot); err != nil {
		t.Fatal(err)
	}
	if !snapshot.View.RecoveryPaused || snapshot.ViewRevision != "1" || snapshot.View.Self.NightAction != nil || !reflect.DeepEqual(snapshot.View.Players, game.Project(before.State, users[1], false).Players) {
		t.Fatal("Переподключение потеряло выборы, роли, места или паузу")
	}
	for _, secret := range []string{"sequence", "version", "input", "seed", "nightQueue", "decisions", "grimoire", "poisoned"} {
		if strings.Contains(string(payload), `"`+secret+`"`) {
			t.Fatal("Утечка закрытого журнала", secret)
		}
	}
	readLive(t, c, func(kind string, body json.RawMessage) bool {
		return kind == "room.messages.snapshot" && strings.Contains(string(body), "Сообщение до сбоя")
	})
	exchange(t, c, command("conversation.subscribe", fmt.Sprintf(`{"conversationId":%q}`, private.Id)))
	readLive(t, c, func(kind string, body json.RawMessage) bool {
		return kind == "conversation.snapshot" && strings.Contains(string(body), "Закрытое сообщение")
	})
	// Одна команда доставлена по HTTP, повторена по WS с тем же requestId.
	commandPayload, _ := json.Marshal(order)
	message := fmt.Sprintf(`{"version":1,"type":"game.command","requestId":%q,"payload":{"roomId":%q,"command":%s}}`, key, room.Room.Id, commandPayload)
	if response := exchange(t, c, message); !strings.Contains(string(response), `"type":"ack"`) {
		t.Fatal("Повтор потерянного ответа не подтверждён", string(response))
	}
	request(players[1], base+"/game/commands", game.Command{Kind: "resume"}, "", 403)
	view := request(players[0], base+"/game/commands", game.Command{Kind: "resume"}, "", 200)
	if view.RecoveryPaused || view.Grimoire != nil {
		t.Fatal("Создателю выданы чужие секреты или пауза не снята")
	}
	expectLobby(t, players[0], h, "GET", "/api/v1/conversations/"+private.Id+"/messages", "", 403, "APIError")
	var after access.GameRecord
	if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&after).Error; err != nil {
		t.Fatal(err)
	}
	if after.Version != before.Version+2 || !reflect.DeepEqual(before.State.Program.Decisions, after.State.Program.Decisions) || !reflect.DeepEqual(before.State.Players, after.State.Players) {
		t.Fatal("После восстановления повторились действия")
	}
}
