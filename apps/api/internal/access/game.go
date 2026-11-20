package access

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math/big"
	"time"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

// GameRecord хранится в той же транзакции, что рассадка и подтверждение команды.
// JSON содержит закрытое состояние и никогда не сериализуется в HTTP/WS напрямую.
type GameRecord struct {
	RoomID    string      `gorm:"primaryKey;size:128"`
	Room      Room        `gorm:"constraint:OnDelete:CASCADE"`
	Version   uint64      `gorm:"not null;default:0"`
	State     *game.State `gorm:"serializer:json;type:jsonb;not null"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

// GameReceipt не содержит порядковых номеров событий для клиентской проекции.
type GameReceipt struct {
	RoomID    string `gorm:"primaryKey;size:128"`
	Room      Room   `gorm:"constraint:OnDelete:CASCADE"`
	UserID    string `gorm:"primaryKey;size:64"`
	RequestID string `gorm:"primaryKey;size:128"`
	Digest    string `gorm:"size:64;not null"`
	CreatedAt time.Time
}

type StartGame struct {
	Assignments []game.Assignment `json:"assignments,omitempty"`
	Bluffs      []string          `json:"bluffs,omitempty"`
	RedHerring  string            `json:"redHerring,omitempty"`
}

func isStoryteller(r Room, member Membership) bool {
	return r.Mode == contracts.ModeHumanStoryteller && r.StorytellerID != nil && *r.StorytellerID == member.UserID && !member.Player
}

func (p *Policy) GameView(ctx context.Context, userID, roomID string) (*game.View, error) {
	view, _, err := p.GameViewWithExpiry(ctx, userID, roomID)
	return view, err
}

// GameViewWithExpiry reports a committed timeout so transports can notify
// other subscribers even when expiration was triggered by a read.
func (p *Policy) GameViewWithExpiry(ctx context.Context, userID, roomID string) (*game.View, bool, error) {
	var result *game.View
	var expired bool
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		member, err := membership(tx, userID, roomID)
		if err != nil {
			return err
		}
		result, expired, err = gameViewExpiring(tx, r, member)
		return err
	})
	return result, expired && err == nil, err
}

func gameView(tx *gorm.DB, r Room, member Membership) (*game.View, error) {
	view, _, err := gameViewExpiring(tx, r, member)
	return view, err
}

func gameViewExpiring(tx *gorm.DB, r Room, member Membership) (*game.View, bool, error) {
	var record GameRecord
	err := tx.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	expired, err := expireCorrection(tx, r, &record, time.Now())
	if err != nil {
		return nil, false, err
	}
	view := game.Project(record.State, member.UserID, isStoryteller(r, member))
	return &view, expired, nil
}

func gameDigest(kind string, command any) (string, error) {
	data, err := json.Marshal(struct {
		Kind    string
		Command any
	}{kind, command})
	if err != nil {
		return "", err
	}
	digest := sha256.Sum256(data)
	return hex.EncodeToString(digest[:]), nil
}

func gameReplay(tx *gorm.DB, roomID, userID, requestID, digest string) (bool, error) {
	if requestID == "" || len(requestID) > 128 {
		return false, ErrInvalid
	}
	var receipt GameReceipt
	err := tx.Where(&GameReceipt{RoomID: roomID, UserID: userID, RequestID: requestID}).Take(&receipt).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if receipt.Digest != digest {
		return false, ErrConflict
	}
	return true, nil
}

func saveGameReceipt(tx *gorm.DB, roomID, userID, requestID, digest string) error {
	return tx.Create(&GameReceipt{RoomID: roomID, UserID: userID, RequestID: requestID, Digest: digest}).Error
}

// StartGame сериализуется общей блокировкой комнаты. Список участников берётся
// из сохранённого членства, а не из реестра WebSocket-присутствия.
func (p *Policy) StartGame(ctx context.Context, userID, roomID, requestID string, c StartGame) (*game.View, error) {
	var result *game.View
	digest, err := gameDigest("start", c)
	if err != nil {
		return nil, err
	}
	err = p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		member, err := membership(tx, userID, roomID)
		if err != nil {
			return err
		}
		if !isStoryteller(r, member) && !(r.Mode == contracts.ModeProgramStoryteller && r.CreatorID == userID && member.Player) {
			return ErrDenied
		}
		replay, err := gameReplay(tx, roomID, userID, requestID, digest)
		if err != nil {
			return err
		}
		if replay {
			result, err = gameView(tx, r, member)
			return err
		}
		var count int64
		if err := tx.Model(&GameRecord{}).Where(&GameRecord{RoomID: roomID}).Count(&count).Error; err != nil {
			return err
		}
		// Даже новый requestId не запускает повторную жеребьёвку.
		if count > 0 {
			// До этапа 6 программные комнаты сохраняли только рассадку. При
			// повторном старте завершаем подготовку, сохраняя выбранные места.
			if r.Mode == contracts.ModeProgramStoryteller {
				var existing GameRecord
				if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&existing).Error; err != nil {
					return err
				}
				if existing.State.Program == nil && existing.State.Phase == "preparation" {
					state, err := game.NewProgram(string(r.Script), existing.State.Players, r.CreatorID)
					if err != nil {
						return ErrInvalid
					}
					existing.State = state
					if err := saveGameTransition(tx, &existing, "program_upgrade", userID, requestID, c); err != nil {
						return err
					}
				}
			}
			result, err = gameView(tx, r, member)
			if err != nil {
				return err
			}
			return saveGameReceipt(tx, roomID, userID, requestID, digest)
		}
		if r.State != contracts.RoomStateWaiting {
			return ErrConflict
		}
		if r.Mode == contracts.ModeProgramStoryteller && (len(c.Assignments) > 0 || len(c.Bluffs) > 0 || c.RedHerring != "") {
			return ErrInvalid
		}
		var members []Membership
		if err := tx.Preload("User").Where(&Membership{RoomID: roomID}).Order("user_id").Find(&members).Error; err != nil {
			return err
		}
		players := []game.Player{}
		for _, m := range members {
			if !m.Player {
				continue
			}
			if !m.Ready {
				return ErrConflict
			}
			players = append(players, game.Player{ID: m.UserID, Name: m.User.Login})
		}
		if len(players) < 5 || len(players) > 20 || (r.Mode == contracts.ModeHumanStoryteller && len(players) > 15 && len(c.Assignments) == 0) {
			return ErrConflict
		}
		for i := len(players) - 1; i > 0; i-- {
			n, err := rand.Int(rand.Reader, big.NewInt(int64(i+1)))
			if err != nil {
				return err
			}
			j := int(n.Int64())
			players[i], players[j] = players[j], players[i]
		}
		for i := range players {
			players[i].Seat = i
		}
		state, err := game.NewForScript(string(r.Script), players, c.Assignments, c.Bluffs, c.RedHerring)
		if r.Mode == contracts.ModeProgramStoryteller {
			state, err = game.NewProgram(string(r.Script), players, r.CreatorID)
		}
		if err != nil {
			return ErrInvalid
		}
		state.CandidateVoting = true
		state.EnableRoleDeal()
		if err := p.advanceDevRoleDeal(state); err != nil {
			return err
		}
		if r.Mode == contracts.ModeProgramStoryteller {
			state.StartProgramTiming(time.Now())
		}
		for _, player := range players {
			if err := tx.Model(&Membership{}).Where(&Membership{RoomID: roomID, UserID: player.ID}).Update("seat", player.Seat).Error; err != nil {
				return err
			}
		}
		if err := saveGameTransition(tx, &GameRecord{RoomID: roomID, State: state}, "start", userID, requestID, c); err != nil {
			return err
		}
		if err := tx.Model(&r).Update("state", contracts.RoomStateRunning).Error; err != nil {
			return err
		}
		if err := saveGameReceipt(tx, roomID, userID, requestID, digest); err != nil {
			return err
		}
		view := game.Project(state, userID, isStoryteller(r, member))
		result = &view
		return nil
	})
	return result, err
}

func (p *Policy) GameCommand(ctx context.Context, userID, roomID, requestID string, c game.Command) (*game.View, error) {
	var result *game.View
	var rejected error
	digest, err := gameDigest("command", c)
	if err != nil {
		return nil, err
	}
	err = p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		member, err := membership(tx, userID, roomID)
		if err != nil {
			return err
		}
		replay, err := gameReplay(tx, roomID, userID, requestID, digest)
		if err != nil {
			return err
		}
		if replay {
			result, err = gameView(tx, r, member)
			return err
		}
		if r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused {
			return ErrConflict
		}
		var record GameRecord
		if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrConflict
			}
			return err
		}
		expired, err := expireCorrection(tx, r, &record, time.Now())
		if err != nil {
			return err
		}
		if expired && c.Kind == "proposal_vote" {
			// Commit the timeout even when rejecting a late vote.
			rejected = ErrConflict
			return nil
		}
		// Заявка, членство и игровая роль Странника меняются атомарно под
		// общей блокировкой комнаты. Имя берётся из БД, а не из команды клиента.
		var application TravellerRequest
		if c.Kind == "admit_traveler" {
			if !isStoryteller(r, member) && !(r.Mode == contracts.ModeProgramStoryteller && r.CreatorID == userID && member.Player) {
				return ErrDenied
			}
			if err := tx.Preload("User").Where(&TravellerRequest{RoomID: roomID, UserID: c.PlayerID}).Take(&application).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return ErrConflict
				}
				return err
			}
			if _, err := membership(tx, c.PlayerID, roomID); err == nil {
				return ErrConflict
			} else if !errors.Is(err, ErrDenied) {
				return err
			}
			if len(record.State.Players) >= r.Capacity {
				return ErrConflict
			}
			c.Text = application.User.Login
		}
		now := time.Now()
		var commandErr error
		if r.Mode == contracts.ModeProgramStoryteller {
			commandErr = game.ApplyProgramAt(record.State, userID, c, now)
		} else {
			commandErr = game.Apply(record.State, userID, isStoryteller(r, member), c)
		}
		if err := commandErr; err != nil {
			if errors.Is(err, game.ErrDenied) {
				return ErrDenied
			}
			return ErrConflict
		}
		if c.Kind == "take_card" {
			if err := p.advanceDevRoleDeal(record.State); err != nil {
				return err
			}
			if record.State.Program != nil && record.State.Program.Timing != nil {
				record.State.StartProgramTiming(now)
			}
		}
		if c.Kind == "admit_traveler" {
			var seat *int
			for _, player := range record.State.Players {
				if player.ID == c.PlayerID {
					value := player.Seat
					seat = &value
					break
				}
			}
			if seat == nil {
				return ErrConflict
			}
			if err := tx.Create(&Membership{RoomID: roomID, UserID: c.PlayerID, Player: true, Seat: seat, Ready: true}).Error; err != nil {
				return err
			}
			if err := tx.Where(&TravellerRequest{RoomID: roomID, UserID: c.PlayerID}).Delete(&TravellerRequest{}).Error; err != nil {
				return err
			}
		}
		if err := saveGameTransition(tx, &record, c.Kind, userID, requestID, c); err != nil {
			return err
		}
		if err := syncGameRoom(tx, r, record.State); err != nil {
			return err
		}
		if err := saveGameReceipt(tx, roomID, userID, requestID, digest); err != nil {
			return err
		}
		view := game.Project(record.State, userID, isStoryteller(r, member))
		result = &view
		return nil
	})
	if err == nil && rejected != nil {
		err = rejected
	}
	return result, err
}
