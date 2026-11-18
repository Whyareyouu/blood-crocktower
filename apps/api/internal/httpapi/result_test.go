package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

// Reused by complete matches: the message exists before victory, then remains
// private to the same two people through HTTP and WebSocket after victory.
func prepareResultPrivacy(t *testing.T, h http.Handler, wsBase, base string, actors *gameMatchActors, leader *browser) func(game.View) {
	t.Helper()
	const secret = "Личная переписка не раскрывается в итоге"
	data := expectLobby(t, actors.players[1], h, "POST", base+"/conversations", fmt.Sprintf(`{"participantId":%q}`, actors.users[2]), 201, "Conversation")
	var conversation contracts.Conversation
	if err := json.Unmarshal(data, &conversation); err != nil {
		t.Fatal(err)
	}
	chat := "/api/v1/conversations/" + conversation.Id + "/messages"
	expectLobby(t, actors.players[1], h, "POST", chat, `{"text":"`+secret+`"}`, 201, "Message")
	return func(final game.View) {
		t.Helper()
		if final.Result == nil || len(final.Result.Players) != len(actors.users) {
			t.Fatal("Полная партия не получила итог")
		}
		for _, player := range actors.players {
			data := expectLobby(t, player, h, "GET", base+"/game", "", 200, "GameView")
			var view game.View
			if err := json.Unmarshal(data, &view); err != nil {
				t.Fatal(err)
			}
			if view.Result == nil || view.Winner != final.Winner || len(view.Result.Players) != len(final.Result.Players) {
				t.Fatal("Итог потерян при повторном чтении")
			}
			for _, marker := range []string{secret, `"grimoire"`, `"seed"`, `"decisions"`, `"nightQueue"`, `"poisoned"`} {
				if strings.Contains(string(data), marker) {
					t.Fatal("Итог раскрыл секрет", marker)
				}
			}
		}
		for _, participant := range []*browser{actors.players[1], actors.players[2]} {
			data := expectLobby(t, participant, h, "GET", chat, "", 200, "MessageList")
			if !strings.Contains(string(data), secret) {
				t.Fatal("Переписка потеряна после завершения")
			}
		}
		for _, denied := range []*browser{leader, actors.players[3]} {
			data := expectLobby(t, denied, h, "GET", chat, "", 403, "APIError")
			if strings.Contains(string(data), secret) || strings.Contains(string(data), conversation.Id) {
				t.Fatal("Ошибка содержит закрытые данные")
			}
			data = expectLobby(t, denied, h, "GET", base+"/conversations", "", 200, "ConversationList")
			if strings.Contains(string(data), conversation.Id) {
				t.Fatal("Чужая беседа появилась в списке")
			}
		}
		list := expectLobby(t, actors.players[2], h, "GET", "/api/v1/users/me/rooms", "", 200, "RoomList")
		if !strings.Contains(string(list), `"state":"finished"`) {
			t.Fatal("Завершённая партия недоступна в собственном архиве")
		}
		connection, _, err := dial(t, wsBase, leader, testOrigin, []string{"blood.v1"})
		if err != nil {
			t.Fatal(err)
		}
		defer connection.CloseNow()
		response := exchange(t, connection, command("conversation.subscribe", fmt.Sprintf(`{"conversationId":%q}`, conversation.Id)))
		if !strings.Contains(string(response), `"forbidden"`) || strings.Contains(string(response), secret) {
			t.Fatal("Ведущий получил чужую переписку после победы", string(response))
		}
	}
}
