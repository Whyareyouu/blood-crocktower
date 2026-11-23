package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

type socketOwner struct {
	hash, userID string
	roomID       string
	events       chan struct{}
}
type socketHub struct {
	mu          sync.Mutex
	connections map[*websocket.Conn]socketOwner
	closing     bool
	active      sync.WaitGroup
}

func (h *socketHub) add(c *websocket.Conn, id auth.Identity) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.connections == nil {
		h.connections = make(map[*websocket.Conn]socketOwner)
	}
	count := 0
	for _, owner := range h.connections {
		if owner.userID == id.User.Id {
			count++
		}
	}
	if h.closing || count >= 4 || len(h.connections) >= 256 {
		return false
	}
	h.connections[c] = socketOwner{hash: id.TokenHash, userID: id.User.Id, events: make(chan struct{}, 1)}
	h.active.Add(1)
	return true
}

func (h *socketHub) remove(c *websocket.Conn) {
	h.mu.Lock()
	delete(h.connections, c)
	h.mu.Unlock()
	h.changed()
	h.active.Done()
}

func (h *socketHub) changed() {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, owner := range h.connections {
		select {
		case owner.events <- struct{}{}:
		default:
		}
	}
}
func (h *socketHub) events(c *websocket.Conn) <-chan struct{} {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.connections[c].events
}
func (h *socketHub) connected(userID string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, owner := range h.connections {
		if owner.userID == userID {
			return true
		}
	}
	return false
}

func (h *socketHub) setRoom(c *websocket.Conn, roomID string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if owner, ok := h.connections[c]; ok {
		owner.roomID = roomID
		h.connections[c] = owner
	}
}

func (h *socketHub) roomPlayers(roomID string) []string {
	h.mu.Lock()
	defer h.mu.Unlock()
	var players []string
	for _, owner := range h.connections {
		if owner.roomID == roomID {
			players = append(players, owner.userID)
		}
	}
	return players
}

func (h *socketHub) subscribedRooms() map[string]bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	rooms := map[string]bool{}
	for _, owner := range h.connections {
		if owner.roomID != "" {
			rooms[owner.roomID] = true
		}
	}
	return rooms
}
func (h *socketHub) revoke(hash string) {
	h.mu.Lock()
	var connections []*websocket.Conn
	for c, owner := range h.connections {
		if owner.hash == hash {
			connections = append(connections, c)
		}
	}
	h.mu.Unlock()
	for _, c := range connections {
		go func() { _ = c.Close(4401, "Сессия завершена") }()
	}
}

func (h *socketHub) closeAll() {
	h.mu.Lock()
	h.closing = true
	var connections []*websocket.Conn
	for c := range h.connections {
		connections = append(connections, c)
	}
	h.mu.Unlock()
	var closing sync.WaitGroup
	for _, c := range connections {
		closing.Add(1)
		go func() {
			defer closing.Done()
			_ = c.Close(1001, "Сервер остановлен")
		}()
	}
	closing.Wait()
	h.active.Wait()
}

