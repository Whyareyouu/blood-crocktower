package access_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"strings"
	"sync"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestGameSeatingPersistenceAndConcurrentStart(t *testing.T) {
	for _, mode := range []contracts.Mode{contracts.ModeHumanStoryteller, contracts.ModeProgramStoryteller} {
		t.Run(string(mode), func(t *testing.T) {
			p, db, ctx := lobbyFixture(t)
			room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Игра", Mode: mode, Script: contracts.ScriptTroubleBrewing, Capacity: 7})
			must(t, err)
			players := []string{"p1", "p2", "p3", "p4", "p5", "p6", "alice"}
			if mode == contracts.ModeProgramStoryteller {
				players[6] = "owner"
			}
			for _, id := range players {
				must(t, p.Join(ctx, id, room.Room.Id))
			}
			for i, id := range players {
				must(t, p.Seat(ctx, "owner", room.Room.Id, id, i))
			}
			for _, id := range players {
				must(t, p.Ready(ctx, id, room.Room.Id, true))
			}
			var wg sync.WaitGroup
			results := make(chan *game.View, 8)
			failures := make(chan error, 8)
			for i := 0; i < 8; i++ {
				wg.Add(1)
				go func(i int) {
					defer wg.Done()
					v, e := p.StartGame(ctx, "owner", room.Room.Id, fmt.Sprintf("start-%d", i), access.StartGame{})
					results <- v
					failures <- e
				}(i)
			}
			wg.Wait()
			close(results)
			close(failures)
			for err := range failures {
				must(t, err)
			}
			var first *game.View
			for v := range results {
				if first == nil {
					first = v
				}
				if !reflect.DeepEqual(first.Players, v.Players) {
					t.Fatal("параллельный старт изменил рассадку")
				}
			}
			if len(first.Players) != 7 {
				t.Fatal("отключившиеся игроки потеряны")
			}
			seats := map[int]bool{}
			for _, player := range first.Players {
				if seats[player.Seat] || player.Seat < 0 || player.Seat > 6 {
					t.Fatal("места не уникальны")
				}
				seats[player.Seat] = true
				if mode == contracts.ModeHumanStoryteller && player.ID == "owner" {
					t.Fatal("Рассказчик рассажен как игрок")
				}
			}
			v, err := access.New(db).GameView(ctx, "p1", room.Room.Id)
			must(t, err)
			if !reflect.DeepEqual(first.Players, v.Players) {
				t.Fatal("пересоздание сервиса изменило рассадку")
			}
			var receipts int64
			must(t, db.Model(&access.GameReceipt{}).Count(&receipts).Error)
			if receipts != 8 {
				t.Fatalf("подтверждений %d", receipts)
			}
			if mode == contracts.ModeProgramStoryteller && first.Grimoire != nil {
				t.Fatal("создателю-игроку выдан Гримуар")
			}
			if _, err := p.GameView(ctx, "eve", room.Room.Id); !errors.Is(err, access.ErrDenied) {
				t.Fatal("чужой просмотр")
			}
		})
	}
}

func TestGameCommandsPrivacyDeduplicationAndRestart(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Секреты", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 8})
	must(t, err)
	players := []string{"p1", "p2", "p3", "p4", "p5", "p6", "bob", "alice"}
	for _, id := range players {
		must(t, p.Join(ctx, id, room.Room.Id))
	}
	// Создатель становится игроком и не приобретает прав Рассказчика.
	must(t, p.Storyteller(ctx, "owner", room.Room.Id, "alice"))
	players[7] = "owner"
	for i, id := range players {
		must(t, p.Seat(ctx, "owner", room.Room.Id, id, i))
	}
	for _, id := range players {
		must(t, p.Ready(ctx, id, room.Room.Id, true))
	}
	roles := []string{"imp", "poisoner", "drunk", "washerwoman", "chef", "empath", "virgin", "mayor"}
	assignments := []game.Assignment{}
	for i, id := range players {
		a := game.Assignment{PlayerID: id, Role: roles[i]}
		if a.Role == "drunk" {
			a.ShownRole = "soldier"
		}
		assignments = append(assignments, a)
	}
	start := access.StartGame{Assignments: assignments, Bluffs: []string{"monk", "slayer", "undertaker"}}
	if _, err := p.StartGame(ctx, "owner", room.Room.Id, "owner-start", start); !errors.Is(err, access.ErrDenied) {
		t.Fatal("создатель-игрок запустил ручную партию")
	}
	v, err := p.StartGame(ctx, "alice", room.Room.Id, "start", start)
	must(t, err)
	v = finishRoleDeal(t, p, ctx, room.Room.Id, "alice")
	if v.Grimoire == nil || v.Self != nil {
		t.Fatal("Рассказчик получил игровую роль или потерял Гримуар")
	}
	private, err := p.GameView(ctx, "p3", room.Room.Id)
	must(t, err)
	if private.Self == nil || private.Self.Role != "soldier" || private.Grimoire != nil {
		t.Fatal("Пьянице показана настоящая роль")
	}
	creator, err := p.GameView(ctx, "owner", room.Room.Id)
	must(t, err)
	encoded, _ := json.Marshal(creator)
	for _, secret := range []string{"redHerring", "poisoned", "shownRole", "nightQueue", "grimoire"} {
		if strings.Contains(string(encoded), secret) {
			t.Fatalf("создателю утёк %s", secret)
		}
	}
	command := game.Command{Kind: "advance"}
	first, err := p.GameCommand(ctx, "alice", room.Room.Id, "advance-once", command)
	must(t, err)
	repeated, err := access.New(db).GameCommand(ctx, "alice", room.Room.Id, "advance-once", command)
	must(t, err)
	if !reflect.DeepEqual(first, repeated) {
		t.Fatal("повтор после перезапуска изменил состояние")
	}
	if _, err := p.GameCommand(ctx, "alice", room.Room.Id, "advance-once", game.Command{Kind: "configure"}); !errors.Is(err, access.ErrConflict) {
		t.Fatal("переиспользован ключ с иным телом")
	}
	if _, err := p.GameCommand(ctx, "owner", room.Room.Id, "creator-advance", command); !errors.Is(err, access.ErrDenied) {
		t.Fatal("создатель-игрок управляет фазой")
	}
}
