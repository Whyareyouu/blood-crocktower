package access

import (
	"context"
	"time"

	"blood/apps/api/internal/contracts"
	"gorm.io/gorm/clause"
)

// AccountHistory возвращает только личный результат завершённых партий.
// Закрытые состояния используются внутри сервера и не входят в DTO кабинета.
func (p *Policy) AccountHistory(ctx context.Context, userID string) (contracts.AccountHistory, error) {
	result := contracts.AccountHistory{Entries: []contracts.AccountHistoryEntry{}}
	if userID == "" {
		return result, ErrDenied
	}
	var memberships []Membership
	if err := p.db.WithContext(ctx).Preload("Room.Creator").Where(&Membership{UserID: userID}).Find(&memberships).Error; err != nil {
		return result, err
	}
	rooms := map[string]Room{}
	ids := []any{}
	for _, member := range memberships {
		if member.Room.State == contracts.RoomStateFinished {
			rooms[member.RoomID] = member.Room
			ids = append(ids, member.RoomID)
		}
	}
	if len(ids) == 0 {
		return result, nil
	}
	var records []GameRecord
	if err := p.db.WithContext(ctx).Where(clause.IN{Column: "room_id", Values: ids}).Order("updated_at DESC").Order("room_id").Find(&records).Error; err != nil {
		return result, err
	}
	for _, record := range records {
		state := record.State
		if state == nil || (state.Winner != "good" && state.Winner != "evil") {
			continue
		}
		room := rooms[record.RoomID]
		participation := "spectator"
		if room.StorytellerID != nil && *room.StorytellerID == userID {
			participation = "storyteller"
		}
		entry := contracts.AccountHistoryEntry{Room: summary(room, len(state.Players)), FinishedAt: record.UpdatedAt.UTC().Format(time.RFC3339), Winner: state.Winner, Participation: participation}
		for _, player := range state.Players {
			if player.ID == userID {
				role, alignment := player.Role, player.Alignment
				entry.Role = &role
				entry.Alignment = &alignment
				entry.Participation = "player"
				break
			}
		}
		result.Entries = append(result.Entries, entry)
	}
	return result, nil
}
