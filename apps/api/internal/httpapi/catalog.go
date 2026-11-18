package httpapi

import (
	"blood/apps/api/internal/contracts"
	"context"
	"net/http"
	"time"
)

func (s *server) catalog(w http.ResponseWriter, r *http.Request) {
	if s.options.Catalog == nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Справочник временно недоступен.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	view, err := s.options.Catalog.Public(ctx)
	if err != nil {
		apiError(w, 503, contracts.ErrorCodeInternalError, "Справочник временно недоступен.")
		return
	}
	writeJSON(w, http.StatusOK, view)
}
