package access_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"sync"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

func recoveryMatch(t *testing.T, mode contracts.Mode) (*access.Policy, *gorm.DB, context.Context, string) {
	t.Helper()
	p, db, ctx := lobbyFixture(t)
	r, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Восстановление", Mode: mode, Script: contracts.ScriptTroubleBrewing, Capacity: 7})
	must(t, err)
	players := []string{"p1", "p2", "p3", "p4", "p5"}
	if mode == contracts.ModeProgramStoryteller {
		players[0] = "owner"
	}
	for i, id := range players {
		must(t, p.Join(ctx, id, r.Room.Id))
		must(t, p.Seat(ctx, "owner", r.Room.Id, id, i))
	}
	for _, id := range players {
		must(t, p.Ready(ctx, id, r.Room.Id, true))
	}
	start := access.StartGame{}
	if mode == contracts.ModeHumanStoryteller {
		for i, role := range []string{"imp", "poisoner", "chef", "soldier", "mayor"} {
			start.Assignments = append(start.Assignments, game.Assignment{PlayerID: players[i], Role: role})
		}
		start.Bluffs = []string{"washerwoman", "empath", "monk"}
	}
	_, err = p.StartGame(ctx, "owner", r.Room.Id, "start", start)
	must(t, err)
	finishRoleDeal(t, p, ctx, r.Room.Id, "owner")
	return p, db, ctx, r.Room.Id
}

func savedGame(t *testing.T, db *gorm.DB, roomID string) access.GameRecord {
	t.Helper()
	var record access.GameRecord
	must(t, db.Where(&access.GameRecord{RoomID: roomID}).Take(&record).Error)
	return record
}

func assertJournal(t *testing.T, db *gorm.DB, roomID string, count int) {
	t.Helper()
	var events []access.GameEvent
	must(t, db.Where(&access.GameEvent{RoomID: roomID}).Order("sequence").Find(&events).Error)
	record := savedGame(t, db, roomID)
	// Отдельно учитываются сохранённые выборы карт до основных событий сценария.
	for _, event := range events {
		if event.Kind == "take_card" {
			count++
		}
	}
	if len(events) != count || record.Version != uint64(count) {
		t.Fatalf("Журнал и состояние расходятся: %d/%d, ожидается %d", len(events), record.Version, count)
	}
	for i, event := range events {
		if event.Sequence != uint64(i+1) || event.State == nil || event.CreatedAt.IsZero() {
			t.Fatal("Разрыв журнала")
		}
	}
	if !reflect.DeepEqual(events[len(events)-1].State, record.State) {
		t.Fatal("Последнее событие не соответствует сохранённому состоянию")
	}
}

func TestGameJournalRollbackAndConcurrentReplay(t *testing.T) {
	p, db, ctx, roomID := recoveryMatch(t, contracts.ModeHumanStoryteller)
	before := savedGame(t, db, roomID)
	// Сбой на каждой границе после возможной частичной записи должен откатить всё.
	for _, model := range []string{"GameEvent", "GameRecord", "GameReceipt"} {
		t.Run(model, func(t *testing.T) {
			callback := "stage8_failure"
			fail := func(tx *gorm.DB) {
				if tx.Statement.Schema != nil && tx.Statement.Schema.Name == model {
					tx.AddError(errors.New("имитация сбоя хранилища"))
				}
			}
			must(t, db.Callback().Create().Before("gorm:create").Register(callback, fail))
			must(t, db.Callback().Update().Before("gorm:update").Register(callback, fail))
			_, err := p.GameCommand(ctx, "owner", roomID, "once", game.Command{Kind: "advance"})
			must(t, db.Callback().Create().Remove(callback))
			must(t, db.Callback().Update().Remove(callback))
			if err == nil || !reflect.DeepEqual(before, savedGame(t, db, roomID)) {
				t.Fatal("Сбой не откатил состояние", err)
			}
			assertJournal(t, db, roomID, 1)
			var receipts int64
			must(t, db.Model(&access.GameReceipt{}).Where(&access.GameReceipt{RequestID: "once"}).Count(&receipts).Error)
			if receipts != 0 {
				t.Fatal("Сохранена квитанция неисполненной команды")
			}
		})
	}
	var wg sync.WaitGroup
	errs := make(chan error, 8)
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := access.New(db).GameCommand(ctx, "owner", roomID, "once", game.Command{Kind: "advance"})
			errs <- err
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		must(t, err)
	}
	assertJournal(t, db, roomID, 2)
	_, err := p.GameCommand(ctx, "owner", roomID, "once", game.Command{Kind: "claim", Text: "Другое тело"})
	if !errors.Is(err, access.ErrConflict) {
		t.Fatal("Ключ принят для другого тела", err)
	}
	assertJournal(t, db, roomID, 2)
}

