package httpapi

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

var gameRequestID = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

func (s *server) gameCommand(ctx context.Context, userID, roomID, requestID string, c game.Command) (*game.View, error) {
	var present []string
	if c.Kind == "moderator_leave" || c.Kind == "propose" && c.Ability == "end_game" {
		present = s.sockets.roomPlayers(roomID)
	}
	return s.options.Access.GameCommand(ctx, userID, roomID, requestID, c, present...)
}

func (s *server) gameRoutes(mux *http.ServeMux) {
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
			if r.Method != "GET" && !s.limits.allow("game:"+id.User.Id, time.Second/5, 30) {
				limited(w)
				return
			}
			if r.Method != "GET" && !gameRequestID.MatchString(r.Header.Get("Idempotency-Key")) {
				apiError(w, 400, contracts.ErrorCodeInvalidRequest, "Для команды нужен Idempotency-Key в формате UUID.")
				return
			}
			ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
			defer cancel()
			handler(w, r.WithContext(ctx), id)
		})
	}
	register("GET /api/v1/rooms/{roomId}/game", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		view, expired, err := s.options.Access.GameViewWithExpiry(r.Context(), id.User.Id, r.PathValue("roomId"))
		if expired {
			s.sockets.changed()
		}
		s.lobbyResult(w, r, 200, view, err)
	})
	register("GET /api/v1/rooms/{roomId}/watch", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		view, err := s.options.Access.Spectate(r.Context(), id.User.Id, r.PathValue("roomId"))
		s.lobbyResult(w, r, 200, view, err)
	})
	register("GET /api/v1/rooms/{roomId}/players/{playerId}/avatar", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		playerID := r.PathValue("playerId")
		if err := s.options.Access.ReadTableAvatar(r.Context(), id.User.Id, r.PathValue("roomId"), playerID); err != nil {
			s.lobbyResult(w, r, 0, nil, err)
			return
		}
		data, err := s.options.Auth.Avatar(r.Context(), playerID)
		if err != nil {
			s.accountResult(w, nil, err)
			return
		}
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("Content-Type", "image/png")
		_, _ = w.Write(data)
	})
	register("POST /api/v1/rooms/{roomId}/game/start", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c access.StartGame
		if !decodeJSON(w, r, "StartGame", &c) {
			return
		}
		view, err := s.options.Access.StartGame(r.Context(), id.User.Id, r.PathValue("roomId"), r.Header.Get("Idempotency-Key"), c)
		s.lobbyResult(w, r, 200, view, err)
	})
	register("POST /api/v1/rooms/{roomId}/game/commands", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var c game.Command
		if !decodeJSON(w, r, "GameCommand", &c) {
			return
		}
		view, err := s.gameCommand(r.Context(), id.User.Id, r.PathValue("roomId"), r.Header.Get("Idempotency-Key"), c)
		if errors.Is(err, access.ErrConflict) {
			switch c.Kind {
			case "proposal_vote":
				s.sockets.changed()
			case "resume":
				apiError(w, http.StatusConflict, contracts.ErrorCodeConflict, "Сейчас паузу снять нельзя. Проверьте доступные действия в управлении игрой.")
				return
			case "retry_step":
				apiError(w, http.StatusConflict, contracts.ErrorCodeConflict, "Шаг пока нельзя повторить. Проверьте игровые действия. Если идёт голосование об исправлении, дождитесь результата.")
				return
			case "moderator_leave":
				apiError(w, http.StatusConflict, contracts.ErrorCodeConflict, "Для передачи полномочий нужен другой игрок, подключённый к комнате.")
				return
			}
		}
		s.lobbyResult(w, r, 200, view, err)
	})
}
