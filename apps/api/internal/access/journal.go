package access

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

// GameEvent — закрытый журнал переходов. Снимок результата сохраняет также
// случайные решения; восстановление никогда не исполняет команды заново.
// Sequence и Input не входят ни в одну клиентскую проекцию.
type GameEvent struct {
	RoomID    string          `gorm:"primaryKey;size:128"`
	Room      Room            `gorm:"constraint:OnDelete:CASCADE"`
	Sequence  uint64          `gorm:"primaryKey;autoIncrement:false"`
	Kind      string          `gorm:"size:64;not null"`
	ActorID   string          `gorm:"size:64"`
	RequestID string          `gorm:"size:128"`
	Input     json.RawMessage `gorm:"serializer:json;type:jsonb;not null"`
	State     *game.State     `gorm:"serializer:json;type:jsonb;not null"`
	CreatedAt time.Time
}

// Вызывается только внутри транзакции с блокировкой комнаты (либо миграции).
func saveGameTransition(tx *gorm.DB, record *GameRecord, kind, actorID, requestID string, input any) error {
	if input == nil {
		input = struct{}{}
	}
	data, err := json.Marshal(input)
	if err != nil {
		return err
	}
	record.Version++
	if err := tx.Create(&GameEvent{RoomID: record.RoomID, Sequence: record.Version, Kind: kind, ActorID: actorID, RequestID: requestID, Input: data, State: record.State}).Error; err != nil {
		return err
	}
	return tx.Save(record).Error
}

// InitializeGameJournal сохраняет исходный снимок старых партий без жеребьёвки
// и без ретроспективного выдумывания отсутствующих событий.
func InitializeGameJournal(tx *gorm.DB) error {
	var records []GameRecord
	if err := tx.Find(&records).Error; err != nil {
		return err
	}
	for i := range records {
		if records[i].Version == 0 {
			if err := saveGameTransition(tx, &records[i], "baseline", "", "", nil); err != nil {
				return err
			}
		}
	}
	return nil
}

func syncGameRoom(tx *gorm.DB, r Room, s *game.State) error {
	state := contracts.RoomStateRunning
	if s.Phase == "finished" || s.Winner != "" {
		state = contracts.RoomStateFinished
	} else if s.RecoveryPaused || s.StorytellerPaused() || (s.Program != nil && s.Program.Paused) {
		state = contracts.RoomStatePaused
	}
	return tx.Model(&r).Update("state", state).Error
}

// RecoverGames вызывается при запуске до HTTP и фоновых таймеров. Состояние,
// незавершённые выборы и сроки остаются прежними; добавляется только пауза.
// Повтор вызова до возобновления не создаёт ещё одного события.
func (p *Policy) RecoverGames(ctx context.Context) error {
	var rooms []Room
	if err := p.db.WithContext(ctx).Where("state IN ?", []contracts.RoomState{contracts.RoomStateRunning, contracts.RoomStatePaused}).Order("id").Find(&rooms).Error; err != nil {
		return err
	}
	for _, room := range rooms {
		if err := p.withRoom(ctx, room.ID, func(tx *gorm.DB, r Room) error {
			if r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused {
				return nil
			}
			var record GameRecord
			if err := tx.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error; err != nil {
				return err
			}
			if record.State == nil {
				return errors.New("отсутствует сохранённое состояние партии")
			}
			if game.PauseForRecovery(record.State) {
				if err := saveGameTransition(tx, &record, "recovery_pause", "", "", nil); err != nil {
					return err
				}
			}
			return syncGameRoom(tx, r, record.State)
		}); err != nil {
			return err
		}
	}
	return nil
}
