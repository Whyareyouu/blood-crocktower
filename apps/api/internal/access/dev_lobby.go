package access

import (
	"context"
	"fmt"
	"strings"
	"time"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const devPlayerPrefix = "dev-test-player-"

func (p *Policy) canSkipDevPhases(r Room, member Membership) bool {
	if !p.devMode || (r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused) {
		return false
	}
	return isStoryteller(r, member) || (r.Mode == contracts.ModeProgramStoryteller && r.CreatorID == member.UserID)
}

func (p *Policy) advanceDevNightTurn(state *game.State, now time.Time) (string, game.Command, bool) {
	if !p.devMode || state == nil || state.Program == nil || state.Program.Timing == nil {
		return "", game.Command{}, false
	}
	window := state.Program.Timing.Window
	if window == nil || window.Kind != "night_turn" || !strings.HasPrefix(window.PlayerID, devPlayerPrefix) {
		return "", game.Command{}, false
	}
	command, applied := game.ApplyDevNightChoice(state, window.PlayerID, now)
	if !applied {
		return "", game.Command{}, false
	}
	return window.PlayerID, command, true
}

func (p *Policy) FillDevLobby(ctx context.Context, userID, roomID string) error {
	if !p.devMode || userID == "" {
		return ErrDenied
	}
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, room Room) error {
		if room.CreatorID != userID {
			return ErrDenied
		}
		if room.State != contracts.RoomStateWaiting || room.Capacity < 5 {
			return ErrConflict
		}
		var players []Membership
		if err := tx.Where(map[string]any{"room_id": roomID, "player": true}).Find(&players).Error; err != nil {
			return err
		}
		occupied := make(map[int]bool, room.Capacity)
		used := make(map[string]bool, len(players))
		for _, player := range players {
			used[player.UserID] = true
			if player.Seat != nil {
				occupied[*player.Seat] = true
			}
		}
		freeSeat := func() *int {
			for seat := 0; seat < room.Capacity; seat++ {
				if !occupied[seat] {
					occupied[seat] = true
					return &seat
				}
			}
			return nil
		}
		for _, player := range players {
			if player.UserID != userID && !strings.HasPrefix(player.UserID, devPlayerPrefix) {
				continue
			}
			if player.Seat == nil {
				player.Seat = freeSeat()
				if player.Seat == nil {
					return ErrConflict
				}
			}
			if err := tx.Model(&player).Updates(map[string]any{"seat": *player.Seat, "ready": true}).Error; err != nil {
				return err
			}
		}
		for index, count := 1, len(players); count < 5; index++ {
			id := fmt.Sprintf("%s%d", devPlayerPrefix, index)
			if used[id] {
				continue
			}
			seat := freeSeat()
			if seat == nil {
				return ErrConflict
			}
			// Кириллица в логине исключает вход через обычную авторизацию.
			bot := auth.User{ID: id, Login: fmt.Sprintf("Тестовый игрок %d", index)}
			if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&bot).Error; err != nil {
				return err
			}
			if err := tx.Create(&Membership{RoomID: roomID, UserID: id, Seat: seat, Player: true, Ready: true}).Error; err != nil {
				return err
			}
			count++
		}
		return nil
	})
}

func (p *Policy) advanceDevRoleDeal(state *game.State) error {
	if !p.devMode || state.Deal == nil {
		return nil
	}
	for strings.HasPrefix(state.Deal.TurnID, devPlayerPrefix) {
		used := make(map[int]bool, len(state.Deal.Taken))
		for _, card := range state.Deal.Taken {
			used[card] = true
		}
		card := 0
		for used[card] {
			card++
		}
		command := game.Command{Kind: "take_card", Number: card}
		var err error
		if state.Program != nil {
			err = game.ApplyProgram(state, state.Deal.TurnID, command)
		} else {
			err = game.Apply(state, state.Deal.TurnID, false, command)
		}
		if err != nil {
			return err
		}
	}
	return nil
}
