package access_test

import (
	"encoding/json"
	"errors"
	"reflect"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestProgramPersistencePermissionsAndReceipts(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	r, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Слепой арбитраж", Mode: contracts.ModeProgramStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 8})
	must(t, err)
	ids := []string{"owner", "p1", "p2", "p3", "p4", "p5", "p6"}
	for i, id := range ids {
		if id != "owner" {
			must(t, p.Join(ctx, id, r.Room.Id))
		}
		must(t, p.Seat(ctx, "owner", r.Room.Id, id, i))
	}
	for _, id := range ids {
		must(t, p.Ready(ctx, id, r.Room.Id, true))
	}
	view, err := p.StartGame(ctx, "owner", r.Room.Id, "program-start", access.StartGame{})
	must(t, err)
	view = finishRoleDeal(t, p, ctx, r.Room.Id, "owner")
	if view.Self == nil || view.Grimoire != nil || view.Arbitration == nil || !view.Arbitration.Moderator {
		t.Fatal("Создатель не стал обычным игроком-модератором")
	}
	if err := p.Room(ctx, "owner", r.Room.Id, access.ReadGrimoire); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Модератор читает Гримуар")
	}
	var saved access.GameRecord
	must(t, db.Where(&access.GameRecord{RoomID: r.Room.Id}).Take(&saved).Error)
	before, _ := json.Marshal(saved.State)
	_, err = p.StartGame(ctx, "owner", r.Room.Id, "program-start-again", access.StartGame{})
	must(t, err)
	must(t, db.Where(&access.GameRecord{RoomID: r.Room.Id}).Take(&saved).Error)
	after, _ := json.Marshal(saved.State)
	if string(before) != string(after) {
		t.Fatal("Повтор старта изменил жеребьёвку")
	}
	for _, kind := range []string{"pause", "propose", "advance", "night_resolve", "configure", "resolve_ability"} {
		_, err = p.GameCommand(ctx, "p1", r.Room.Id, "denied-"+kind, game.Command{Kind: kind, Ability: "review", Text: "Проверка"})
		if !errors.Is(err, access.ErrDenied) {
			t.Fatal("Игрок получил полномочия", kind, err)
		}
	}
	request := game.Command{Kind: "pause"}
	_, err = p.GameCommand(ctx, "owner", r.Room.Id, "pause-once", request)
	must(t, err)
	_, err = p.GameCommand(ctx, "owner", r.Room.Id, "pause-once", request)
	must(t, err)
	var room access.Room
	must(t, db.Where(&access.Room{ID: r.Room.Id}).Take(&room).Error)
	if room.State != contracts.RoomStatePaused {
		t.Fatal("Пауза не сохранена в комнате")
	}
	must(t, db.Where(&access.GameRecord{RoomID: r.Room.Id}).Take(&saved).Error)
	count := 0
	for _, e := range saved.State.History {
		if e.Kind == "technical_pause" {
			count++
		}
	}
	if count != 1 {
		t.Fatal("Повтор команды добавил событие")
	}
	restored, err := access.New(db).GameView(ctx, "owner", r.Room.Id)
	must(t, err)
	if !restored.Arbitration.Paused || restored.Grimoire != nil {
		t.Fatal("Перезапуск утратил паузу или приватность")
	}
	_, err = p.GameCommand(ctx, "owner", r.Room.Id, "proposal", game.Command{Kind: "propose", Ability: "rule_amendment", Text: "Предложено уточнение публичного правила", Reason: "Обсуждение участников"})
	must(t, err)
	one, err := access.New(db).GameView(ctx, "p1", r.Room.Id)
	must(t, err)
	if len(one.Arbitration.Proposals) != 1 || one.Arbitration.Moderator {
		t.Fatal("Предложение недоступно группе")
	}
	if !reflect.DeepEqual(restored.Players, one.Players) {
		t.Fatal("Изменились места при предложении")
	}
	for _, id := range ids[1:4] {
		_, err = p.GameCommand(ctx, id, r.Room.Id, "approve", game.Command{Kind: "proposal_vote", ProposalID: one.Arbitration.Proposals[0].ID, Yes: true})
		must(t, err)
	}
	_, err = p.GameCommand(ctx, "owner", r.Room.Id, "resume", game.Command{Kind: "resume"})
	must(t, err)
	// Admission uses a server-selected alignment even if the creator sends yes.
	must(t, p.ApplyTraveller(ctx, "alice", r.Room.Id, false))
	_, err = p.GameCommand(ctx, "owner", r.Room.Id, "admit", game.Command{Kind: "admit_traveler", PlayerID: "alice", Role: "bureaucrat", Yes: true})
	must(t, err)
	traveler, err := access.New(db).GameView(ctx, "alice", r.Room.Id)
	must(t, err)
	if traveler.Self == nil || traveler.Self.Role != "bureaucrat" || traveler.Grimoire != nil {
		t.Fatal("Странник потерял свою роль")
	}
	owner, err := p.GameView(ctx, "owner", r.Room.Id)
	must(t, err)
	for _, pub := range owner.Players {
		if pub.ID == "alice" && pub.TravelerRole != "bureaucrat" {
			t.Fatal("Роль Странника не объявлена")
		}
	}
	data, _ := json.Marshal(owner)
	if err := contracts.Validate("GameView", data); err != nil {
		t.Fatal(err)
	}
}

func TestProgramCompletesLegacySeatingWithoutReroll(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	r, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Старая подготовка", Mode: contracts.ModeProgramStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5})
	must(t, err)
	ids := []string{"owner", "p1", "p2", "p3", "p4"}
	players := []game.Player{}
	for i, id := range ids {
		if i > 0 {
			must(t, p.Join(ctx, id, r.Room.Id))
		}
		players = append(players, game.Player{ID: id, Name: id, Seat: i})
	}
	state, err := game.NewForScript("trouble_brewing", players, nil, nil, "")
	must(t, err)
	must(t, db.Create(&access.GameRecord{RoomID: r.Room.Id, State: state}).Error)
	must(t, db.Model(&access.Room{}).Where(&access.Room{ID: r.Room.Id}).Update("state", contracts.RoomStateRunning).Error)
	view, err := p.StartGame(ctx, "owner", r.Room.Id, "legacy-start", access.StartGame{})
	must(t, err)
	if view.Self == nil || view.Arbitration == nil || view.Phase != "first_night" {
		t.Fatal("Старая программная партия не продолжена")
	}
	for i, id := range ids {
		if view.Players[i].ID != id || view.Players[i].Seat != i {
			t.Fatal("Обновление изменило рассадку")
		}
	}
}
