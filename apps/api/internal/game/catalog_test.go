package game

import (
	"os"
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