func (s *server) websocket(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Origin") != s.options.PublicOrigin || r.URL.RawQuery != "" {
		apiError(w, 403, contracts.ErrorCodeForbidden, "Недопустимый источник соединения.")
		return
	}
	protocolOK := false
	for _, protocol := range strings.Split(r.Header.Get("Sec-WebSocket-Protocol"), ",") {
		if strings.TrimSpace(protocol) == "blood.v1" {
			protocolOK = true
		}
	}
	if !protocolOK {
		apiError(w, 426, contracts.ErrorCodeUnsupportedVersion, "Требуется подпротокол blood.v1.")
		return
	}
	id, ok := s.identity(w, r)
	if !ok {
		return
	}
	if !s.limits.allow("ws-connect:"+id.User.Id, time.Second, 10) {
		limited(w)
		return
	}
	c, err := websocket.Accept(w, r, &websocket.AcceptOptions{Subprotocols: []string{"blood.v1"}, OriginPatterns: []string{s.options.PublicOrigin}})
	if err != nil {
		return
	}
	defer c.CloseNow()
	if !s.sockets.add(c, id) {
		_ = c.Close(1008, "Слишком много соединений")
		return
	}
	defer s.sockets.remove(c)
	s.sockets.changed()
	c.SetReadLimit(64 * 1024)
	ctx, cancel := context.WithCancel(context.Background())
	var workers sync.WaitGroup
	defer func() {
		cancel()
		_ = c.CloseNow()
		workers.Wait()
	}()
	token := cookieValue(r, sessionCookie)
	// Проверяет отзыв и срок даже у молчащего соединения и при другом API-процессе.
	workers.Add(1)
	go func() {
		defer workers.Done()
		ticker := time.NewTicker(time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				check, stop := context.WithTimeout(ctx, 2*time.Second)
				_, err := s.options.Auth.Resolve(check, token)
				stop()
				if err != nil {
					_ = c.Close(4401, "Сессия завершена")
					cancel()
					return
				}
			}
		}
	}()
	views := socketViews{cache: map[string]string{}, revisions: map[string]uint64{}}
	type incoming struct {
		kind websocket.MessageType
		data []byte
		err  error
	}
	reads := make(chan incoming)
	workers.Add(1)
	go func() {
		defer workers.Done()
		for {
			readCtx, stop := context.WithTimeout(ctx, 60*time.Second)
			kind, data, err := c.Read(readCtx)
			stop()
			select {
			case reads <- incoming{kind, data, err}:
			case <-ctx.Done():
				return
			}
			if err != nil {
				return
			}
		}
	}()
	for {
		var frame incoming
		select {
		case <-ctx.Done():
			return
		case <-s.sockets.events(c):
			update, stop := context.WithTimeout(ctx, 5*time.Second)
			err := s.sendViews(update, c, token, id.User.Id, &views)
			stop()
			if err != nil {
				return
			}
			continue
		case frame = <-reads:
		}
		kind, data, err := frame.kind, frame.data, frame.err
		if err != nil {
			return
		}
		if kind != websocket.MessageText {
			_ = c.Close(1008, "Ожидается текстовый JSON")
			return
		}
		commandCtx, done := context.WithTimeout(ctx, 5*time.Second)
		identity, err := s.options.Auth.Resolve(commandCtx, token)
		if err != nil {
			done()
			_ = c.Close(4401, "Сессия завершена")
			return
		}
		if !s.limits.allow("ws-command:"+identity.User.Id, time.Second/5, 20) {
			done()
			_ = c.Close(1008, "Слишком много команд")
			return
		}
		var message struct {
			Version   int    `json:"version"`
			Type      string `json:"type"`
			RequestID string `json:"requestId"`
			Payload   struct {
				RoomID         string       `json:"roomId"`
				ConversationID string       `json:"conversationId"`
				Ready          bool         `json:"ready"`
				Seat           int          `json:"seat"`
				Text           string       `json:"text"`
				Command        game.Command `json:"command"`
			} `json:"payload"`
		}
		if contracts.Validate("ClientMessage", data) != nil || json.Unmarshal(data, &message) != nil {
			err := wsjson.Write(commandCtx, c, contracts.Error{Version: 1, Type: "error", Payload: contracts.APIError{Code: contracts.ErrorCodeInvalidRequest, Message: "Некорректная команда."}})
			done()
			if err != nil {
				return
			}
			continue
		}
		var response any
		if message.Type == "ping" {
			response = contracts.Pong{Version: 1, Type: "pong", Payload: contracts.PongPayload{ServerTime: time.Now().UTC().Format(time.RFC3339Nano)}}
		} else {
			permissionErr := access.ErrDenied
			if s.options.Access != nil {
				switch message.Type {
				case "rooms.subscribe":
					permissionErr = nil
					views.roomID = ""
					s.sockets.setRoom(c, "")
					views.conversationID = ""
					views.rooms = true
					delete(views.cache, "rooms")
				case "room.subscribe":
					permissionErr = s.options.Access.Room(commandCtx, identity.User.Id, message.Payload.RoomID, access.Participate)
					if permissionErr == nil {
						views.roomID = message.Payload.RoomID
						s.sockets.setRoom(c, views.roomID)
						views.conversationID = ""
						delete(views.cache, "room")
						delete(views.cache, "messages")
						delete(views.cache, "conversations")
						delete(views.cache, "game")
					}
				case "conversation.subscribe":
					permissionErr = s.options.Access.Conversation(commandCtx, identity.User.Id, message.Payload.ConversationID)
					if permissionErr == nil {
						views.conversationID = message.Payload.ConversationID
						delete(views.cache, "private")
					}
				case "room.ready":
					permissionErr = s.options.Access.Ready(commandCtx, identity.User.Id, message.Payload.RoomID, message.Payload.Ready)
				case "game.command":
					_, permissionErr = s.gameCommand(commandCtx, identity.User.Id, message.Payload.RoomID, message.RequestID, message.Payload.Command)
					if message.Payload.Command.Kind == "proposal_vote" {
						// A rejected late vote may have committed the timeout.
						s.sockets.changed()
					}
				case "room.seat":
					permissionErr = s.options.Access.Seat(commandCtx, identity.User.Id, message.Payload.RoomID, identity.User.Id, message.Payload.Seat)
				case "room.message.send":
					_, permissionErr = s.options.Access.Send(commandCtx, identity.User.Id, message.Payload.RoomID, "", message.Payload.Text, message.RequestID)
				case "conversation.message.send":
					_, permissionErr = s.options.Access.Send(commandCtx, identity.User.Id, "", message.Payload.ConversationID, message.Payload.Text, message.RequestID)
				}
			}
			if permissionErr == nil {
				response = contracts.Ack{Version: 1, Type: "ack", RequestID: message.RequestID, Payload: contracts.AckPayload{}}
				if !strings.HasSuffix(message.Type, "subscribe") {
					s.sockets.changed()
				}
			} else {
				response = contracts.Error{Version: 1, Type: "error", RequestID: &message.RequestID, Payload: lobbyError(permissionErr)}
			}
		}
		// Перед ответом повторно проверяем сессию; отзыв прерывает запись.
		// sendViews отдельно формирует разрешённую персональную проекцию.
		_, err = s.options.Auth.Resolve(commandCtx, token)
		if err == nil {
			err = wsjson.Write(commandCtx, c, response)
		}
		if err == nil {
			err = s.sendViews(commandCtx, c, token, identity.User.Id, &views)
		}
		done()
		if err != nil {
			return
		}
	}
}
