package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/contracts"
	"github.com/coder/websocket"
)

func expectLobby(t *testing.T, b *browser, h http.Handler, method, path, body string, status int, schema string) []byte {
	t.Helper()
	w := b.request(h, method, path, body)
	if w.Code != status {
		t.Fatalf("%s %s: %d %s", method, path, w.Code, w.Body)
	}
	if schema != "" {
		if err := contracts.Validate(schema, w.Body.Bytes()); err != nil {
			t.Fatalf("%s: %v %s", schema, err, w.Body)
		}
	}
	return w.Body.Bytes()
}
func createLobby(t *testing.T, b *browser, h http.Handler) contracts.RoomView {
	t.Helper()
	body := expectLobby(t, b, h, "POST", "/api/v1/rooms", `{"name":"Площадь","mode":"program_storyteller","script":"trouble_brewing","capacity":5}`, 201, "RoomView")
	var view contracts.RoomView
	if err := json.Unmarshal(body, &view); err != nil {
		t.Fatal(err)
	}
	return view
}

func TestLobbyHTTPRoutesAndValidation(t *testing.T) {
	h, _ := setup(t)
	owner, alice, eve := newBrowser(), newBrowser(), newBrowser()
	o := owner.signIn(t, h, "lobby_owner", true)
	a := alice.signIn(t, h, "lobby_alice", true)
	eve.signIn(t, h, "lobby_eve", true)
	for _, body := range []string{`{"name":" ","mode":"program_storyteller","script":"trouble_brewing","capacity":5}`, `{"name":"X","mode":"program_storyteller","script":"trouble_brewing","capacity":21}`, `{"name":"X","mode":"program_storyteller","script":"trouble_brewing","capacity":5,"password":"foo"}`} {
		expectLobby(t, owner, h, "POST", "/api/v1/rooms", body, 400, "APIError")
	}
	view := createLobby(t, owner, h)
	base := "/api/v1/rooms/" + view.Room.Id
	list := expectLobby(t, eve, h, "GET", "/api/v1/rooms?script=trouble_brewing&joinable=true", "", 200, "RoomList")
	if !strings.Contains(string(list), view.Room.Id) {
		t.Fatal("каталог не обновлён")
	}
	expectLobby(t, eve, h, "GET", base, "", 403, "APIError")
	chunked := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.ContentLength = -1
		r.TransferEncoding = []string{"chunked"}
		h.ServeHTTP(w, r)
	})
	expectLobby(t, alice, h, "PUT", base+"/members/me", "{", 400, "APIError")
	expectLobby(t, alice, chunked, "PUT", base+"/members/me", "{", 400, "APIError")
	expectLobby(t, alice, chunked, "PUT", base+"/members/me", "", 200, "RoomView")
	expectLobby(t, alice, h, "PUT", base+"/members/me", "", 200, "RoomView")
	expectLobby(t, alice, h, "PUT", base+"/ready", `{"ready":true}`, 204, "")
	expectLobby(t, owner, h, "PUT", base+"/members/"+o.User.Id+"/seat", `{"seat":1}`, 409, "APIError")
	expectLobby(t, alice, h, "PUT", base+"/members/"+o.User.Id+"/seat", `{"seat":1}`, 403, "APIError")
	expectLobby(t, owner, h, "POST", base+"/messages", `{"text":"Общий привет"}`, 201, "Message")
	expectLobby(t, alice, h, "GET", base+"/messages", "", 200, "MessageList")
	expectLobby(t, alice, h, "GET", base+"/messages?limit=1", "", 200, "MessageList")
	expectLobby(t, alice, h, "GET", base+"/messages?limit=0", "", 400, "APIError")
	expectLobby(t, alice, h, "GET", base+"/messages?limit=abc", "", 400, "APIError")
	expectLobby(t, eve, h, "GET", base+"/messages", "", 403, "APIError")
	body := expectLobby(t, owner, h, "POST", base+"/conversations", fmt.Sprintf(`{"participantId":%q}`, a.User.Id), 201, "Conversation")
	var c contracts.Conversation
	json.Unmarshal(body, &c)
	chat := "/api/v1/conversations/" + c.Id + "/messages"
	expectLobby(t, alice, h, "POST", chat, `{"text":"Личный привет"}`, 201, "Message")
	expectLobby(t, eve, h, "GET", chat, "", 403, "APIError")
	expectLobby(t, eve, h, "POST", chat, `{"text":"Чужое сообщение"}`, 403, "APIError")
	expectLobby(t, owner, h, "GET", base+"/conversations", "", 200, "ConversationList")
	expectLobby(t, owner, h, "DELETE", base+"/members/"+a.User.Id, "", 204, "")
	expectLobby(t, alice, h, "GET", chat, "", 403, "APIError")
	expectLobby(t, owner, h, "PUT", base+"/storyteller", fmt.Sprintf(`{"participantId":%q}`, o.User.Id), 409, "APIError")
	expectLobby(t, eve, h, "PUT", base+"/traveller-requests/me", "", 409, "APIError")
	expectLobby(t, eve, h, "GET", "/api/v1/users/me/traveller-requests", "", 200, "TravellerRequestList")
	expectLobby(t, owner, h, "DELETE", base+"/members/me", "", 204, "")
}

