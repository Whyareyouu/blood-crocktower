package access

import (
	"context"
	"errors"
	"strings"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func (p *Policy) storytellerHandoff(ctx context.Context, userID, roomID, requestID string, c game.Command) (*game.View, error) {
	digest, err := gameDigest("command", c)
	if err != nil {
		return nil, err
	}
	var result *game.View
	err = p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if userID == "" || r.Mode != contracts.ModeHumanStoryteller {
			return ErrDenied
		}
		replay, err := gameReplay(tx, roomID, userID, requestID, digest)
		if err != nil {
			return err
		}
		if replay {
			member, err := membership(tx, userID, roomID)
			if err != nil {
				return err
			}
			result, err = gameView(tx, r, member)
			return err
		}
		if r.State != contracts.RoomStatePaused || r.StorytellerID == nil {
			return ErrConflict
		}
		var record GameRecord
		if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
			return err
		}
		state := record.State
		if state == nil || !state.StorytellerPaused() || state.Winner != "" || state.Program != nil {
			return ErrConflict
		}
		desk := state.Storyteller
		if c.Kind == "storyteller_accept" {
			if desk.HandoffID != userID || *r.StorytellerID == userID {
				return ErrDenied
			}
			if err := storytellerCandidate(tx, r.ID, userID, state); err != nil {
				return err
			}
			if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&Membership{RoomID: roomID, UserID: userID}).Error; err != nil {
				return err
			}
			if err := tx.Model(&r).Update("storyteller_id", userID).Error; err != nil {
				return err
			}
			r.StorytellerID = &userID
			desk.HandoffID, desk.Desk.HandoffLogin = "", ""
		} else {
			member, err := membership(tx, userID, roomID)
			if err != nil || !isStoryteller(r, member) {
				return ErrDenied
			}
			if c.Kind == "storyteller_invite" {
				login := strings.ToLower(strings.TrimSpace(c.Text))
				if login == "" || len(login) > 32 {
					return ErrInvalid
				}
				var target auth.User
				err := tx.Select("id", "login").Where(&auth.User{Login: login}).Take(&target).Error
				if errors.Is(err, gorm.ErrRecordNotFound) || target.ID == userID {
					return ErrConflict
				}
				if err != nil {
					return err
				}
				if err := storytellerCandidate(tx, r.ID, target.ID, state); err != nil {
					return err
				}
				desk.HandoffID, desk.Desk.HandoffLogin = target.ID, target.Login
			} else {
				desk.HandoffID, desk.Desk.HandoffLogin = "", ""
			}
		}
		if err := saveGameTransition(tx, &record, c.Kind, userID, requestID, c); err != nil {
			return err
		}
		if err := saveGameReceipt(tx, roomID, userID, requestID, digest); err != nil {
			return err
		}
		view := game.Project(state, userID, *r.StorytellerID == userID)
		result = &view
		return nil
	})
	return result, err
}

func storytellerCandidate(tx *gorm.DB, roomID, target string, state *game.State) error {
	for _, player := range state.Players {
		if player.ID == target {
			return ErrDenied
		}
	}
	member, err := membership(tx, target, roomID)
	if err != nil && !errors.Is(err, ErrDenied) {
		return err
	}
	if member.Player {
		return ErrDenied
	}
	return nil
}
