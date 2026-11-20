package httpapi

import (
	"context"
	"errors"
	"net/http"
	"time"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"gorm.io/gorm"
)

func (s *server) accountRoutes(mux *http.ServeMux) {
	register := func(pattern string, handler func(http.ResponseWriter, *http.Request, auth.Identity)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			id, ok := s.identity(w, r)
			if !ok {
				return
			}
			if r.Method != "GET" && !s.limits.allow("profile:"+id.User.Id, time.Second, 10) {
				limited(w)
				return
			}
			ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
			defer cancel()
			handler(w, r.WithContext(ctx), id)
		})
	}
	register("GET /api/v1/users/me/profile", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		profile, err := s.options.Auth.Profile(r.Context(), id.User.Id)
		s.accountResult(w, profile, err)
	})
	register("PUT /api/v1/users/me/profile", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		var update contracts.ProfileUpdate
		if !decodeJSON(w, r, "ProfileUpdate", &update) {
			return
		}
		profile, err := s.options.Auth.UpdateProfile(r.Context(), id.User.Id, update)
		s.accountResult(w, profile, err)
	})
	register("GET /api/v1/users/me/avatar", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		data, err := s.options.Auth.Avatar(r.Context(), id.User.Id)
		if err != nil {
			s.accountResult(w, nil, err)
			return
		}
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("Content-Disposition", "inline; filename=avatar.png")
		_, _ = w.Write(data)
	})
	register("GET /api/v1/users/me/history", func(w http.ResponseWriter, r *http.Request, id auth.Identity) {
		if s.options.Access == nil {
			apiError(w, 503, contracts.ErrorCodeInternalError, "История временно недоступна. Повторите запрос.")
			return
		}
		result, err := s.options.Access.AccountHistory(r.Context(), id.User.Id)
		s.lobbyResult(w, r, 200, result, err)
	})
}

func (s *server) accountResult(w http.ResponseWriter, view any, err error) {
	switch {
	case errors.Is(err, auth.ErrInvalid):
		apiError(w, 400, contracts.ErrorCodeInvalidRequest, "Проверьте профиль: имя — 2–32 символа, описание — до 300. Фотография должна быть PNG или JPEG до 1024×1024 и 5 МБ.")
	case errors.Is(err, gorm.ErrRecordNotFound):
		apiError(w, 404, contracts.ErrorCodeNotFound, "Данные не найдены. Обновите страницу.")
	case err != nil:
		apiError(w, 503, contracts.ErrorCodeInternalError, "Не удалось загрузить или сохранить профиль. Повторите запрос.")
	default:
		writeJSON(w, 200, view)
	}
}