func TestGuestCatalogDoesNotGrantRoomAccess(t *testing.T) {
	h, _ := setup(t)
	owner, guest := newBrowser(), newBrowser()
	owner.signIn(t, h, "public_catalog_owner", true)
	view := createLobby(t, owner, h)
	base := "/api/v1/rooms/" + view.Room.Id
	body := expectLobby(t, guest, h, "GET", "/api/v1/rooms", "", 200, "RoomList")
	if !strings.Contains(string(body), view.Room.Id) {
		t.Fatal("гостю не показана публичная комната")
	}
	expectLobby(t, guest, h, "GET", "/api/v1/rooms?search=несуществующая", "", 200, "RoomList")
	for _, path := range []string{base, base + "/game", base + "/messages", base + "/conversations"} {
		expectLobby(t, guest, h, "GET", path, "", 401, "APIError")
	}
	guest.prepare(t, h)
	expectLobby(t, guest, h, "PUT", base+"/members/me", "", 401, "APIError")
	expectLobby(t, guest, h, "POST", "/api/v1/rooms", `{"name":"Гостевая","mode":"program_storyteller","script":"trouble_brewing","capacity":5}`, 401, "APIError")
}

func TestPrivateRoomRequiresPasswordAndStaysOutOfCatalog(t *testing.T) {
	h, _ := setup(t)
	owner, player, guest := newBrowser(), newBrowser(), newBrowser()
	owner.signIn(t, h, "private_room_owner", true)
	player.signIn(t, h, "private_room_player", true)
	const password = "пароль лобби 123"
	request := fmt.Sprintf(`{"name":"Приватное лобби","mode":"human_storyteller","script":"trouble_brewing","capacity":5,"password":%q}`, password)
	body := expectLobby(t, owner, h, "POST", "/api/v1/rooms", request, 201, "RoomView")
	var view contracts.RoomView
	if err := json.Unmarshal(body, &view); err != nil || !view.Room.Private || strings.Contains(string(body), password) || strings.Contains(string(body), "argon2id") {
		t.Fatal("неверная проекция приватной комнаты")
	}
	base := "/api/v1/rooms/" + view.Room.Id
	for _, browser := range []*browser{owner, player, guest} {
		list := expectLobby(t, browser, h, "GET", "/api/v1/rooms", "", 200, "RoomList")
		if strings.Contains(string(list), view.Room.Id) {
			t.Fatal("приватная комната попала в общий каталог")
		}
	}
	expectLobby(t, player, h, "GET", base, "", 403, "APIError")
	expectLobby(t, player, h, "GET", base+"/watch", "", 403, "APIError")
	expectLobby(t, player, h, "PUT", base+"/members/me", "", 403, "APIError")
	expectLobby(t, player, h, "PUT", base+"/members/me", `{"password":"неверный пароль"}`, 403, "APIError")
	expectLobby(t, player, h, "PUT", base+"/members/me", fmt.Sprintf(`{"password":%q}`, password), 200, "RoomView")
	expectLobby(t, player, h, "GET", base, "", 200, "RoomView")
}

func readLive(t *testing.T, c *websocket.Conn, predicate func(string, json.RawMessage) bool) json.RawMessage {
	t.Helper()
	return readLiveWithin(t, c, 5*time.Second, predicate)
}

