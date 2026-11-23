package access

import (
	"context"
	"errors"

	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

// Spectate не создаёт членство и всегда использует проекцию без личности.
// Даже участник или Рассказчик видит здесь только публичные сведения.
type SpectatorView struct {
	StorytellerInvitation bool                  `json:"storytellerInvitation,omitempty"`
	Room                  contracts.RoomSummary `json:"room"`
	Game                  game.View             `json:"game"`
	Messages              contracts.MessageList `json:"messages"`
}

func (p *Policy) Spectate(ctx context.Context, userID, roomID string) (SpectatorView, error) {
	result := SpectatorView{Messages: contracts.MessageList{Messages: []contracts.Message{}}}
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused && r.State != contracts.RoomStateFinished {
			return ErrDenied
		}
		if err := tx.Preload("Creator").Where(&Room{ID: roomID}).Take(&r).Error; err != nil {
			return err
		}
		var record GameRecord
		if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrDenied
			}
			return err
		}
		result.StorytellerInvitation = userID != "" && r.Mode == contracts.ModeHumanStoryteller &&
			record.State.StorytellerPaused() && record.State.Storyteller.HandoffID == userID
		if r.PasswordHash != "" && !result.StorytellerInvitation {
			if _, err := membership(tx, userID, roomID); err != nil {
				return err
			}
		}
		view := game.Project(record.State, "", false)
		// Арбитраж содержит персональные действия и не входит в режим зрителя.
		view.Arbitration = nil
		result.Game = view
		result.Room = summary(r, len(view.Players))
		var messages []ChatMessage
		if err := tx.Preload("Sender").Where(map[string]any{"room_id": roomID, "conversation_id": ""}).Order("ordinal DESC").Limit(50).Find(&messages).Error; err != nil {
			return err
		}
		for i := len(messages) - 1; i >= 0; i-- {
			result.Messages.Messages = append(result.Messages.Messages, messageDTO(messages[i]))
		}
		return nil
	})
	return result, err
}
