package access

import (
	"context"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

func expireCorrection(tx *gorm.DB, r Room, record *GameRecord, now time.Time) (bool, error) {
	if !game.ExpireCorrection(record.State, now) {
		return false, nil
	}
	if err := saveGameTransition(tx, record, "correction_timeout", "", "", nil); err != nil {
		return false, err
	}
	return true, syncGameRoom(tx, r, record.State)
}

// ExpireCorrections also runs without connected clients. Locking each room
// serializes timeout, final vote, replay and simultaneous API processes.
func (p *Policy) ExpireCorrections(ctx context.Context) (bool, error) {
	var rooms []Room
	if err := p.db.WithContext(ctx).Where(&Room{Mode: contracts.ModeProgramStoryteller, State: contracts.RoomStatePaused}).Find(&rooms).Error; err != nil {
		return false, err
	}
	changed := false
	for _, room := range rooms {
		err := p.withRoom(ctx, room.ID, func(tx *gorm.DB, r Room) error {
			var record GameRecord
			if err := tx.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return nil
				}
				return err
			}
			expired, err := expireCorrection(tx, r, &record, time.Now())
			changed = changed || expired
			return err
		})
		if err != nil {
			return changed, err
		}
	}
	return changed, nil
}