func readLiveWithin(t *testing.T, c *websocket.Conn, timeout time.Duration, predicate func(string, json.RawMessage) bool) json.RawMessage {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	for {
		_, data, err := c.Read(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if err := contracts.Validate("ServerMessage", data); err != nil {
			t.Fatalf("невалидный снимок: %v %s", err, data)
		}
		var m struct {
			Type    string          `json:"type"`
			Payload json.RawMessage `json:"payload"`
		}
		if err := json.Unmarshal(data, &m); err != nil {
			t.Fatal(err)
		}
		if predicate(m.Type, m.Payload) {
			return m.Payload
		}
	}
}

func liveLobbyScenario(t *testing.T, h http.Handler, serverURL string) {
	owner, alice, bob := newBrowser(), newBrowser(), newBrowser()
	suffix := fmt.Sprintf("%d", time.Now().UnixNano())
	owner.signIn(t, h, "owner_"+suffix, true)
	a := alice.signIn(t, h, "alice_"+suffix, true)
	b := bob.signIn(t, h, "bob_"+suffix, true)
	dialLive := func(browser *browser) *websocket.Conn {
		c, _, err := dial(t, serverURL, browser, testOrigin, []string{"blood.v1"})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.CloseNow() })
		return c
	}
	co, ca, cb := dialLive(owner), dialLive(alice), dialLive(bob)
	exchange(t, co, command("rooms.subscribe", `{}`))
	readLive(t, co, func(kind string, _ json.RawMessage) bool { return kind == "rooms.snapshot" })
	view := createLobby(t, owner, h)
	id := view.Room.Id
	base := "/api/v1/rooms/" + id
	readLive(t, co, func(kind string, body json.RawMessage) bool {
		return kind == "rooms.snapshot" && strings.Contains(string(body), id)
	})
	for _, browser := range []*browser{alice, bob} {
		expectLobby(t, browser, h, "PUT", base+"/members/me", "", 200, "RoomView")
	}
	for _, c := range []*websocket.Conn{co, ca, cb} {
		exchange(t, c, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, id)))
		readLive(t, c, func(kind string, _ json.RawMessage) bool { return kind == "room.snapshot" })
	}
	// Повторная подписка обязана прислать полный снимок даже без изменения данных.
	exchange(t, ca, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, id)))
	readLive(t, ca, func(kind string, _ json.RawMessage) bool { return kind == "room.snapshot" })
	exchange(t, ca, command("room.seat", fmt.Sprintf(`{"roomId":%q,"seat":3}`, id)))
	readLive(t, cb, func(kind string, body json.RawMessage) bool {
		if kind != "room.snapshot" {
			return false
		}
		var snapshot contracts.RoomSnapshotPayload
		json.Unmarshal(body, &snapshot)
		for _, p := range snapshot.View.Participants {
			if p.User.Id == a.User.Id {
				return p.Seat != nil && *p.Seat == 3
			}
		}
		return false
	})
	exchange(t, ca, command("room.ready", fmt.Sprintf(`{"roomId":%q,"ready":true}`, id)))
	readLive(t, cb, func(kind string, body json.RawMessage) bool {
		return kind == "room.snapshot" && strings.Contains(string(body), `"ready":true`)
	})
	chatBody := expectLobby(t, alice, h, "POST", base+"/conversations", fmt.Sprintf(`{"participantId":%q}`, b.User.Id), 201, "Conversation")
	var conversation contracts.Conversation
	json.Unmarshal(chatBody, &conversation)
	subscribe := command("conversation.subscribe", fmt.Sprintf(`{"conversationId":%q}`, conversation.Id))
	exchange(t, ca, subscribe)
	readLive(t, ca, func(kind string, _ json.RawMessage) bool { return kind == "conversation.snapshot" })
	exchange(t, co, command("ping", `{}`)) // Сбрасываем очередь видимых изменений подготовки.
	privateCommand := command("conversation.message.send", fmt.Sprintf(`{"conversationId":%q,"text":"Приватный секрет"}`, conversation.Id))
	exchange(t, ca, privateCommand)
	var incomingID string
	readLive(t, cb, func(kind string, body json.RawMessage) bool {
		if kind == "conversation.snapshot" || strings.Contains(string(body), "Приватный секрет") {
			t.Fatalf("Закрытая беседа отправила текст без подписки: %s", body)
		}
		var snapshot contracts.ConversationListSnapshotPayload
		if kind != "room.conversations.snapshot" || json.Unmarshal(body, &snapshot) != nil {
			return false
		}
		for _, entry := range snapshot.View.Conversations {
			if entry.Id == conversation.Id && entry.LatestIncomingMessageID != nil {
				incomingID = *entry.LatestIncomingMessageID
				return true
			}
		}
		return false
	})
	sent := expectLobby(t, alice, h, "GET", base+"/conversations", "", 200, "ConversationList")
	var senderList contracts.ConversationList
	if json.Unmarshal(sent, &senderList) != nil || len(senderList.Conversations) != 1 ||
		senderList.Conversations[0].LatestIncomingMessageID != nil {
		t.Fatal("Собственное сообщение отмечено как входящее")
	}
	exchange(t, cb, subscribe)
	readLive(t, cb, func(kind string, body json.RawMessage) bool {
		return kind == "conversation.snapshot" && strings.Contains(string(body), incomingID) &&
			strings.Contains(string(body), "Приватный секрет")
	})
	// У создателя нет даже пустого уведомления или изменения ревизии из-за чужого сообщения.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := co.Write(ctx, websocket.MessageText, []byte(command("ping", `{}`))); err != nil {
		t.Fatal(err)
	}
	_, data, err := co.Read(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), `"type":"pong"`) {
		t.Fatalf("чужая переписка вызвала публичный кадр: %s", data)
	}
	expectLobby(t, owner, h, "GET", "/api/v1/conversations/"+conversation.Id+"/messages", "", 403, "APIError")
	expectLobby(t, owner, h, "DELETE", base+"/members/"+b.User.Id, "", 204, "")
	readLive(t, cb, func(kind string, body json.RawMessage) bool {
		return kind == "error" && strings.Contains(string(body), "forbidden")
	})
	exchange(t, ca, privateCommand) // Повтор не создаёт второе сообщение.
	response := expectLobby(t, alice, h, "GET", "/api/v1/conversations/"+conversation.Id+"/messages", "", 200, "MessageList")
	var history contracts.MessageList
	json.Unmarshal(response, &history)
	if len(history.Messages) != 1 {
		t.Fatal("WS повтор продублировал сообщение")
	}
	// Переподключение выдаёт сохранённую историю без восстановления игрового состояния в памяти.
	reconnected := dialLive(alice)
	exchange(t, reconnected, command("conversation.subscribe", fmt.Sprintf(`{"conversationId":%q}`, conversation.Id)))
	readLive(t, reconnected, func(kind string, body json.RawMessage) bool {
		return kind == "conversation.snapshot" && strings.Contains(string(body), "Приватный секрет")
	})
	expectLobby(t, owner, h, "DELETE", base+"/members/me", "", 204, "")
}

func TestLobbyLiveSynchronizationAndPrivateProjection(t *testing.T) {
	h, _ := setup(t)
	srv := httptest.NewServer(h)
	defer srv.Close()
	liveLobbyScenario(t, h, srv.URL)
}

// Тот же сценарий выполняется через настоящий production Next.js proxy.
func TestLobbyThroughProxy(t *testing.T) {
	base := os.Getenv("SMOKE_WEB_URL")
	if base == "" {
		t.Skip("задайте SMOKE_WEB_URL для проверки запущенного стека")
	}
	upstream, err := url.Parse(base)
	if err != nil {
		t.Fatal(err)
	}
	client := &http.Client{Timeout: 5 * time.Second}
	forward := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		request := r.Clone(r.Context())
		request.RequestURI = ""
		request.URL.Scheme = upstream.Scheme
		request.URL.Host = upstream.Host
		request.Host = upstream.Host
		response, err := client.Do(request)
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		for key, values := range response.Header {
			for _, value := range values {
				w.Header().Add(key, value)
			}
		}
		w.WriteHeader(response.StatusCode)
		if _, err := io.Copy(w, response.Body); err != nil {
			t.Fatal(err)
		}
	})
	liveLobbyScenario(t, forward, base)
}
