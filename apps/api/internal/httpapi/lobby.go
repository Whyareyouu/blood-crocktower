package httpapi

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
)

func lobbyError(err error) contracts.APIError {
	switch {
	case errors.Is(err, access.ErrRoomPassword):
		return contracts.APIError{Code: contracts.ErrorCodeForbidden, Message: "Неверный пароль лобби."}
	case errors.Is(err, access.ErrDenied):
		return contracts.APIError{Code: contracts.ErrorCodeForbidden, Message: "Нет доступа к операции."}
	case errors.Is(err, access.ErrInvalid):
		return contracts.APIError{Code: contracts.ErrorCodeInvalidRequest, Message: "Проверьте введённые данные."}
	case errors.Is(err, access.ErrActiveLobby):
		return contracts.APIError{Code: contracts.ErrorCodeConflict, Message: "У вас уже есть активное лобби."}
	case errors.Is(err, access.ErrConflict):
		return contracts.APIError{Code: contracts.ErrorCodeConflict, Message: "Действие недоступно: состояние комнаты изменилось, место занято или достигнут лимит."}
	default:
		return contracts.APIError{Code: contracts.ErrorCodeInternalError, Message: "Сервис временно недоступен."}
	}
}

func (s *server) lobbyResult(w http.ResponseWriter, r *http.Request, status int, body any, err error) {
	if err != nil {
		e := lobbyError(err)
		code := 503
		switch e.Code {
		case contracts.ErrorCodeForbidden:
			code = 403
		case contracts.ErrorCodeInvalidRequest:
			code = 400
		case contracts.ErrorCodeConflict:
			code = 409
		}
		apiError(w, code, e.Code, e.Message)
		return
	}
	if r.Method != "GET" {
		s.sockets.changed()
	}
	if status == 204 {
		w.WriteHeader(status)
	} else {
		writeJSON(w, status, body)
	}
}

func (s *server) roomView(ctx context.Context, userID, roomID string) (contracts.RoomView, error) {
	view, err := s.options.Access.View(ctx, userID, roomID)
	if err == nil {
		for i := range view.Participants {
			view.Participants[i].Connected = s.sockets.connected(view.Participants[i].User.Id)
		}
	}
	return view, err
}

