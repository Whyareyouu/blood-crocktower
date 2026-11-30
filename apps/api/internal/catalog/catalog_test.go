package catalog_test

import (
	"context"
	"encoding/json"
	"maps"
	"os"
	"reflect"
	"strings"
	"testing"

	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/testutil"
	"gorm.io/gorm/clause"
)

func TestCatalogMigrationPreservesDataAndReadsDatabase(t *testing.T) {
	db := testutil.Database(t)
	ctx := context.Background()
	var count int64
	if err := db.Model(&catalog.RoleRecord{}).Count(&count).Error; err != nil || count != 159 {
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
	if len(view.Roles) != 159 || len(view.Mechanics) != 10 {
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
	for _, field := range []string{`"implementation":`, `"verification":`, "datasetCommit", "apps/api/internal"} {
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

func TestCatalogUpgradeFromVersionEleven(t *testing.T) {
	db := testutil.Database(t)
	ctx := context.Background()
	var latest catalog.Dataset
	if err := db.Where(&catalog.Dataset{ID: "base"}).Take(&latest).Error; err != nil {
		t.Fatal(err)
	}
	old := latest
	old.RulesetVersion = "base-2026-11-17"
	old.Metadata = maps.Clone(latest.Metadata)
	old.Metadata["rulesetVersion"] = old.RulesetVersion
	old.Metadata["nightOrder"] = map[string]any{"firstNight": []string{"chef"}}
	old.Metadata["localNote"] = "Сохранить"
	if err := db.Select("RulesetVersion", "Metadata").Updates(&old).Error; err != nil {
		t.Fatal(err)
	}
	var chef catalog.RoleRecord
	if err := db.Where(&catalog.RoleRecord{ID: "chef"}).Take(&chef).Error; err != nil {
		t.Fatal(err)
	}
	newNight := chef.Document["night"]
	chef.Document["night"] = map[string]any{"firstNight": 12}
	chef.Document["nameRu"] = "Сохранённый перевод"
	if err := db.Select("Document").Updates(&chef).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Where(clause.Gte{Column: "position", Value: 99}).Delete(&catalog.RoleRecord{}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&database.SchemaMigration{Version: 12}).Error; err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := database.Migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	var upgraded catalog.Dataset
	if err := db.Where(&catalog.Dataset{ID: "base"}).Take(&upgraded).Error; err != nil {
		t.Fatal(err)
	}
	if upgraded.RulesetVersion != latest.RulesetVersion || upgraded.Metadata["rulesetVersion"] != latest.RulesetVersion || !reflect.DeepEqual(upgraded.Metadata["nightOrder"], latest.Metadata["nightOrder"]) || upgraded.Metadata["localNote"] != "Сохранить" {
		t.Fatal("Версия, ночной порядок или сохранённые метаданные справочника потеряны")
	}
	chef = catalog.RoleRecord{}
	if err := db.Where(&catalog.RoleRecord{ID: "chef"}).Take(&chef).Error; err != nil {
		t.Fatal(err)
	}
	if chef.Document["nameRu"] != "Сохранённый перевод" || !reflect.DeepEqual(chef.Document["night"], newNight) {
		t.Fatal("Перевод или новый ночной порядок не сохранены")
	}
	view, err := catalog.New(db).Public(ctx)
	if err != nil || len(view.Roles) != 159 {
		t.Fatalf("Справочник после обновления неполон: %v, %d ролей", err, len(view.Roles))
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
