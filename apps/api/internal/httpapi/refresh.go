package httpapi

import (
	"context"
	"errors"
	"net/http"
	"time"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
)

func csrfFor(r *http.Request) string {
	if refresh := cookieValue(r, refreshCookie); refresh != "" {
		return auth.CSRFToken(refresh)
	}
	if access := cookieValue(r, sessionCookie); access != "" {
		return auth.CSRFToken(access)
	}
	return cookieValue(r, csrfCookie)
}

func (s *server) setTokens(w http.ResponseWriter, pair auth.TokenPair) {
	s.setCookie(w, sessionCookie, pair.Access, int(auth.SessionLifetime.Seconds()))
	s.setCookie(w, refreshCookie, pair.Refresh, int(auth.RefreshLifetime.Seconds()))
	s.setCookie(w, "blood_session", "", -1)
	s.setCookie(w, csrfCookie, "", -1)
}

func (s *server) clearTokens(w http.ResponseWriter) {
	for _, name := range []string{sessionCookie, refreshCookie, "blood_session", csrfCookie} {
		s.setCookie(w, name, "", -1)
	}
}

func (s *server) refresh(w http.ResponseWriter, r *http.Request) {
	if s.options.Auth == nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Сервис временно недоступен.")
		return
	}
	if !s.limits.allow("refresh:"+remoteIP(r), time.Second, 20) {
		limited(w)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	view, pair, err := s.options.Auth.Refresh(ctx, cookieValue(r, refreshCookie))
	if errors.Is(err, auth.ErrSession) {
		s.clearTokens(w)
		apiError(w, 401, contracts.ErrorCodeUnauthenticated, "Сессия завершена. Войдите снова.")
		return
	}
	if err != nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Сервис временно недоступен.")
		return
	}
	s.sockets.revoke(auth.Digest(cookieValue(r, sessionCookie)))
	s.setTokens(w, pair)
	writeJSON(w, 200, view)
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	if s.options.Auth == nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Сервис временно недоступен.")
		return
	}
	if err := s.options.Auth.LogoutTokens(r.Context(), cookieValue(r, sessionCookie), cookieValue(r, refreshCookie)); err != nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Сервис временно недоступен.")
		return
	}
	s.sockets.revoke(auth.Digest(cookieValue(r, sessionCookie)))
	s.clearTokens(w)
	w.WriteHeader(http.StatusNoContent)
}
