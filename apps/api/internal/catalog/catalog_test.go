package catalog_test

import (
	"context"
	"encoding/json"
	"os"
	"reflect"
	"strings"
	"testing"

	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/testutil"
)

func TestCatalogMigrationPreservesDataAndReadsDatabase(t *testing.T) {
	db := testutil.Database(t)
	ctx := context.Background()
	var count int64
	if err := db.Model(&catalog.RoleRecord{}).Count(&count).Error; err != nil || count != 99 {
		t.Fatalf("каталог: count=%d err=%v", count, err)
	}
	// Проверяем перенос всех полей, а не только количества публичных карточек.
	data, err := os.ReadFile("data/catalog.json")
	if err != nil {
		t.Fatal(err)
	}
	var source map[string]any
	if err := json.Unmarshal(data, &source); err != nil {
		t.Fatal(err)
	}
	var stored []catalog.RoleRecord
	if err := db.Order("position").Find(&stored).Error; err != nil {
		t.Fatal(err)
	}
	for index, record := range stored {
		if !reflect.DeepEqual(record.Document, source["roles"].([]any)[index]) {
			t.Fatalf("карточка %s потеряла поля", record.ID)
		}
	}
	delete(source, "roles")
	var metadata catalog.Dataset
	if err := db.Where(&catalog.Dataset{ID: "base"}).Take(&metadata).Error; err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(metadata.Metadata, source) {
		t.Fatal("метаданные каталога потеряны")
	}
	var chef catalog.RoleRecord
	if err := db.Where(&catalog.RoleRecord{ID: "chef"}).Take(&chef).Error; err != nil {
		t.Fatal(err)
	}
	if chef.Document["implementation"] == nil || chef.Document["verification"] == nil {
		t.Fatal("техническая информация потеряна при переносе в БД")
	}
	chef.Document["nameRu"] = "Повар из БД"
	delete(chef.Document, "abilityType")
	if err := db.Save(&chef).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&database.SchemaMigration{Version: 11}).Error; err != nil {
		t.Fatal(err)
	}
	if err := database.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := catalog.Seed(db); err != nil {
		t.Fatal(err)
	}
	view, err := catalog.New(db).Public(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(view.Roles) != 99 || len(view.Mechanics) != 10 {
		t.Fatalf("неполный справочник: %+v", view)
	}
	if view.Roles[0].Id != "chef" || view.Roles[0].NameRu != "Повар из БД" ||
		view.Roles[0].AbilityType != contracts.CatalogAbilityTypePassive {
		t.Fatal("миграция должна добавить тип способности и сохранить существующее название")
	}
	raw, err := json.Marshal(view)
	if err != nil {
		t.Fatal(err)
	}
	if err := contracts.Validate("RulesCatalog", raw); err != nil {
		t.Fatal(err)
	}
	for _, field := range []string{"implementation", "verification", "datasetCommit", "apps/api/internal"} {
		if strings.Contains(string(raw), field) {
			t.Fatalf("технические сведения попали в публичную проекцию: %s", field)
		}
	}
	var dataset catalog.Dataset
	if err := db.Where(&catalog.Dataset{ID: "base"}).Take(&dataset).Error; err != nil {
		t.Fatal(err)
	}
	if dataset.Metadata["upstream"] == nil || dataset.Metadata["nightOrder"] == nil {
		t.Fatal("метаданные каталога не сохранены")
	}
}

func TestCatalogDoesNotFallBackToFile(t *testing.T) {
	db := testutil.Database(t)
	if err := db.Migrator().DropTable(&catalog.RoleRecord{}); err != nil {
		t.Fatal(err)
	}
	if _, err := catalog.New(db).Public(context.Background()); err == nil {
		t.Fatal("при недоступной таблице ожидалась ошибка, а не файловый каталог")
	}
}
