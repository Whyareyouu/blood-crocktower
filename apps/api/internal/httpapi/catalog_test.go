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
	if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil || len(view.Roles) != 159 {
		t.Fatalf("каталог: err=%v", err)
	}
	examples := map[string]contracts.CatalogAbilityType{
		"fortuneteller": contracts.CatalogAbilityTypeActive,
		"mayor":         contracts.CatalogAbilityTypePassive,
		"shabaloth":     contracts.CatalogAbilityTypeMixed,
	}
	for _, role := range view.Roles {
		if want, ok := examples[role.Id]; ok && role.AbilityType != want {
			t.Errorf("%s: тип способности %q вместо %q", role.Id, role.AbilityType, want)
		}
	}
	if !strings.Contains(w.Body.String(), `"implementationStatus":"implemented"`) || !strings.Contains(w.Body.String(), `"adaptationLevel":"D"`) {
		t.Fatal("Публичный ответ не содержит статус реализации или уровень адаптации")
	}
	if strings.Contains(w.Body.String(), `"implementation":`) {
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
