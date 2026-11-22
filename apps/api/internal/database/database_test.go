package database

import (
	"context"
	"errors"
	"fmt"
	"os"
	"reflect"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/config"
	"blood/apps/api/internal/game"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"gorm.io/gorm/schema"
)

// Каждый тест работает только со своими таблицами, в том числе в CI.
// Существующая схема приложения и её данные не изменяются.
func isolatedDatabase(t *testing.T) *gorm.DB {
	t.Helper()
	if os.Getenv("TEST_DATABASE") != "1" {
		t.Skip("для интеграционной проверки PostgreSQL задайте TEST_DATABASE=1")
	}
	cfg, err := config.Load()
	if err != nil {
		t.Fatal(err)
	}
	db, err := gorm.Open(postgres.Open(cfg.DatabaseURL()), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
		NamingStrategy: schema.NamingStrategy{
			TablePrefix: fmt.Sprintf("stage1_test_%d_", time.Now().UnixNano()),
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := db.WithContext(ctx).Migrator().DropTable(&auth.Profile{}, &catalog.SourceSnapshot{}, &auth.RefreshToken{}, &catalog.RoleRecord{}, &catalog.Dataset{}, &access.GameEvent{}, &access.GameReceipt{}, &access.GameRecord{}, &access.ChatMessage{}, &access.TravellerRequest{}, &access.ConversationMember{}, &access.Conversation{}, &access.Membership{}, &access.Room{}, &auth.Session{}, &auth.User{}, &SchemaMigration{}); err != nil {
			t.Errorf("не удалось удалить временную таблицу: %v", err)
		}
		pool, err := db.DB()
		if err == nil {
			_ = pool.Close()
		}
	})
	return db
}

func TestMigrationAndReadiness(t *testing.T) {
	db := isolatedDatabase(t)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := Ready(db)(ctx); err == nil {
		t.Fatal("БД без миграции не должна быть готова")
	}
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	var first SchemaMigration
	if err := db.WithContext(ctx).Order("version").Take(&first).Error; err != nil {
		t.Fatal(err)
	}
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := Ready(db)(ctx); err != nil {
		t.Fatal(err)
	}
	var migrations []SchemaMigration
	if err := db.WithContext(ctx).Order("version").Find(&migrations).Error; err != nil {
		t.Fatal(err)
	}
	if len(migrations) != CurrentVersion || migrations[len(migrations)-1].Version != CurrentVersion || !migrations[0].AppliedAt.Equal(first.AppliedAt) {
		t.Fatalf("повторная миграция изменила журнал: %+v", migrations)
	}
}

func TestEmptyJournalIsNotReady(t *testing.T) {
	db := isolatedDatabase(t)
	if err := db.AutoMigrate(&SchemaMigration{}); err != nil {
		t.Fatal(err)
	}
	if err := Ready(db)(context.Background()); !errors.Is(err, gorm.ErrRecordNotFound) {
		t.Fatalf("пустой журнал не должен означать готовность: %v", err)
	}
}

func TestNewerSchemaIsRejected(t *testing.T) {
	db := isolatedDatabase(t)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := db.WithContext(ctx).Create(&SchemaMigration{Version: CurrentVersion + 1, AppliedAt: time.Now().UTC()}).Error; err != nil {
		t.Fatal(err)
	}
	if err := Ready(db)(ctx); err == nil {
		t.Fatal("старый сервер не должен работать с более новой схемой")
	}
	if err := Migrate(ctx, db); err == nil {
		t.Fatal("старый migrator не должен принимать более новую схему")
	}
	var count int64
	if err := db.WithContext(ctx).Model(&SchemaMigration{}).Count(&count).Error; err != nil || count != CurrentVersion+1 {
		t.Fatalf("журнал новой версии изменён: count=%d, err=%v", count, err)
	}
}

