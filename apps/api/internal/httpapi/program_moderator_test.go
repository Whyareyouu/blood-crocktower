package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/game"
	"github.com/coder/websocket"
)

func TestProgramModeratorHandoffAndInterruption(t *testing.T) {
	h, db := setup(t)
	s := h.(*Handler).server
	srv := httptest.NewServer(h)
	defer srv.Close()
	actors := newGameMatchActors(t, h)
	room := createLobby(t, actors.players[0], h)
	id := room.Room.Id
	base := "/api/v1/rooms/" + id
	for i, player := range actors.players[:5] {
		if i > 0 {
			expectLobby(t, player, h, "PUT", base+"/members/me", "", 200, "RoomView")
		}
	}
	for _, player := range actors.players[:5] {
		expectLobby(t, player, h, "PUT", base+"/ready", `{"ready":true}`, 204, "")
	}
	sequence := 0
	request := func(player int, path string, c any, status int) game.View {
		t.Helper()
		sequence++
		payload, _ := json.Marshal(c)
		wrapped := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			r.Header.Set("Idempotency-Key", fmt.Sprintf("123e4567-e89b-42d3-a456-%012d", sequence))
			h.ServeHTTP(w, r)
		})
		schema := "GameView"
		if status != 200 {
			schema = "APIError"
		}
		body := expectLobby(t, actors.players[player], wrapped, "POST", base+"/game/"+path, string(payload), status, schema)
		var view game.View
		if status == 200 {
			_ = json.Unmarshal(body, &view)
		}
		return view
	}
	request(0, "start", access.StartGame{}, 200)
	var sockets [3]*websocket.Conn
	for i := range sockets {
		conn, _, err := dial(t, srv.URL, actors.players[i], testOrigin, []string{"blood.v1"})
		if err != nil {
			t.Fatal(err)
		}
		defer conn.CloseNow()
		sockets[i] = conn
	}
	subscribe := func(player int) {
		exchange(t, sockets[player], command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, id)))
	}
	subscribe(0)
	subscribe(1)
	request(0, "commands", game.Command{Kind: "pause"}, 200)
	request(0, "commands", game.Command{Kind: "program_timer", Durations: &game.ProgramDurations{
		DiscussionMinutes: 20, NightTurnSeconds: 30,
	}}, 200)
	if view := request(0, "commands", game.Command{Kind: "moderator_leave"}, 200); view.Arbitration.Moderator {
		t.Fatal("Создатель сохранил полномочия")
	}
	exchange(t, sockets[0], command("rooms.subscribe", "{}"))
	request(0, "commands", game.Command{Kind: "resume"}, 403)
	if view := request(1, "commands", game.Command{Kind: "resume"}, 200); !view.Arbitration.Moderator ||
		view.Arbitration.Paused || view.Grimoire != nil || view.Arbitration.Durations.NightTurnSeconds != 30 {
		t.Fatalf("Некорректное продолжение после передачи: %+v", view)
	}
	subscribe(2)
	exchange(t, sockets[1], command("rooms.subscribe", "{}"))
	now := time.Now()
	absences := moderatorAbsences{}
	ctx := context.Background()
	if changed, err := s.checkModeratorHandoffs(ctx, absences, now); changed || err != nil {
		t.Fatalf("Полномочия переданы без ожидания: %v", err)
	}
	if changed, err := s.checkModeratorHandoffs(ctx, absences, now.Add(moderatorReconnectGrace)); !changed || err != nil {
		t.Fatalf("Полномочия не переданы после ожидания: %v", err)
	}
	if err := access.New(db).RecoverGames(ctx); err != nil {
		t.Fatal(err)
	}
	request(1, "commands", game.Command{Kind: "resume"}, 403)
	if view := request(2, "commands", game.Command{Kind: "resume"}, 200); view.RecoveryPaused {
		t.Fatal("Новый модератор не смог продолжить восстановленную раздачу")
	}
	if err := access.New(db).RecoverGames(ctx); err != nil {
		t.Fatal(err)
	}
	subscribe(1)
	view := request(2, "commands", game.Command{Kind: "propose", Ability: "end_game", Reason: "Нет связи с участниками."}, 200)
	q := view.Arbitration.Proposals[0]
	if !view.RecoveryPaused || !reflect.DeepEqual(q.Eligible, []string{actors.users[1]}) || q.Threshold != 1 {
		t.Fatalf("Неверный состав голосующих: %+v", q)
	}
	request(0, "commands", game.Command{Kind: "proposal_vote", ProposalID: q.ID, Yes: true}, 403)
	view = request(1, "commands", game.Command{Kind: "proposal_vote", ProposalID: q.ID, Yes: true}, 200)
	if view.Phase != "finished" || view.InterruptedReason != "Нет связи с участниками." || view.Winner != "" || view.Result != nil {
		t.Fatalf("Партия не прервана: %+v", view)
	}
	history, err := access.New(db).AccountHistory(ctx, actors.users[1])
	if err != nil || len(history.Entries) != 0 {
		t.Fatalf("Прерванная партия попала в статистику: %+v, %v", history, err)
	}
}
