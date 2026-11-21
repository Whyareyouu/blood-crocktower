package access_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

func TestStage5TwentyPlayerPreparationPersistsTravellerAssignments(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Двадцать участников", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 20})
	must(t, err)
	roles := []string{"washerwoman", "librarian", "investigator", "chef", "empath", "fortuneteller", "undertaker", "monk", "ravenkeeper", "butler", "recluse", "poisoner", "spy", "scarletwoman", "imp", "beggar", "bureaucrat", "gunslinger", "scapegoat", "thief"}
	start := access.StartGame{Bluffs: []string{"virgin", "slayer", "soldier"}, RedHerring: "p1"}
	for i := range roles {
		id := fmt.Sprintf("p%d", i+1)
		if i >= 6 {
			must(t, db.Create(&auth.User{ID: id, Login: id, PasswordHash: "fixture"}).Error)
		}
		must(t, p.Join(ctx, id, room.Room.Id))
		must(t, p.Seat(ctx, "owner", room.Room.Id, id, i))
	}
	for i, role := range roles {
		id := fmt.Sprintf("p%d", i+1)
		must(t, p.Ready(ctx, id, room.Room.Id, true))
		assignment := game.Assignment{PlayerID: id, Role: role}
		if role == "beggar" {
			assignment.Alignment = "evil"
		}
		start.Assignments = append(start.Assignments, assignment)
	}
	payload, err := json.Marshal(start)
	must(t, err)
	must(t, contracts.Validate("StartGame", payload))
	view, err := p.StartGame(ctx, "owner", room.Room.Id, "twenty-start", start)
	must(t, err)
	view = finishRoleDeal(t, p, ctx, room.Room.Id, "owner")
	if len(view.Players) != 20 || view.Grimoire == nil {
		t.Fatal("не сохранена подготовка двадцати участников")
	}
	seats := map[int]bool{}
	for _, player := range view.Players {
		if seats[player.Seat] || player.Seat < 0 || player.Seat >= 20 {
			t.Fatal("потеряна уникальность мест")
		}
		seats[player.Seat] = true
	}
	view, err = access.New(db).GameView(ctx, "p16", room.Room.Id)
	must(t, err)
	if view.Grimoire != nil || view.Self == nil || view.Self.Role != "beggar" || view.Self.Alignment != "evil" {
		t.Fatal("не сохранена скрытая назначенная сторона Странника")
	}
	_, err = p.GameCommand(ctx, "owner", room.Room.Id, "twenty-night", game.Command{Kind: "advance"})
	must(t, err)
	view, err = p.GameView(ctx, "p16", room.Room.Id)
	must(t, err)
	if len(view.Self.Information) != 1 || len(view.Self.Information[0].Targets) != 1 || view.Self.Information[0].Targets[0] != "p15" {
		t.Fatal("Странник не получил собственные начальные сведения о Демоне")
	}
}

func TestStage5ScriptsRejectLatePlayers(t *testing.T) {
	for _, script := range []contracts.Script{contracts.ScriptBadMoonRising, contracts.ScriptSectsAndViolets} {
		t.Run(string(script), func(t *testing.T) {
			p, db, ctx := lobbyFixture(t)
			room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Полная коробка", Mode: contracts.ModeHumanStoryteller, Script: script, Capacity: 6})
			must(t, err)
			for i := 1; i <= 5; i++ {
				id := fmt.Sprintf("p%d", i)
				must(t, p.Join(ctx, id, room.Room.Id))
				must(t, p.Seat(ctx, "owner", room.Room.Id, id, i-1))
			}
			for i := 1; i <= 5; i++ {
				must(t, p.Ready(ctx, fmt.Sprintf("p%d", i), room.Room.Id, true))
			}
			_, err = p.StartGame(ctx, "owner", room.Room.Id, "start", access.StartGame{})
			must(t, err)
			finishRoleDeal(t, p, ctx, room.Room.Id, "owner")
			// A request saved by an older version cannot bypass the fixed roster.
			must(t, db.Create(&access.TravellerRequest{RoomID: room.Room.Id, UserID: "bob"}).Error)
			command := game.Command{Kind: "admit_traveler", PlayerID: "bob", Role: "thief"}
			if _, err := p.GameCommand(ctx, "owner", room.Room.Id, "admit", command); !errors.Is(err, access.ErrConflict) {
				t.Fatal("Рассказчик изменил состав начатой партии", err)
			}
			if _, err := p.GameView(ctx, "bob", room.Room.Id); !errors.Is(err, access.ErrDenied) {
				t.Fatal("Опоздавший получил доступ к игре", err)
			}
			watcher, err := p.Spectate(ctx, "bob", room.Room.Id)
			must(t, err)
			if len(watcher.Game.Players) != 5 || watcher.Game.Self != nil || watcher.Game.Grimoire != nil {
				t.Fatal("Режим зрителя изменил состав или раскрыл скрытые сведения")
			}
		})
	}
}