func TestCanceledMigrationDoesNotCreateSchema(t *testing.T) {
	db := isolatedDatabase(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := Migrate(ctx, db); !errors.Is(err, context.Canceled) {
		t.Fatalf("миграция должна учитывать отмену: %v", err)
	}
	if db.Migrator().HasTable(&SchemaMigration{}) {
		t.Fatal("отменённая миграция создала таблицу")
	}
	if err := Migrate(context.Background(), db); err != nil {
		t.Fatalf("повторный запуск после отмены должен работать: %v", err)
	}
}

func TestUpgradeFromStageOnePreservesJournal(t *testing.T) {
	db := isolatedDatabase(t)
	if err := db.AutoMigrate(&SchemaMigration{}); err != nil {
		t.Fatal(err)
	}
	first := SchemaMigration{Version: 1, AppliedAt: time.Now().UTC().Truncate(time.Microsecond)}
	if err := db.Create(&first).Error; err != nil {
		t.Fatal(err)
	}
	if err := Migrate(context.Background(), db); err != nil {
		t.Fatal(err)
	}
	var saved SchemaMigration
	if err := db.Where(&SchemaMigration{Version: 1}).Take(&saved).Error; err != nil {
		t.Fatal(err)
	}
	if !saved.AppliedAt.Equal(first.AppliedAt) || !db.Migrator().HasTable(&auth.Session{}) || !db.Migrator().HasTable(&access.Membership{}) {
		t.Fatal("обновление потеряло журнал или не создало таблицы")
	}
	if err := Ready(db)(context.Background()); err != nil {
		t.Fatal(err)
	}
}

func TestUpgradeFromStageTwoPreservesMembership(t *testing.T) {
	db := isolatedDatabase(t)
	ctx := context.Background()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	user := auth.User{ID: "saved", Login: "saved", PasswordHash: "fixture"}
	room := access.Room{ID: "saved-room", Name: "Сохранённая комната", CreatorID: user.ID, Mode: "program_storyteller", Script: "trouble_brewing", Capacity: 5, State: "waiting"}
	for _, record := range []any{&user, &room, &access.Membership{RoomID: room.ID, UserID: user.ID, Player: true}} {
		if err := db.Create(record).Error; err != nil {
			t.Fatal(err)
		}
	}
	// Возвращаем только изолированные таблицы к форме схемы второго этапа.
	for _, column := range []string{"Seat", "Ready"} {
		if err := db.Migrator().DropColumn(&access.Membership{}, column); err != nil {
			t.Fatal(err)
		}
	}
	if err := db.Migrator().DropTable(&access.GameReceipt{}, &access.GameRecord{}, &access.ChatMessage{}, &access.TravellerRequest{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 3}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 4}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	var saved access.Membership
	if err := db.Where(&access.Membership{RoomID: room.ID, UserID: user.ID}).Take(&saved).Error; err != nil {
		t.Fatal(err)
	}
	if !saved.Player || saved.Ready || saved.Seat != nil {
		t.Fatal("миграция изменила сохранённое членство")
	}
	if err := Ready(db)(ctx); err != nil {
		t.Fatal(err)
	}
}

func TestUpgradeFromStageThreePreservesLobby(t *testing.T) {
	db := isolatedDatabase(t)
	ctx := context.Background()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	user := auth.User{ID: "stage3-player", Login: "stage3-player", PasswordHash: "fixture"}
	room := access.Room{ID: "stage3-room", Name: "Комната до миграции", CreatorID: user.ID, Mode: "program_storyteller", Script: "trouble_brewing", Capacity: 7, State: "waiting"}
	seat := 3
	member := access.Membership{RoomID: room.ID, UserID: user.ID, Player: true, Ready: true, Seat: &seat}
	message := access.ChatMessage{ID: "stage3-message", RoomID: room.ID, SenderID: user.ID, RequestID: "stage3-request", Text: "Сохранённое сообщение", CreatedAt: time.Now().UTC()}
	for _, record := range []any{&user, &room, &member, &message} {
		if err := db.Create(record).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := db.Migrator().DropTable(&access.GameReceipt{}, &access.GameRecord{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 4}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	var saved access.Membership
	if err := db.Where(&access.Membership{RoomID: room.ID, UserID: user.ID}).Take(&saved).Error; err != nil {
		t.Fatal(err)
	}
	if !saved.Player || !saved.Ready || saved.Seat == nil || *saved.Seat != seat {
		t.Fatal("потеряна готовность или место")
	}
	var savedMessage access.ChatMessage
	if err := db.Where(&access.ChatMessage{ID: message.ID}).Take(&savedMessage).Error; err != nil || savedMessage.Text != message.Text {
		t.Fatal("миграция потеряла сообщение", err)
	}
	if !db.Migrator().HasTable(&access.GameRecord{}) || !db.Migrator().HasTable(&access.GameReceipt{}) {
		t.Fatal("игровые таблицы не созданы")
	}
	if err := Ready(db)(ctx); err != nil {
		t.Fatal(err)
	}
}

func TestUpgradeFromVersionFourSeedsCatalog(t *testing.T) {
	db := isolatedDatabase(t)
	ctx := context.Background()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	user := auth.User{ID: "catalog-upgrade", Login: "catalog-upgrade", PasswordHash: "saved-hash"}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Migrator().DropTable(&catalog.RoleRecord{}, &catalog.Dataset{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 5}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 6}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := Migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	var saved auth.User
	if err := db.Where(&auth.User{ID: user.ID}).Take(&saved).Error; err != nil || saved.PasswordHash != user.PasswordHash {
		t.Fatalf("миграция изменила аккаунт: %v", err)
	}
	var count int64
	if err := db.Model(&catalog.RoleRecord{}).Count(&count).Error; err != nil || count != 159 {
		t.Fatalf("каталог: count=%d err=%v", count, err)
	}
	if err := Ready(db)(ctx); err != nil {
		t.Fatal(err)
	}
}

func TestUpgradeFromVersionFiveAddsRefreshTokens(t *testing.T) {
	db := isolatedDatabase(t)
	ctx := context.Background()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	user := auth.User{ID: "token-upgrade", Login: "token-upgrade", PasswordHash: "saved-hash"}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Migrator().DropTable(&auth.RefreshToken{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Migrator().DropColumn(&auth.Session{}, "DeviceID"); err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 6}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := Migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	if !db.Migrator().HasTable(&auth.RefreshToken{}) || !db.Migrator().HasColumn(&auth.Session{}, "DeviceID") {
		t.Fatal("миграция токенов не применена")
	}
	var saved auth.User
	if err := db.Where(&auth.User{ID: user.ID}).Take(&saved).Error; err != nil || saved.PasswordHash != user.PasswordHash {
		t.Fatal("миграция изменила аккаунт", err)
	}
}

func TestUpgradeFromVersionSevenPreservesGameAndStartsJournal(t *testing.T) {
	db := isolatedDatabase(t)
	ctx := context.Background()
	if err := Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	user := auth.User{ID: "journal-user", Login: "journal-user", PasswordHash: "saved-hash"}
	room := access.Room{ID: "journal-room", Name: "Сохранённая партия", CreatorID: user.ID, Mode: "program_storyteller", Script: "trouble_brewing", Capacity: 5, State: "running"}
	state := &game.State{Phase: "night", Day: 3, NightIndex: 2, Players: []game.Player{{ID: user.ID, Seat: 4, Role: "imp", ShownRole: "imp", Alive: true}}, Choices: map[string]game.Command{user.ID: {Kind: "night_choice", Targets: []string{user.ID}}}, Program: &game.ProgramState{ModeratorID: user.ID, Orders: map[string][]game.Command{user.ID: {{Ability: "imp", Targets: []string{user.ID}}}}}}
	for _, record := range []any{&user, &room, &access.GameRecord{RoomID: room.ID, State: state}, &access.GameReceipt{RoomID: room.ID, UserID: user.ID, RequestID: "saved-command", Digest: "saved-digest"}} {
		if err := db.Create(record).Error; err != nil {
			t.Fatal(err)
		}
	}
	// Восстанавливаем точную форму таблиц версии 7.
	if err := db.Migrator().DropTable(&access.GameEvent{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Migrator().DropColumn(&access.GameRecord{}, "Version"); err != nil {
		t.Fatal(err)
	}
	if err := db.Where(&SchemaMigration{Version: 8}).Delete(&SchemaMigration{}).Error; err != nil {
		t.Fatal(err)
	}
	// Настоящее обновление запускается новым процессом, без подготовленных
	// запросов к искусственно удалённому столбцу прежней тестовой схемы.
	pool, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	pool.SetMaxIdleConns(0)
	for range 2 {
		if err := Migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	var record access.GameRecord
	if err := db.Where(&access.GameRecord{RoomID: room.ID}).Take(&record).Error; err != nil {
		t.Fatal(err)
	}
	var events []access.GameEvent
	if err := db.Where(&access.GameEvent{RoomID: room.ID}).Find(&events).Error; err != nil {
		t.Fatal(err)
	}
	var receipt access.GameReceipt
	if err := db.Where(&access.GameReceipt{RoomID: room.ID, RequestID: "saved-command"}).Take(&receipt).Error; err != nil {
		t.Fatal(err)
	}
	if record.Version != 1 || len(events) != 1 || events[0].Kind != "baseline" || events[0].Sequence != 1 || !reflect.DeepEqual(record.State, events[0].State) || record.State.NightIndex != 2 || record.State.Players[0].Role != "imp" || record.State.Players[0].Seat != 4 || receipt.Digest != "saved-digest" {
		t.Fatal("Миграция потеряла состояние, квитанцию или продублировала исходный снимок")
	}
	if err := Ready(db)(ctx); err != nil {
		t.Fatal(err)
	}
}
