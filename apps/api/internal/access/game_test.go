package access_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestDevFinishGameClosesRecoveredParty(t *testing.T) {
	regular, db, ctx, roomID := recoveryMatch(t, contracts.ModeProgramStoryteller)
	dev := access.NewWithDevMode(db, true)
	must(t, regular.RecoverGames(ctx))
	command := game.Command{Kind: "dev_finish_game"}
	if _, err := regular.GameCommand(ctx, "owner", roomID, "finish-prod", command); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Принудительное завершение доступно вне режима разработки", err)
	}
	if _, err := dev.GameCommand(ctx, "alice", roomID, "finish-player", command); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Игрок без прав завершил партию", err)
	}
	view, err := dev.GameCommand(ctx, "owner", roomID, "finish-dev", command)
	must(t, err)
	if view.Phase != "finished" || view.Winner != "" || view.Result != nil || view.RecoveryPaused || view.Arbitration.Paused || view.Arbitration.Timer != nil {
		t.Fatal("Тестовая партия не закрылась без победителя и раскрытия ролей")
	}
	room, err := dev.View(ctx, "owner", roomID)
	must(t, err)
	if room.Room.State != contracts.RoomStateFinished || room.CanSkipDevPhases != nil {
		t.Fatal("Комната осталась активной")
	}
	version := savedGame(t, db, roomID).Version
	_, err = dev.GameCommand(ctx, "owner", roomID, "finish-dev", command)
	must(t, err)
	if savedGame(t, db, roomID).Version != version {
		t.Fatal("Повтор запроса записал второе завершение")
	}
	history, err := dev.AccountHistory(ctx, "owner")
	must(t, err)
	if len(history.Entries) != 0 {
		t.Fatal("Тестовая партия попала в статистику")
	}
}

