package access_test

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestSpectatorProjectionDoesNotGrantMembership(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	r, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Наблюдение", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5})
	must(t, err)
	if _, err = p.Spectate(ctx, "", r.Room.Id); err == nil {
		t.Fatal("зрителю доступно ожидание")
	}
	s := &game.State{Phase: "night", Day: 2, Players: []game.Player{{ID: "owner", Name: "Игрок", Seat: 0, Role: "imp", ShownRole: "imp", Alignment: "evil", Alive: false, PublicAlive: true, GhostVote: true}}, Choices: map[string]game.Command{"owner": {Kind: "night_choice", Text: "тайный выбор"}}, Information: map[string][]game.Information{"owner": {{Text: "тайное сведение"}}}, History: []game.PublicEvent{}, Bluffs: []string{"chef"}}
	must(t, db.Create(&access.GameRecord{RoomID: r.Room.Id, State: s}).Error)
	must(t, db.Model(&access.Room{}).Where(&access.Room{ID: r.Room.Id}).Update("state", contracts.RoomStateRunning).Error)
	must(t, db.Create(&access.Conversation{ID: "spectator-private", RoomID: r.Room.Id}).Error)
	for _, c := range []access.ChatMessage{{ID: "public-watch", RoomID: r.Room.Id, SenderID: "owner", RequestID: "public-watch", Text: "Общий разговор", CreatedAt: time.Now()}, {ID: "private-watch", RoomID: r.Room.Id, ConversationID: "spectator-private", SenderID: "owner", RequestID: "private-watch", Text: "Личный разговор", CreatedAt: time.Now()}} {
		must(t, db.Create(&c).Error)
	}
	view, err := p.Spectate(ctx, "", r.Room.Id)
	must(t, err)
	data, _ := json.Marshal(view)
	for _, secret := range []string{"imp", "chef", "тайный выбор", "тайное сведение", "Личный разговор", "grimoire", "arbitration"} {
		if strings.Contains(string(data), secret) {
			t.Fatalf("проекция зрителя раскрыла %s", secret)
		}
	}
	if !view.Game.Players[0].Alive || len(view.Messages.Messages) != 1 {
		t.Fatal("раскрыта ночная смерть или потерян общий чат")
	}
	if _, err = p.GameView(ctx, "alice", r.Room.Id); err == nil {
		t.Fatal("наблюдение дало доступ к обычной проекции")
	}
	if _, err = p.Send(ctx, "alice", r.Room.Id, "", "Вмешательство", "watch-send"); err == nil {
		t.Fatal("зритель отправил сообщение")
	}
	if _, err = p.GameCommand(ctx, "alice", r.Room.Id, "watch-command", game.Command{Kind: "vote", Yes: true}); err == nil {
		t.Fatal("зритель отправил игровую команду")
	}
	rooms, err := p.MyRooms(ctx, "alice")
	must(t, err)
	if len(rooms.Rooms) != 0 {
		t.Fatal("наблюдение создало членство")
	}
	must(t, db.Model(&access.Room{}).Where(&access.Room{ID: r.Room.Id}).Update("password_hash", "fixture").Error)
	if _, err := p.Spectate(ctx, "alice", r.Room.Id); !errors.Is(err, access.ErrDenied) {
		t.Fatalf("постороннему доступна приватная партия: %v", err)
	}
	_, err = p.Spectate(ctx, "owner", r.Room.Id)
	must(t, err)
}
