package httpapi

import (
	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/testutil"
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCatalogIsPublicAndStoredInDatabase(t *testing.T) {
	db := testutil.Database(t)
	h := New(database.Ready(db), Options{Catalog: catalog.New(db), PublicOrigin: testOrigin})
	defer h.Close()
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/catalog", nil))
	if w.Code != 200 {
		t.Fatalf("catalog: %d %s", w.Code, w.Body)
	}
	if err := contracts.Validate("RulesCatalog", w.Body.Bytes()); err != nil {
		t.Fatal(err)
	}
	var view contracts.RulesCatalog
	if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil || len(view.Roles) != 99 {
		t.Fatalf("каталог: err=%v", err)
	}
	if strings.Contains(w.Body.String(), "implementation") {
		t.Fatal("публичный ответ содержит внутренние метаданные")
	}
}

func TestCatalogUnavailableWithoutDatabaseService(t *testing.T) {
	h := New(func(context.Context) error { return nil })
	defer h.Close()
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/catalog", nil))
	if w.Code != 503 {
		t.Fatalf("catalog: %d", w.Code)
	}
}
