package catalog_test

import (
	"bytes"
	"context"
	"os"
	"testing"

	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/testutil"
)

func TestMigrationStoresAllSourceSnapshots(t *testing.T) {
	db := testutil.Database(t)
	for range 2 {
		if err := database.Migrate(context.Background(), db); err != nil {
			t.Fatal(err)
		}
	}
	var records []catalog.SourceSnapshot
	if err := db.Find(&records).Error; err != nil {
		t.Fatal(err)
	}
	if len(records) != 3 {
		t.Fatalf("снимков: %d", len(records))
	}
	for _, record := range records {
		source, err := os.ReadFile("data/upstream/" + record.ID)
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(source, record.Content) {
			t.Fatalf("снимок %s потерял данные", record.ID)
		}
	}
}

func TestEngineDataReadsRolesAndOrderFromDatabase(t *testing.T) {
	db := testutil.Database(t)
	var role catalog.RoleRecord
	if err := db.Where(&catalog.RoleRecord{ID: "chef"}).Take(&role).Error; err != nil {
		t.Fatal(err)
	}
	role.Document["nameRu"] = "Имя из БД для движка"
	if err := db.Save(&role).Error; err != nil {
		t.Fatal(err)
	}
	data, err := catalog.New(db).EngineData(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Contains(data, []byte("Имя из БД для движка")) {
		t.Fatal("движок получил файловые данные")
	}
	if err := db.Migrator().DropTable(&catalog.Dataset{}); err != nil {
		t.Fatal(err)
	}
	if _, err := catalog.New(db).EngineData(context.Background()); err == nil {
		t.Fatal("ожидалась ошибка БД без файлового fallback")
	}
}