func TestGameRecoveryBothModesPreservesStateAndMessages(t *testing.T) {
	for _, mode := range []contracts.Mode{contracts.ModeHumanStoryteller, contracts.ModeProgramStoryteller} {
		t.Run(string(mode), func(t *testing.T) {
			p, db, ctx, roomID := recoveryMatch(t, mode)
			c := game.Command{Kind: "claim", Text: "Публичное заявление"}
			_, err := p.GameCommand(ctx, "p2", roomID, "claim", c)
			must(t, err)
			conversation, err := p.CreateConversation(ctx, "p2", roomID, "p3")
			must(t, err)
			// Больше одного снимка: после восстановления доступна и пагинация.
			for i := range 55 {
				_, err = p.Send(ctx, "p2", roomID, "", fmt.Sprintf("Сообщение %d", i), fmt.Sprint(i))
				must(t, err)
			}
			_, err = p.Send(ctx, "p2", "", conversation.Id, "Личный секрет", "private")
			must(t, err)
			before := savedGame(t, db, roomID)
			p = access.New(db)
			must(t, p.RecoverGames(ctx))
			must(t, p.RecoverGames(ctx))
			after := savedGame(t, db, roomID)
			if mode == contracts.ModeProgramStoryteller {
				window := after.State.Program.Timing.Window
				if window.PausedAt.IsZero() || !window.ExpiresAt.Equal(before.State.Program.Timing.Window.ExpiresAt) {
					t.Fatal("Восстановление не заморозило прежний таймер")
				}
				before.State.Program.Timing.Window.PausedAt = window.PausedAt
			}
			if !after.State.RecoveryPaused || after.State.Phase != before.State.Phase || !reflect.DeepEqual(before.State.Players, after.State.Players) || !reflect.DeepEqual(before.State.Information, after.State.Information) || !reflect.DeepEqual(before.State.Program, after.State.Program) {
				t.Fatal("Восстановление изменило партию")
			}
			assertJournal(t, db, roomID, 3)
			// Утраченный ответ: повтор прежнего запроса возвращает текущую паузу.
			v, err := p.GameCommand(ctx, "p2", roomID, "claim", c)
			must(t, err)
			if !v.RecoveryPaused || v.Grimoire != nil {
				t.Fatal("Повтор раскрыл секреты или снял паузу")
			}
			_, err = p.GameCommand(ctx, "p2", roomID, "bad-resume", game.Command{Kind: "resume"})
			if !errors.Is(err, access.ErrDenied) {
				t.Fatal("Игрок снял паузу")
			}
			_, err = p.GameCommand(ctx, "owner", roomID, "advance", game.Command{Kind: "advance"})
			if !errors.Is(err, access.ErrConflict) {
				t.Fatal("Продвижение доступно до возобновления")
			}
			messages, err := p.Messages(ctx, "p3", roomID, "", "")
			must(t, err)
			if len(messages.Messages) != 50 || messages.NextCursor == nil {
				t.Fatal("История не восстановлена")
			}
			older, err := p.Messages(ctx, "p3", roomID, "", *messages.NextCursor)
			must(t, err)
			if len(older.Messages) != 5 {
				t.Fatal("Ранние сообщения потеряны")
			}
			private, err := p.Messages(ctx, "p3", "", conversation.Id, "")
			must(t, err)
			if len(private.Messages) != 1 || private.Messages[0].Text != "Личный секрет" {
				t.Fatal("Личная переписка потеряна")
			}
			if _, err := p.Messages(ctx, "owner", "", conversation.Id, ""); !errors.Is(err, access.ErrDenied) {
				t.Fatal("Создатель прочёл чужую переписку")
			}
			v, err = p.GameCommand(ctx, "owner", roomID, "resume", game.Command{Kind: "resume"})
			must(t, err)
			if v.RecoveryPaused || !reflect.DeepEqual(before.State.Players, savedGame(t, db, roomID).State.Players) {
				t.Fatal("Возобновление изменило роли или места")
			}
			_, err = p.GameCommand(ctx, "owner", roomID, "resume", game.Command{Kind: "resume"})
			must(t, err)
			assertJournal(t, db, roomID, 4)
		})
	}
}

func TestRecoveredCorrectionTimeoutIsJournaledAndStaysPaused(t *testing.T) {
	p, db, ctx, roomID, _ := persistedCorrection(t)
	record := savedGame(t, db, roomID)
	record.State.Program.Proposals[0].ExpiresAt = time.Now().Add(-time.Second).UTC().Format(time.RFC3339Nano)
	must(t, db.Save(&record).Error)
	must(t, p.RecoverGames(ctx))
	changed, err := p.ExpireCorrections(ctx)
	must(t, err)
	if !changed {
		t.Fatal("Таймаут не обработан")
	}
	assertJournal(t, db, roomID, 4)
	record = savedGame(t, db, roomID)
	var room access.Room
	must(t, db.Where(&access.Room{ID: roomID}).Take(&room).Error)
	if !record.State.RecoveryPaused || room.State != contracts.RoomStatePaused || record.State.Program.Proposals[0].Status != "rejected" {
		t.Fatal("Таймаут потерял результат или снял паузу")
	}
	changed, err = p.ExpireCorrections(ctx)
	must(t, err)
	if changed {
		t.Fatal("Повтор таймера создал событие")
	}
	assertJournal(t, db, roomID, 4)
	view, err := p.GameView(ctx, "owner", roomID)
	must(t, err)
	encoded, err := json.Marshal(view)
	must(t, err)
	var fields map[string]any
	must(t, json.Unmarshal(encoded, &fields))
	for _, secret := range []string{"version", "sequence", "input", "program", "seed", "decisions"} {
		if _, ok := fields[secret]; ok {
			t.Fatal("Закрытый журнал включён в проекцию", secret)
		}
	}
}
