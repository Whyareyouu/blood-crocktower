package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"

	"blood/apps/api/internal/game"
)

func finishHTTPDeal(t *testing.T, h http.Handler, base string, players []*browser, users []string) {
	t.Helper()
	for number := range players {
		data := expectLobby(t, players[0], h, "GET", base+"/game", "", 200, "GameView")
		var view game.View
		if err := json.Unmarshal(data, &view); err != nil {
			t.Fatal(err)
		}
		if view.Deal == nil || view.Deal.TurnID == "" {
			t.Fatal("раздача завершилась преждевременно")
		}
		var picker *browser
		for i, id := range users {
			if id == view.Deal.TurnID {
				picker = players[i]
			}
		}
		if picker == nil {
			t.Fatal("очередь раздачи содержит неизвестного игрока")
		}
		key := fmt.Sprintf("123e4567-e89b-42d3-a456-8888888888%02d", number)
		wrapped := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { r.Header.Set("Idempotency-Key", key); h.ServeHTTP(w, r) })
		expectLobby(t, picker, wrapped, "POST", base+"/game/commands", fmt.Sprintf(`{"kind":"take_card","number":%d}`, number), 200, "GameView")
	}
}
