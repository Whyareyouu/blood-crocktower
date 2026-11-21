package access

import (
	"context"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// AdvanceProgramTimers runs independently of connected clients. Checking after
// taking the room lock makes expiry safe across retries and server processes.
func (p *Policy) AdvanceProgramTimers(ctx context.Context) (bool, error) {
	var rooms []Room
	states := []any{contracts.RoomStateRunning}
	if p.devMode {
		states = append(states, contracts.RoomStatePaused)
	}
	if err := p.db.WithContext(ctx).Select("id").Where(&Room{
		Mode: contracts.ModeProgramStoryteller,
	}).Where(clause.IN{Column: clause.Column{Name: "state"}, Values: states}).Find(&rooms).Error; err != nil {
		return false, err
	}
	changed := false
	var failures error
	for _, room := range rooms {
		advanced, err := p.advanceProgramTimer(ctx, room.ID)
		if err != nil {
			failures = errors.Join(failures, err)
		} else {
			changed = changed || advanced
		}
	}
	return changed, failures
}

func (p *Policy) advanceProgramTimer(ctx context.Context, roomID string) (bool, error) {
	advanced := false
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if r.Mode != contracts.ModeProgramStoryteller ||
			(r.State != contracts.RoomStateRunning && !(p.devMode && r.State == contracts.RoomStatePaused)) {
			return nil
		}
		var record GameRecord
		if err := tx.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil
			}
			return err
		}
		now := time.Now()
		actor, command, applied := p.advanceDevNightTurn(record.State, now)
		kind := "phase_timeout"
		var input any
		if applied {
			kind, input = "night_choice", command
		} else if !game.AdvanceProgramTimer(record.State, now) {
			return nil
		}
		if err := saveGameTransition(tx, &record, kind, actor, "", input); err != nil {
			return err
		}
		advanced = true
		return syncGameRoom(tx, r, record.State)
	})
	return advanced && err == nil, err
}