func TestMatronRestrictsNewWhispersToNeighbours(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	room, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Матрона", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 6})
	must(t, err)
	players := []game.Player{}
	for i := 1; i <= 6; i++ {
		id := fmt.Sprintf("p%d", i)
		must(t, p.Join(ctx, id, room.Room.Id))
		players = append(players, game.Player{ID: id, Name: id, Seat: i - 1})
	}
	old, err := p.CreateConversation(ctx, "p1", room.Room.Id, "p3")
	must(t, err)
	_, err = p.Send(ctx, "p1", "", old.Id, "Ранее известное сообщение", "before")
	must(t, err)
	state, err := game.New(players, nil, nil, "")
	must(t, err)
	state.Phase = "day"
	state.Day = 1
	for i := range state.Players {
		state.Players[i].Role, state.Players[i].ShownRole, state.Players[i].Alignment = "soldier", "soldier", "good"
	}
	state.Players[0].Role = "imp"
	state.Players[5].Role = "matron"
	record := access.GameRecord{RoomID: room.Room.Id, State: state}
	must(t, db.Create(&record).Error)
	if _, err := p.CreateConversation(ctx, "p1", room.Room.Id, "p3"); !errors.Is(err, access.ErrConflict) {
		t.Fatal("Матрона разрешила новую беседу с несоседом", err)
	}
	if _, err := p.Send(ctx, "p1", "", old.Id, "Запрещённый шёпот", "blocked"); !errors.Is(err, access.ErrConflict) {
		t.Fatal("Матрона разрешила сообщение в старую беседу с несоседом", err)
	}
	prior, err := p.Messages(ctx, "p1", "", old.Id, "")
	must(t, err)
	if len(prior.Messages) != 1 || prior.Messages[0].Text != "Ранее известное сообщение" {
		t.Fatal("история потеряна или запрещённое сообщение сохранено")
	}
	list, err := p.Conversations(ctx, "p1", room.Room.Id)
	must(t, err)
	if len(list.Conversations) != 1 {
		t.Fatal("Матрона скрыла ранее полученную историю")
	}
	neighbour, err := p.CreateConversation(ctx, "p1", room.Room.Id, "p2")
	must(t, err)
	_, err = p.Send(ctx, "p1", "", neighbour.Id, "Соседи могут шептаться", "neighbour")
	must(t, err)
	storyteller, err := p.CreateConversation(ctx, "p1", room.Room.Id, "owner")
	must(t, err)
	_, err = p.Send(ctx, "p1", "", storyteller.Id, "Вопрос Рассказчику", "storyteller")
	must(t, err)
	// После перестановки ограничение следует новым местам, а не членству беседы.
	record.State.Players[1].Seat, record.State.Players[2].Seat = 2, 1
	must(t, db.Save(&record).Error)
	// Повтор уже сохранённой отправки не создаёт новый шёпот после перестановки.
	_, err = p.Send(ctx, "p1", "", neighbour.Id, "Соседи могут шептаться", "neighbour")
	must(t, err)
	_, err = p.Send(ctx, "p1", "", old.Id, "Теперь мы соседи", "reseated")
	must(t, err)
	if _, err := p.Send(ctx, "p1", "", neighbour.Id, "Теперь не соседи", "moved"); !errors.Is(err, access.ErrConflict) {
		t.Fatal("ограничение не обновлено после смены мест", err)
	}
	// Отравленная или мёртвая Матрона не ограничивает новые разговоры.
	record.State.Players[5].Poisoned = true
	must(t, db.Save(&record).Error)
	_, err = p.Send(ctx, "p1", "", neighbour.Id, "Отравление сняло ограничение", "poisoned")
	must(t, err)
	record.State.Players[5].Poisoned = false
	record.State.Players[5].Alive = false
	must(t, db.Save(&record).Error)
	_, err = p.Send(ctx, "p1", "", neighbour.Id, "Смерть сняла ограничение", "dead")
	must(t, err)
	if _, err := p.Send(ctx, "eve", "", neighbour.Id, "Чужое сообщение", "intruder"); !errors.Is(err, access.ErrDenied) {
		t.Fatal("Матрона обошла обычные права беседы", err)
	}
}
