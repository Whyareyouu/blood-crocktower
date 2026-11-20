package access_test

import (
	"context"
	"errors"
	"fmt"
	"reflect"
	"sync"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"gorm.io/gorm"
)

func persistedCorrection(t *testing.T) (*access.Policy, *gorm.DB, context.Context, string, string) {
	t.Helper()
	p, db, ctx := lobbyFixture(t)
	r, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Исправления", Mode: contracts.ModeProgramStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 8})
	must(t, err)
	for i, id := range []string{"owner", "p1", "p2", "p3", "p4"} {
		if i > 0 {
			must(t, p.Join(ctx, id, r.Room.Id))
		}
		must(t, p.Seat(ctx, "owner", r.Room.Id, id, i))
	}
	for _, id := range []string{"owner", "p1", "p2", "p3", "p4"} {
		must(t, p.Ready(ctx, id, r.Room.Id, true))
	}
	_, err = p.StartGame(ctx, "owner", r.Room.Id, "start", access.StartGame{})
	must(t, err)
	finishRoleDeal(t, p, ctx, r.Room.Id, "owner")
	view, err := p.GameCommand(ctx, "owner", r.Room.Id, "proposal", game.Command{Kind: "propose", Ability: "review", Text: "Разбор события", Reason: "Неточное публичное заявление"})
	must(t, err)
	return p, db, ctx, r.Room.Id, view.Arbitration.Proposals[0].ID
}

func TestCorrectionPersistenceConcurrentVotesAndReplay(t *testing.T) {
	p, db, ctx, roomID, proposalID := persistedCorrection(t)
	var before access.GameRecord
	must(t, db.Where(&access.GameRecord{RoomID: roomID}).Take(&before).Error)
	view, err := access.New(db).GameView(ctx, "p1", roomID)
	must(t, err)
	q := view.Arbitration.Proposals[0]
	// No sockets exist: disconnected players still determine the denominator.
	if len(q.Eligible) != 4 || q.Threshold != 2 || !view.Arbitration.Paused || view.Grimoire != nil {
		t.Fatal("Не восстановлен состав, срок, пауза или приватность")
	}
	_, err = p.GameCommand(ctx, "owner", roomID, "owner-vote", game.Command{Kind: "proposal_vote", ProposalID: proposalID, Yes: true})
	if !errors.Is(err, access.ErrDenied) {
		t.Fatal("Создатель проголосовал", err)
	}
	_, err = p.GameCommand(ctx, "alice", roomID, "outsider", game.Command{Kind: "proposal_vote", ProposalID: proposalID, Yes: true})
	if !errors.Is(err, access.ErrDenied) {
		t.Fatal("Посторонний проголосовал", err)
	}
	var wg sync.WaitGroup
	errs := make(chan error, 2)
	for _, id := range []string{"p1", "p2"} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := access.New(db).GameCommand(ctx, id, roomID, "vote", game.Command{Kind: "proposal_vote", ProposalID: proposalID, Yes: true})
			errs <- err
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		must(t, err)
	}
	_, err = p.GameCommand(ctx, "p2", roomID, "vote", game.Command{Kind: "proposal_vote", ProposalID: proposalID, Yes: true})
	must(t, err)
	var after access.GameRecord
	must(t, db.Where(&access.GameRecord{RoomID: roomID}).Take(&after).Error)
	count := 0
	for _, event := range after.State.History {
		if event.Kind == "correction" {
			count++
		}
	}
	if count != 1 || after.State.Program.Proposals[0].Status != "accepted" || !reflect.DeepEqual(before.State.Players, after.State.Players) || !reflect.DeepEqual(before.State.Information, after.State.Information) {
		t.Fatal("Исправление повторилось или изменило секреты")
	}
	var room access.Room
	must(t, db.Where(&access.Room{ID: roomID}).Take(&room).Error)
	if room.State != contracts.RoomStateRunning {
		t.Fatal("Пауза голосования не снята")
	}
}

func TestCorrectionTimeoutPersistsWithoutClientsAndRejectsLateVote(t *testing.T) {
	for _, mode := range []string{"timer", "read", "late_vote"} {
		t.Run(mode, func(t *testing.T) {
			p, db, ctx, roomID, id := persistedCorrection(t)
			var record access.GameRecord
			must(t, db.Where(&access.GameRecord{RoomID: roomID}).Take(&record).Error)
			record.State.Program.Proposals[0].ExpiresAt = time.Now().Add(-time.Second).UTC().Format(time.RFC3339Nano)
			must(t, db.Save(&record).Error)
			switch mode {
			case "timer":
				changed, err := access.New(db).ExpireCorrections(ctx)
				must(t, err)
				if !changed {
					t.Fatal("Таймер не сохранил отказ")
				}
			case "read":
				_, err := access.New(db).GameView(ctx, "p1", roomID)
				must(t, err)
			case "late_vote":
				_, err := p.GameCommand(ctx, "p1", roomID, "late", game.Command{Kind: "proposal_vote", ProposalID: id, Yes: true})
				if !errors.Is(err, access.ErrConflict) {
					t.Fatal("Просроченный голос принят", err)
				}
			}
			must(t, db.Where(&access.GameRecord{RoomID: roomID}).Take(&record).Error)
			if record.State.Program.Proposals[0].Status != "rejected" {
				t.Fatal("Отказ не сохранён")
			}
			changed, err := p.ExpireCorrections(ctx)
			must(t, err)
			if changed {
				t.Fatal("Повтор таймера повторил отказ")
			}
		})
	}
}

func TestCorrectionAllNoVotesFinishPersistedBallotEarly(t *testing.T) {
	p, _, ctx, roomID, id := persistedCorrection(t)
	var view *game.View
	for i := 1; i <= 4; i++ {
		var err error
		view, err = p.GameCommand(ctx, fmt.Sprintf("p%d", i), roomID, "no", game.Command{Kind: "proposal_vote", ProposalID: id})
		must(t, err)
	}
	if view.Arbitration.Proposals[0].Status != "rejected" || view.Arbitration.Paused {
		t.Fatal("Все проголосовали против, но партия ждёт таймер")
	}
}
