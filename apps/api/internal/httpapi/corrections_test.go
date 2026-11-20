package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/game"
)

func TestCorrectionVotingHTTPWebSocketAndAutomaticTimeout(t *testing.T) {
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
	request := func(b *browser, path string, c any, status int) game.View {
		t.Helper()
		sequence++
		payload, _ := json.Marshal(c)
		key := fmt.Sprintf("123e4567-e89b-42d3-a456-%012d", sequence)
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
	request(players[0], base+"/game/start", access.StartGame{}, 200)
	finishHTTPDeal(t, h, base, players, users)
	connection, _, err := dial(t, srv.URL, players[1], testOrigin, []string{"blood.v1"})
	if err != nil {
		t.Fatal(err)
	}
	defer connection.CloseNow()
	exchange(t, connection, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, room.Room.Id)))
	readLive(t, connection, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
	proposal := game.Command{Kind: "propose", Ability: "review", Text: "Исправлен разбор публичного события", Reason: "Ошибка в формулировке"}
	view := request(players[0], base+"/game/commands", proposal, 200)
	id := view.Arbitration.Proposals[0].ID
	readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		return kind == "game.snapshot" && strings.Contains(string(payload), id)
	})
	request(players[0], base+"/game/commands", game.Command{Kind: "resume"}, 409)
	request(players[0], base+"/game/commands", game.Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, 403)
	request(actors.players[5], base+"/game/commands", game.Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, 403)
	// First vote travels through WebSocket, the final vote through HTTP.
	response := exchange(t, connection, command("game.command", fmt.Sprintf(`{"roomId":%q,"command":{"kind":"proposal_vote","proposalId":%q,"yes":true}}`, room.Room.Id, id)))
	if !strings.Contains(string(response), `"type":"ack"`) {
		t.Fatal(string(response))
	}
	view = request(players[2], base+"/game/commands", game.Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, 200)
	if view.Arbitration.Proposals[0].Status != "accepted" || view.Arbitration.Paused {
		t.Fatal("Не применено одобренное исправление")
	}
	final := readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		return kind == "game.snapshot" && strings.Contains(string(payload), `"status":"accepted"`)
	})
	for _, secret := range []string{"seed", "nightQueue", "decisions", "grimoire", "poisoned", "wasPaused", "nightIndex"} {
		if strings.Contains(string(final), `"`+secret+`"`) {
			t.Fatal("Утечка через WebSocket", secret)
		}
	}
	request(players[0], base+"/game/commands", proposal, 200)
	// Move the persisted deadline, then wait for the real server worker. No
	// read or game command is used to trigger expiration.
	h.(*Handler).server.stopCorrections()
	<-h.(*Handler).server.correctionsDone
	var record access.GameRecord
	if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&record).Error; err != nil {
		t.Fatal(err)
	}
	record.State.Program.Proposals[1].ExpiresAt = time.Now().Add(-time.Second).UTC().Format(time.RFC3339Nano)
	if err := db.Save(&record).Error; err != nil {
		t.Fatal(err)
	}
	h.(*Handler).server.startCorrectionTimer()
	readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		return kind == "game.snapshot" && strings.Contains(string(payload), `"status":"rejected"`)
	})
	restored, err := access.New(db).GameView(context.Background(), users[0], room.Room.Id)
	if err != nil || restored.Arbitration.Proposals[1].Status != "rejected" {
		t.Fatal("Таймаут не сохранён", err)
	}
	// After all votes against, a third proposal ends before its deadline.
	view = request(players[0], base+"/game/commands", proposal, 200)
	id = view.Arbitration.Proposals[2].ID
	for _, b := range players[1:] {
		view = request(b, base+"/game/commands", game.Command{Kind: "proposal_vote", ProposalID: id}, 200)
	}
	if view.Arbitration.Proposals[2].Status != "rejected" || view.Arbitration.Paused {
		t.Fatal("Последний ответ не завершил голосование досрочно")
	}
}
