package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

// Состояние принадлежит единственному циклу соединения. Ревизии локальны
// потоку: чужое сообщение не меняет ни кадры, ни ревизию публичного снимка.
type socketViews struct {
	rooms                  bool
	roomID, conversationID string
	cache                  map[string]string
	revisions              map[string]uint64
}

func (s *server) sendViews(ctx context.Context, c *websocket.Conn, token, userID string, v *socketViews) error {
	if s.options.Access == nil {
		return nil
	}
	emit := func(stream string, body any, envelope func(string) any) error {
		cacheBody := body
		if view, ok := body.(*game.View); ok && view != nil {
			copy := *view
			// Clock synchronization must not turn unrelated private activity into
			// public snapshots or increment a participant's view revision.
			if view.Arbitration != nil {
				arbitration := *view.Arbitration
				arbitration.ServerTime = ""
				copy.Arbitration = &arbitration
			}
			if view.VoteTimer != nil {
				timer := *view.VoteTimer
				timer.ServerTime = ""
				copy.VoteTimer = &timer
			}
			if view.StorytellerTimer != nil {
				timer := *view.StorytellerTimer
				timer.ServerTime = ""
				copy.StorytellerTimer = &timer
			}
			cacheBody = &copy
		}
		data, err := json.Marshal(cacheBody)
		if err != nil {
			return err
		}
		if v.cache[stream] == string(data) {
			return nil
		}
		if _, err := s.options.Auth.Resolve(ctx, token); err != nil {
			return err
		}
		v.revisions[stream]++
		if err := wsjson.Write(ctx, c, envelope(strconv.FormatUint(v.revisions[stream], 10))); err != nil {
			return err
		}
		v.cache[stream] = string(data)
		return nil
	}
	denied := func(err error) error {
		if !errors.Is(err, access.ErrDenied) {
			return err
		}
		if _, check := s.options.Auth.Resolve(ctx, token); check != nil {
			return check
		}
		v.roomID = ""
		v.conversationID = ""
		s.sockets.setRoom(c, "")
		return wsjson.Write(ctx, c, contracts.Error{Version: 1, Type: "error", Payload: lobbyError(err)})
	}
	if v.rooms {
		list, err := s.options.Access.Rooms(ctx)
		if err != nil {
			return err
		}
		if err := emit("rooms", list, func(rev string) any {
			return contracts.RoomsSnapshot{Version: 1, Type: "rooms.snapshot", Payload: contracts.RoomsSnapshotPayload{ViewRevision: rev, View: list}}
		}); err != nil {
			return err
		}
	}
	if v.roomID != "" {
		gameView, expired, err := s.options.Access.GameViewWithExpiry(ctx, userID, v.roomID)
		if err != nil {
			return denied(err)
		}
		if expired {
			s.sockets.changed()
		}
		view, err := s.roomView(ctx, userID, v.roomID)
		if err != nil {
			return denied(err)
		}
		if err := emit("room", view, func(rev string) any {
			return contracts.RoomSnapshot{Version: 1, Type: "room.snapshot", Payload: contracts.RoomSnapshotPayload{RoomID: v.roomID, ViewRevision: rev, View: view}}
		}); err != nil {
			return err
		}
		if gameView != nil {
			if err := emit("game", gameView, func(rev string) any {
				return struct {
					Version int    `json:"version"`
					Type    string `json:"type"`
					Payload any    `json:"payload"`
				}{Version: 1, Type: "game.snapshot", Payload: struct {
					RoomID       string `json:"roomId"`
					ViewRevision string `json:"viewRevision"`
					View         any    `json:"view"`
				}{RoomID: v.roomID, ViewRevision: rev, View: gameView}}
			}); err != nil {
				return err
			}
		}
		messages, err := s.options.Access.Messages(ctx, userID, v.roomID, "", "")
		if err != nil {
			return denied(err)
		}
		if err := emit("messages", messages, func(rev string) any {
			return contracts.RoomMessagesSnapshot{Version: 1, Type: "room.messages.snapshot", Payload: contracts.RoomMessagesSnapshotPayload{RoomID: v.roomID, ViewRevision: rev, View: messages}}
		}); err != nil {
			return err
		}
		list, err := s.options.Access.Conversations(ctx, userID, v.roomID)
		if err != nil {
			return denied(err)
		}
		if err := emit("conversations", list, func(rev string) any {
			return contracts.ConversationListSnapshot{Version: 1, Type: "room.conversations.snapshot", Payload: contracts.ConversationListSnapshotPayload{RoomID: v.roomID, ViewRevision: rev, View: list}}
		}); err != nil {
			return err
		}
	}
	if v.conversationID != "" {
		messages, err := s.options.Access.Messages(ctx, userID, "", v.conversationID, "")
		if err != nil {
			return denied(err)
		}
		if err := emit("private", messages, func(rev string) any {
			return contracts.ConversationSnapshot{Version: 1, Type: "conversation.snapshot", Payload: contracts.ConversationSnapshotPayload{ConversationID: v.conversationID, ViewRevision: rev, View: messages}}
		}); err != nil {
			return err
		}
	}
	return nil
}
