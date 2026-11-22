package game

import (
	"encoding/json"
	"errors"
	"os"
	"slices"
	"testing"
)

// Только unit-тесты используют файл фикстуры вместо PostgreSQL.
func TestMain(m *testing.M) {
	data, err := os.ReadFile("../catalog/data/catalog.json")
	if err != nil {
		panic(err)
	}
	if err := LoadCatalog(data); err != nil {
		panic(err)
	}
	os.Exit(m.Run())
}

func TestEngineCatalogExcludesReferenceRoles(t *testing.T) {
	roles := make([]roleMetadata, 0, len(roleCatalog)+1)
	for _, role := range roleCatalog {
		roles = append(roles, role)
	}
	roles = append(roles, roleMetadata{ID: "leviathan", NameRu: "Левиафан", Team: "demon", Edition: "carousel"})
	data, err := json.Marshal(map[string]any{
		"roles": roles,
		"nightOrder": map[string][]string{
			"firstNight": append(slices.Clone(nightOrder.First), "leviathan"),
			"otherNight": append(slices.Clone(nightOrder.Other), "leviathan"),
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := LoadCatalog(data); err != nil {
		t.Fatal("Движок не принял каталог со справочной ролью", err)
	}
	if RoleType("leviathan") != "" || slices.Contains(nightOrder.First, "leviathan") || slices.Contains(nightOrder.Other, "leviathan") {
		t.Fatal("Справочная роль доступна движку")
	}
	players := []Player{{ID: "1", Seat: 0}, {ID: "2", Seat: 1}, {ID: "3", Seat: 2}, {ID: "4", Seat: 3}, {ID: "5", Seat: 4}}
	assignments := []Assignment{{PlayerID: "1", Role: "chef"}, {PlayerID: "2", Role: "soldier"}, {PlayerID: "3", Role: "empath"}, {PlayerID: "4", Role: "poisoner"}, {PlayerID: "5", Role: "leviathan"}}
	if _, err := New(players, assignments, []string{"monk", "slayer", "washerwoman"}, ""); !errors.Is(err, ErrInvalid) {
		t.Fatal("Справочную роль можно назначить через сервер", err)
	}
}
