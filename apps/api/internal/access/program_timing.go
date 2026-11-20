package access

import (
	"context"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

// AdvanceProgramTimers runs independently of connected clients. Checking after
// taking the room lock makes expiry safe across retries and server processes.
func (p *Policy) AdvanceProgramTimers(ctx context.Context) (bool, error) {
	var rooms []Room
	if err := p.db.WithContext(ctx).Select("id").Where(&Room{
		Mode: contracts.ModeProgramStoryteller, State: contracts.RoomStateRunning,
	}).Find(&rooms).Error; err != nil {
		return false, err
	}
	changed := false
	var failures error
	for _, room := range rooms {
		advanced := false
		err := p.withRoom(ctx, room.ID, func(tx *gorm.DB, r Room) error {
			if r.Mode != contracts.ModeProgramStoryteller || r.State != contracts.RoomStateRunning {
				return nil
			}
			var record GameRecord
			if err := tx.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return nil
				}
				return err
			}
			if !game.AdvanceProgramTimer(record.State, time.Now()) {
				return nil
			}
			if err := saveGameTransition(tx, &record, "phase_timeout", "", "", nil); err != nil {
				return err
			}
			advanced = true
			return syncGameRoom(tx, r, record.State)
		})
		if err != nil {
			failures = errors.Join(failures, err)
		} else {
			changed = changed || advanced
		}
	}
	return changed, failures
}
