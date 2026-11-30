package access_test

import (
	"errors"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestStorytellerHandoffRequiresConsentAndRevokesFormerAccess(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{
		Name: "Передача ведения", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5,
	})
	must(t, err)
	id := room.Room.Id
	players := []string{"p1", "p2", "p3", "p4", "p5"}
	for _, player := range players {
		must(t, p.Join(ctx, player, id))
	}
	for _, player := range players {
		must(t, p.Ready(ctx, player, id, true))
	}
	view, err := p.StartGame(ctx, "owner", id, "start", access.StartGame{ManualRulings: true})
	must(t, err)
	if !view.ManualRulings {
		t.Fatal("режим ручных исключений потерян при старте")
	}
	_, err = p.GameCommand(ctx, "owner", id, "running-invitation", game.Command{Kind: "storyteller_invite", Text: "alice"})
	if !errors.Is(err, access.ErrConflict) {
		t.Fatalf("приглашение принято без паузы: %v", err)
	}
	_, err = p.GameCommand(ctx, "owner", id, "set-notes", game.Command{Kind: "storyteller_notes", Text: "закрытая запись"})
	must(t, err)
	_, err = p.GameCommand(ctx, "owner", id, "pause", game.Command{Kind: "storyteller_pause"})
	must(t, err)
	_, err = p.GameCommand(ctx, "owner", id, "invalid-target", game.Command{Kind: "storyteller_invite", Text: "p1"})
	if !errors.Is(err, access.ErrDenied) {
		t.Fatalf("игрок получил приглашение: %v", err)
	}
	_, err = p.GameCommand(ctx, "owner", id, "invite", game.Command{Kind: "storyteller_invite", Text: "alice"})
	must(t, err)
	must(t, db.Model(&access.Room{}).Where(&access.Room{ID: id}).Update("password_hash", "fixture").Error)
	spectator, err := p.Spectate(ctx, "alice", id)
	must(t, err)
	if !spectator.StorytellerInvitation || spectator.Game.Grimoire != nil {
		t.Fatal("приглашение отсутствует или выдаёт закрытые сведения")
	}
	if _, err = p.Spectate(ctx, "bob", id); !errors.Is(err, access.ErrDenied) {
		t.Fatal("частная комната открылась постороннему зрителю")
	}
	_, err = p.GameCommand(ctx, "bob", id, "wrong-accept", game.Command{Kind: "storyteller_accept"})
	if !errors.Is(err, access.ErrDenied) {
		t.Fatalf("чужое приглашение принято: %v", err)
	}
	view, err = p.GameCommand(ctx, "alice", id, "accept", game.Command{Kind: "storyteller_accept"})
	must(t, err)
	if view.Grimoire == nil || view.Grimoire.Desk.Notes != "закрытая запись" || view.Self != nil || !view.StorytellerPaused {
		t.Fatal("закрытый Гримуар, заметки или пауза не переданы")
	}
	old, err := p.GameView(ctx, "owner", id)
	must(t, err)
	if old.Grimoire != nil || old.Self != nil {
		t.Fatal("прежнему Рассказчику осталась закрытая проекция")
	}
	_, err = p.GameCommand(ctx, "owner", id, "old-resume", game.Command{Kind: "storyteller_resume"})
	if !errors.Is(err, access.ErrDenied) {
		t.Fatalf("прежний Рассказчик сохранил полномочия: %v", err)
	}
}
