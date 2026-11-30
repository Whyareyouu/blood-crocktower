package access

import (
	"context"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

// ReassignProgramModerator checks the current moderator under the room lock.
// Connected replacements come from the WebSocket hub, never a client payload.
func (p *Policy) ReassignProgramModerator(ctx context.Context, roomID string, replacements func(string) []string) (bool, error) {
	changed := false
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if r.Mode != contracts.ModeProgramStoryteller ||
			(r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused) {
			return nil
		}
		var record GameRecord
		if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
			return err
		}
		if record.State == nil || record.State.Program == nil {
			return nil
		}
		moderator := record.State.Program.ModeratorID
		present := replacements(moderator)
		if len(present) == 0 {
			return nil
		}
		c := game.Command{Kind: "moderator_leave", Present: present}
		if err := game.ApplyProgramAt(record.State, moderator, c, time.Now()); err != nil {
			if errors.Is(err, game.ErrInvalid) {
				return nil
			}
			return err
		}
		if err := saveGameTransition(tx, &record, "moderator_transferred", moderator, "", c); err != nil {
			return err
		}
		changed = true
		return nil
	})
	return changed && err == nil, err
}
