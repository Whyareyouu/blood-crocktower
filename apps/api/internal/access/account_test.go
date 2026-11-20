package access_test

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"blood/apps/api/internal/testutil"
)

func TestAccountHistoryOnlyOwnTerminalResults(t *testing.T) {
	db := testutil.Database(t)
	for _, id := range []string{"account_player", "account_storyteller", "account_outsider"} {
		if err := db.Create(&auth.User{ID: id, Login: id, PasswordHash: "fixture"}).Error; err != nil {
			t.Fatal(err)
		}
	}
	storyteller := "account_storyteller"
	room := access.Room{ID: "account_room", Name: "Завершённая партия", CreatorID: "account_player", StorytellerID: &storyteller, Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5, State: contracts.RoomStateFinished}
	if err := db.Create(&room).Error; err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"account_player", "account_storyteller"} {
		if err := db.Create(&access.Membership{RoomID: room.ID, UserID: id, Player: id == "account_player"}).Error; err != nil {
			t.Fatal(err)
		}
	}
	ended := time.Date(2026, 11, 19, 12, 0, 0, 0, time.UTC)
	record := access.GameRecord{RoomID: room.ID, UpdatedAt: ended, State: &game.State{Winner: "evil", Players: []game.Player{{ID: "account_player", Role: "chef", Alignment: "evil"}, {ID: "secret_other", Role: "hidden_role", Alignment: "good"}}}}
	if err := db.Create(&record).Error; err != nil {
		t.Fatal(err)
	}
	policy := access.New(db)
	history, err := policy.AccountHistory(context.Background(), "account_player")
	if err != nil || len(history.Entries) != 1 {
		t.Fatal("нет личного результата", err, history)
	}
	entry := history.Entries[0]
	if entry.Role == nil || *entry.Role != "chef" || entry.Alignment == nil || *entry.Alignment != "evil" || entry.FinishedAt != ended.Format(time.RFC3339) {
		t.Fatal("неверный итог", entry)
	}
	raw, _ := json.Marshal(history)
	if contracts.Validate("AccountHistory", raw) != nil || strings.Contains(string(raw), "hidden_role") || strings.Contains(string(raw), "secret_other") || strings.Contains(string(raw), "grimoire") {
		t.Fatal("неверная или небезопасная проекция", string(raw))
	}
	led, err := policy.AccountHistory(context.Background(), storyteller)
	if err != nil || len(led.Entries) != 1 || led.Entries[0].Participation != "storyteller" || led.Entries[0].Role != nil {
		t.Fatal("ведение попало в роли игрока", err, led)
	}
	outsider, err := policy.AccountHistory(context.Background(), "account_outsider")
	if err != nil || len(outsider.Entries) != 0 {
		t.Fatal("чужая история раскрыта", err)
	}
	if err := db.Model(&access.Room{}).Where(&access.Room{ID: room.ID}).Update("state", contracts.RoomStateRunning).Error; err != nil {
		t.Fatal(err)
	}
	history, err = policy.AccountHistory(context.Background(), "account_player")
	if err != nil || len(history.Entries) != 0 {
		t.Fatal("незавершённая партия попала в историю", err)
	}
}