func (s *server) lobbyRoutes(mux *http.ServeMux) {
	register := func(pattern string, handler func(http.ResponseWriter, *http.Request, auth.Identity)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			id, ok := s.identity(w, r)
			if !ok {
				return
			}
			if s.options.Access == nil {
				s.lobbyResult(w, r, 0, nil, errors.New("сервис недоступен"))
				return
			}
			if r.Method != "GET" && !s.limits.allow("lobby:"+id.User.Id, time.Second/2, 20) {
				limited(w)
				return
			}
			ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
			defer cancel()
			handler(w, r.WithContext(ctx), id)
		})
	}
	mux.HandleFunc("GET /api/v1/rooms", func(w http.ResponseWriter, r *http.Request) {
		if s.options.Access == nil {
			s.lobbyResult(w, r, 0, nil, errors.New("сервис недоступен"))
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		r = r.WithContext(ctx)
		list, err := s.options.Access.Rooms(r.Context())
		if err == nil {
			filtered := contracts.RoomList{Rooms: []contracts.RoomSummary{}}
			q := r.URL.Query()
			for _, room := range list.Rooms {
				if q.Get("script") != "" && string(room.Script) != q.Get("script") || q.Get("mode") != "" && string(room.Mode) != q.Get("mode") || q.Get("state") != "" && string(room.State) != q.Get("state") || q.Get("joinable") == "true" && !room.Joinable || !strings.Contains(strings.ToLower(room.Name), strings.ToLower(q.Get("search"))) {
					continue
				}
				filtered.Rooms = append(filtered.Rooms, room)
			}
			list = filtered
		}
		s.lobbyResult(w, r, 200, list, err)
	})
	register("POST /api/v1/rooms/{roomId}/dev/fill", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		err := s.options.Access.FillDevLobby(r.Context(), id.User.Id, r.PathValue("roomId"))
		s.lobbyResult(w, r, http.StatusNoContent, nil, err)
	})
	register("POST /api/v1/rooms", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c contracts.CreateRoom
		if !decodeJSON(w, r, "CreateRoom", &c) {
			return
		}
		view, err := s.options.Access.CreateRoom(r.Context(), id.User.Id, c)
		s.lobbyResult(w, r, 201, view, err)
	})
	register("GET /api/v1/rooms/{roomId}", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		view, err := s.roomView(r.Context(), id.User.Id, r.PathValue("roomId"))
		s.lobbyResult(w, r, 200, view, err)
	})
	register("PUT /api/v1/rooms/{roomId}/members/me", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var join contracts.JoinRoom
		if r.Body != http.NoBody && !decodeJSON(w, r, "JoinRoom", &join) {
			return
		}
		password := ""
		if join.Password != nil {
			password = *join.Password
		}
		err := s.options.Access.JoinWithPassword(r.Context(), id.User.Id, r.PathValue("roomId"), password)
		var view contracts.RoomView
		if err == nil {
			view, err = s.roomView(r.Context(), id.User.Id, r.PathValue("roomId"))
		}
		s.lobbyResult(w, r, 200, view, err)
	})
	for _, route := range []string{"DELETE /api/v1/rooms/{roomId}/members/me", "DELETE /api/v1/rooms/{roomId}/members/{userId}"} {
		register(route, func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
			target := r.PathValue("userId")
			if target == "" {
				target = id.User.Id
			}
			err := s.options.Access.Leave(r.Context(), id.User.Id, r.PathValue("roomId"), target)
			s.lobbyResult(w, r, 204, nil, err)
		})
	}
	register("PUT /api/v1/rooms/{roomId}/ready", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c contracts.ReadyChange
		if !decodeJSON(w, r, "ReadyChange", &c) {
			return
		}
		err := s.options.Access.Ready(r.Context(), id.User.Id, r.PathValue("roomId"), c.Ready)
		s.lobbyResult(w, r, 204, nil, err)
	})
	register("PUT /api/v1/rooms/{roomId}/members/{userId}/seat", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c contracts.SeatChange
		if !decodeJSON(w, r, "SeatChange", &c) {
			return
		}
		err := s.options.Access.Seat(r.Context(), id.User.Id, r.PathValue("roomId"), r.PathValue("userId"), c.Seat)
		s.lobbyResult(w, r, 204, nil, err)
	})
	register("PUT /api/v1/rooms/{roomId}/storyteller", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c contracts.CreateConversation
		if !decodeJSON(w, r, "CreateConversation", &c) {
			return
		}
		err := s.options.Access.Storyteller(r.Context(), id.User.Id, r.PathValue("roomId"), c.ParticipantID)
		s.lobbyResult(w, r, 204, nil, err)
	})
	for _, method := range []string{"PUT", "DELETE"} {
		register(method+" /api/v1/rooms/{roomId}/traveller-requests/me", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
			err := s.options.Access.ApplyTraveller(r.Context(), id.User.Id, r.PathValue("roomId"), r.Method == "DELETE")
			s.lobbyResult(w, r, 204, nil, err)
		})
	}
	register("GET /api/v1/users/me/traveller-requests", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		result, err := s.options.Access.MyTravellerRequests(r.Context(), id.User.Id)
		s.lobbyResult(w, r, 200, result, err)
	})
	register("GET /api/v1/rooms/{roomId}/conversations", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		result, err := s.options.Access.Conversations(r.Context(), id.User.Id, r.PathValue("roomId"))
		s.lobbyResult(w, r, 200, result, err)
	})
	register("POST /api/v1/rooms/{roomId}/conversations", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c contracts.CreateConversation
		if !decodeJSON(w, r, "CreateConversation", &c) {
			return
		}
		result, err := s.options.Access.CreateConversation(r.Context(), id.User.Id, r.PathValue("roomId"), c.ParticipantID)
		s.lobbyResult(w, r, 201, result, err)
	})
	for _, route := range []string{"/api/v1/rooms/{roomId}/messages", "/api/v1/conversations/{conversationId}/messages"} {
		register("GET "+route, func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
			limit := 50
			if value := r.URL.Query().Get("limit"); value != "" {
				var err error
				limit, err = strconv.Atoi(value)
				if err != nil {
					s.lobbyResult(w, r, 0, nil, access.ErrInvalid)
					return
				}
			}
			result, err := s.options.Access.Messages(r.Context(), id.User.Id, r.PathValue("roomId"), r.PathValue("conversationId"), r.URL.Query().Get("cursor"), limit)
			s.lobbyResult(w, r, 200, result, err)
		})
		register("POST "+route, func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
			var c contracts.SendMessage
			if !decodeJSON(w, r, "SendMessage", &c) {
				return
			}
			result, err := s.options.Access.Send(r.Context(), id.User.Id, r.PathValue("roomId"), r.PathValue("conversationId"), c.Text, r.Header.Get("Idempotency-Key"))
			s.lobbyResult(w, r, 201, result, err)
		})
	}
}