func TestDevTimerResumesExpiredTestPlayerAndStopsAtHuman(t *testing.T) {
	regular, db, ctx := lobbyFixture(t)
	dev := access.NewWithDevMode(db, true)
	room, err := dev.CreateRoom(ctx, "owner", contracts.CreateRoom{
		Name: "Ночные ходы", Mode: contracts.ModeProgramStoryteller,
		Script: contracts.ScriptTroubleBrewing, Capacity: 5,
	})
	must(t, err)
	id := room.Room.Id
	must(t, dev.FillDevLobby(ctx, "owner", id))
	_, err = dev.StartGame(ctx, "owner", id, "start", access.StartGame{})
	must(t, err)

	var record access.GameRecord
	must(t, db.Where(&access.GameRecord{RoomID: id}).Take(&record).Error)
	roles := []string{"poisoner", "empath", "chef", "soldier"}
	assignments := make([]game.Assignment, 0, len(record.State.Players))
	var testPlayer string
	for _, player := range record.State.Players {
		role := "imp"
		if player.ID != "owner" {
			role, roles = roles[0], roles[1:]
			if role == "poisoner" {
				testPlayer = player.ID
			}
		}
		assignments = append(assignments, game.Assignment{PlayerID: player.ID, Role: role})
	}
	state, err := game.NewForScript(string(contracts.ScriptTroubleBrewing), record.State.Players, assignments, []string{"monk", "slayer", "undertaker"}, "")
	must(t, err)
	state.Phase, state.Day = "night", 2
	state.NightQueue = []game.NightStep{{PlayerID: testPlayer, Role: "poisoner"}, {PlayerID: "owner", Role: "imp"}}
	state.Program = record.State.Program
	state.Program.Timing = nil
	now := time.Now()
	state.StartProgramTiming(now.Add(-time.Minute))
	// В старых состояниях истечение обязательного хода сохраняло паузу.
	state.Program.Paused, state.Program.Unresolved, state.Program.BlockedStep = true, true, true
	state.Program.Timing.Window.PausedAt = now
	record.State = state
	must(t, db.Save(&record).Error)
	must(t, db.Model(&access.Room{ID: id}).Update("state", contracts.RoomStatePaused).Error)

	changed, err := regular.AdvanceProgramTimers(ctx)
	must(t, err)
	if changed {
		t.Fatal("Тестовый ход выполнен вне режима разработки")
	}
	changed, err = dev.AdvanceProgramTimers(ctx)
	must(t, err)
	if !changed {
		t.Fatal("Просроченный тестовый ход не возобновился")
	}
	view, err := dev.GameView(ctx, "owner", id)
	must(t, err)
	if view.Arbitration.Paused || view.Self.NightAction == nil || view.Self.NightAction.Ability != "imp" {
		t.Fatal("После тестового хода должен открыться ход реального игрока")
	}
	changed, err = dev.AdvanceProgramTimers(ctx)
	must(t, err)
	if changed {
		t.Fatal("Сервер сделал выбор за реального игрока")
	}
	var event access.GameEvent
	must(t, db.Where(&access.GameEvent{RoomID: id, Sequence: record.Version + 1}).Take(&event).Error)
	if event.Kind != "night_choice" || event.ActorID != testPlayer {
		t.Fatal("Тестовый ход не сохранён в журнале игры")
	}
	memberView, err := dev.View(ctx, "owner", id)
	must(t, err)
	if memberView.CanSkipDevPhases == nil || !*memberView.CanSkipDevPhases {
		t.Fatal("У модератора нет управления временем тестовой партии")
	}
	ordinaryPlayer, err := dev.View(ctx, testPlayer, id)
	must(t, err)
	if ordinaryPlayer.DevMode == nil || !*ordinaryPlayer.DevMode || ordinaryPlayer.CanSkipDevPhases != nil {
		t.Fatal("Видимость журнала зависит от режима, а право пропуска фазы — от роли игрока")
	}
	regularPlayer, err := regular.View(ctx, testPlayer, id)
	must(t, err)
	devSpectator, err := dev.Spectate(ctx, "", id)
	must(t, err)
	regularSpectator, err := regular.Spectate(ctx, "", id)
	must(t, err)
	if regularPlayer.DevMode != nil || !devSpectator.DevMode || regularSpectator.DevMode {
		t.Fatal("Режим разработки неверно отражён в проекциях комнаты и наблюдения")
	}
	if _, err := regular.GameCommand(ctx, "owner", id, "skip-prod", game.Command{Kind: "dev_skip_night"}); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Пропуск разрешён вне режима разработки", err)
	}
	if _, err := dev.GameCommand(ctx, testPlayer, id, "skip-user", game.Command{Kind: "dev_skip_night"}); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Игрок получил право пропуска фазы", err)
	}
	must(t, dev.RecoverGames(ctx))
	view, err = dev.GameCommand(ctx, "owner", id, "skip-night", game.Command{Kind: "dev_skip_night"})
	must(t, err)
	if view.Phase != "day" || view.NightTurnSeat != 0 || view.RecoveryPaused || view.Arbitration.Paused {
		t.Fatal("Принудительное завершение восстановленной ночи должно открыть обсуждение")
	}
	view, err = dev.GameCommand(ctx, "owner", id, "propose", game.Command{
		Kind: "propose", Ability: "review", Text: "Уточнение", Reason: "Проверка завершения фазы",
	})
	must(t, err)
	if !view.Arbitration.Paused || len(view.Arbitration.Proposals) != 1 || view.Arbitration.Proposals[0].Status != "pending" {
		t.Fatal("Голосование об исправлении не открыто")
	}
	view, err = dev.GameCommand(ctx, "owner", id, "skip-day", game.Command{Kind: "dev_skip_day"})
	must(t, err)
	if view.Phase != "night" || view.Day != 3 || view.Arbitration.Paused || view.Arbitration.Proposals[0].Status != "rejected" {
		t.Fatal("Принудительное завершение дня должно закрыть голосование и открыть следующую ночь")
	}
}

func TestGameSeatingPersistenceAndConcurrentStart(t *testing.T) {
	for _, mode := range []contracts.Mode{contracts.ModeHumanStoryteller, contracts.ModeProgramStoryteller} {
		t.Run(string(mode), func(t *testing.T) {
			p, db, ctx := lobbyFixture(t)
			room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Игра", Mode: mode, Script: contracts.ScriptTroubleBrewing, Capacity: 8})
			must(t, err)
			players := []string{"p1", "p2", "p3", "p4", "p5", "p6", "alice"}
			if mode == contracts.ModeProgramStoryteller {
				players[6] = "owner"
			}
			for _, id := range players {
				must(t, p.Join(ctx, id, room.Room.Id))
			}
			must(t, p.Seat(ctx, "p1", room.Room.Id, "p1", 7))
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
