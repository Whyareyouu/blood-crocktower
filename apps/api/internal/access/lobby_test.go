package access_test

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/testutil"
	"gorm.io/gorm"
)

func lobbyFixture(t *testing.T) (*access.Policy, *gorm.DB, context.Context) {
	t.Helper()
	db := testutil.Database(t)
	for _, id := range []string{"owner", "alice", "bob", "eve", "p1", "p2", "p3", "p4", "p5", "p6"} {
		if err := db.Create(&auth.User{ID: id, Login: id, PasswordHash: "fixture"}).Error; err != nil {
			t.Fatal(err)
		}
	}
	return access.New(db), db, context.Background()
}
func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func TestOneActiveLobbyPerCreator(t *testing.T) {
	p, _, ctx := lobbyFixture(t)
	command := contracts.CreateRoom{Name: "Площадь", Mode: contracts.ModeProgramStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5}
	type outcome struct {
		room contracts.RoomView
		err  error
	}
	created := make(chan outcome, 2)
	for range 2 {
		go func() {
			room, err := p.CreateRoom(ctx, "owner", command)
			created <- outcome{room, err}
		}()
	}
	first, second := <-created, <-created
	if first.err != nil {
		first, second = second, first
	}
	must(t, first.err)
	if !errors.Is(second.err, access.ErrActiveLobby) {
		t.Fatalf("второе активное лобби: %v", second.err)
	}
	must(t, p.Leave(ctx, "owner", first.room.Room.Id, "owner"))
	_, err := p.CreateRoom(ctx, "owner", command)
	must(t, err)
}

func TestDevLobbyFillAllowsNormalGameStart(t *testing.T) {
	for _, mode := range []contracts.Mode{contracts.ModeHumanStoryteller, contracts.ModeProgramStoryteller} {
		t.Run(string(mode), func(t *testing.T) {
			regular, db, ctx := lobbyFixture(t)
			dev := access.NewWithDevMode(db, true)
			room, err := dev.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Тест", Mode: mode, Script: contracts.ScriptTroubleBrewing, Capacity: 10})
			must(t, err)
			id := room.Room.Id
			if err := regular.FillDevLobby(ctx, "owner", id); !errors.Is(err, access.ErrDenied) {
				t.Fatalf("заполнение доступно без dev: %v", err)
			}
			must(t, dev.Join(ctx, "alice", id))
			if err := dev.FillDevLobby(ctx, "alice", id); !errors.Is(err, access.ErrDenied) {
				t.Fatalf("заполнение доступно обычному участнику: %v", err)
			}
			must(t, dev.Seat(ctx, "alice", id, "alice", 0))
			must(t, dev.Ready(ctx, "alice", id, true))
			for range 2 {
				must(t, dev.FillDevLobby(ctx, "owner", id))
			}
			room, err = dev.View(ctx, "owner", id)
			must(t, err)
			if room.CanFillDevLobby == nil || !*room.CanFillDevLobby || room.Room.PlayerCount != 5 {
				t.Fatalf("неверное состояние лобби: %+v", room)
			}
			seats := make(map[int]bool)
			for _, player := range room.Participants {
				if room.StorytellerID != nil && player.User.Id == *room.StorytellerID {
					continue
				}
				if !player.Ready || player.Seat == nil || seats[*player.Seat] {
					t.Fatalf("игрок не готов или место занято: %+v", player)
				}
				seats[*player.Seat] = true
			}
			_, err = dev.StartGame(ctx, "owner", id, "dev-fill-start", access.StartGame{})
			must(t, err)
			if err := dev.FillDevLobby(ctx, "owner", id); !errors.Is(err, access.ErrConflict) {
				t.Fatalf("заполнение доступно после старта: %v", err)
			}
		})
	}
}

func TestLobbyConcurrencySeatingAndManagement(t *testing.T) {
	p, _, ctx := lobbyFixture(t)
	view, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "  Площадь  ", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptTroubleBrewing, Capacity: 5})
	must(t, err)
	id := view.Room.Id
	if view.Room.Name != "Площадь" || view.Room.PlayerCount != 0 || view.StorytellerID == nil || *view.StorytellerID != "owner" {
		t.Fatal("неверная подготовка ручной комнаты")
	}
	var wg sync.WaitGroup
	outcomes := make(chan error, 6)
	for i := 1; i <= 6; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); outcomes <- p.Join(ctx, fmt.Sprintf("p%d", i), id) }()
	}
	wg.Wait()
	close(outcomes)
	joined, full := 0, 0
	for err := range outcomes {
		if err == nil {
			joined++
		} else if errors.Is(err, access.ErrConflict) {
			full++
		} else {
			t.Fatal(err)
		}
	}
	if joined != 5 || full != 1 {
		t.Fatalf("переполнение при гонке: %d/%d", joined, full)
	}
	view, err = p.View(ctx, "owner", id)
	must(t, err)
	if view.Room.Joinable || view.Room.PlayerCount != 5 {
		t.Fatal("каталог не учитывает вместимость")
	}
	var players []string
	for _, m := range view.Participants {
		if m.User.Id != "owner" {
			players = append(players, m.User.Id)
		}
	}
	if err := p.Ready(ctx, players[0], id, true); !errors.Is(err, access.ErrConflict) {
		t.Fatal("готовность без места")
	}
	outcomes = make(chan error, 2)
	for _, user := range players[:2] {
		wg.Add(1)
		go func() { defer wg.Done(); outcomes <- p.Seat(ctx, user, id, user, 0) }()
	}
	wg.Wait()
	close(outcomes)
	occupied := 0
	for err := range outcomes {
		if err == nil {
			occupied++
		} else if !errors.Is(err, access.ErrConflict) {
			t.Fatal(err)
		}
	}
	if occupied != 1 {
		t.Fatal("одно место заняли одновременно")
	}
	view, err = p.View(ctx, "owner", id)
	must(t, err)
	var seated string
	for _, m := range view.Participants {
		if m.Seat != nil {
			seated = m.User.Id
		}
	}
	must(t, p.Ready(ctx, seated, id, true))
	if err := p.Seat(ctx, players[0], id, "owner", 1); !errors.Is(err, access.ErrDenied) {
		t.Fatal("игрок управляет чужим местом")
	}
	if err := p.Storyteller(ctx, players[0], id, players[0]); !errors.Is(err, access.ErrDenied) {
		t.Fatal("игрок назначил Рассказчика")
	}
	must(t, p.Storyteller(ctx, "owner", id, seated))
	view, err = p.View(ctx, "owner", id)
	must(t, err)
	for _, m := range view.Participants {
		if m.Ready || m.User.Id == seated && m.Seat != nil {
			t.Fatal("готовность и место Рассказчика не сброшены")
		}
	}
	if view.Room.PlayerCount != 5 {
		t.Fatal("смена Рассказчика изменила вместимость")
	}
	if err := p.Leave(ctx, players[1], id, players[0]); !errors.Is(err, access.ErrDenied) {
		t.Fatal("игрок исключил участника")
	}
	if _, err := p.View(ctx, "eve", id); !errors.Is(err, access.ErrDenied) {
		t.Fatal("посторонний получил комнату")
	}
	removed := players[0]
	if removed == seated {
		removed = players[1]
	}
	must(t, p.Leave(ctx, "owner", id, removed))
	if _, err := p.View(ctx, removed, id); !errors.Is(err, access.ErrDenied) {
		t.Fatal("исключённый сохранил доступ")
	}
	must(t, p.Join(ctx, removed, id))
	must(t, p.Leave(ctx, "owner", id, "owner"))
	list, err := p.Rooms(ctx)
	must(t, err)
	if len(list.Rooms) != 0 {
		t.Fatal("закрытая комната осталась в каталоге")
	}
	if _, err := p.View(ctx, seated, id); !errors.Is(err, access.ErrDenied) {
		t.Fatal("закрытая комната оставила членство")
	}
}

func TestChatsPrivacyHistoryDeduplicationAndRestart(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	view, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Беседы", Mode: contracts.ModeProgramStoryteller, Script: contracts.ScriptSectsAndViolets, Capacity: 5})
	must(t, err)
	id := view.Room.Id
	for _, user := range []string{"alice", "bob"} {
		must(t, p.Join(ctx, user, id))
	}
	c, err := p.CreateConversation(ctx, "alice", id, "bob")
	must(t, err)
	same, err := p.CreateConversation(ctx, "bob", id, "alice")
	must(t, err)
	if same.Id != c.Id {
		t.Fatal("дублирование личных бесед")
	}
	if _, err := p.Messages(ctx, "owner", "", c.Id, ""); !errors.Is(err, access.ErrDenied) {
		t.Fatal("создатель прочитал чужую переписку")
	}
	list, err := p.Conversations(ctx, "owner", id)
	must(t, err)
	if len(list.Conversations) != 0 {
		t.Fatal("создатель узнал о чужой беседе")
	}
	first, err := p.Send(ctx, "alice", "", c.Id, "тайна", "request")
	must(t, err)
	second, err := p.Send(ctx, "alice", "", c.Id, "тайна", "request")
	must(t, err)
	if first.Id != second.Id {
		t.Fatal("повтор создал второе сообщение")
	}
	if _, err := p.Send(ctx, "alice", "", c.Id, "другой текст", "request"); !errors.Is(err, access.ErrConflict) {
		t.Fatal("ключ переиспользован с другим телом")
	}
	if _, err := p.Send(ctx, "owner", "", c.Id, "подмена", ""); !errors.Is(err, access.ErrDenied) {
		t.Fatal("создатель отправил сообщение в чужую беседу")
	}
	for i := 0; i < 55; i++ {
		_, err := p.Send(ctx, "alice", id, "", fmt.Sprintf("Сообщение %d", i), fmt.Sprintf("public-%d", i))
		must(t, err)
	}
	latest, err := p.Messages(ctx, "bob", id, "", "")
	must(t, err)
	if len(latest.Messages) != 50 || latest.NextCursor == nil || latest.Messages[0].Text != "Сообщение 5" {
		t.Fatal("неверная первая страница")
	}
	older, err := p.Messages(ctx, "bob", id, "", *latest.NextCursor)
	must(t, err)
	if len(older.Messages) != 5 || older.NextCursor != nil || older.Messages[0].Text != "Сообщение 0" {
		t.Fatal("неверная страница истории")
	}
	if _, err := p.Messages(ctx, "alice", id, "", first.Id); !errors.Is(err, access.ErrInvalid) {
		t.Fatal("курсор из другого потока раскрывает историю")
	}
	if _, err := p.Send(ctx, "bob", id, "", " \n\t", ""); !errors.Is(err, access.ErrInvalid) {
		t.Fatal("пустое сообщение принято")
	}
	restarted := access.New(db)
	restored, err := restarted.Messages(ctx, "bob", "", c.Id, "")
	must(t, err)
	if len(restored.Messages) != 1 || restored.Messages[0].Text != "тайна" {
		t.Fatal("перезапуск потерял переписку")
	}
	must(t, p.Leave(ctx, "owner", id, "bob"))
	if _, err := p.Messages(ctx, "bob", "", c.Id, ""); !errors.Is(err, access.ErrDenied) {
		t.Fatal("исключение не отозвало историю")
	}
	if _, err := p.Send(ctx, "bob", "", c.Id, "после исключения", ""); !errors.Is(err, access.ErrDenied) {
		t.Fatal("исключение не отозвало отправку")
	}
	if err := p.Room(ctx, "owner", id, access.ReadGrimoire); !errors.Is(err, access.ErrDenied) {
		t.Fatal("создатель-игрок получил Гримуар")
	}
}

func TestTravellerApplicationDoesNotGrantMembership(t *testing.T) {
	p, db, ctx := lobbyFixture(t)
	view, err := p.CreateRoom(ctx, "owner", contracts.CreateRoom{Name: "Партия", Mode: contracts.ModeHumanStoryteller, Script: contracts.ScriptBadMoonRising, Capacity: 5})
	must(t, err)
	id := view.Room.Id
	if err := p.ApplyTraveller(ctx, "alice", id, false); !errors.Is(err, access.ErrConflict) {
		t.Fatal("поздний вход до старта")
	}
	// Игровое ядро появится на этапе 4; тест задаёт уже идущую партию через ORM.
	must(t, db.Model(&access.Room{}).Where(&access.Room{ID: id}).Update("state", contracts.RoomStateRunning).Error)
	if err := p.Join(ctx, "alice", id); !errors.Is(err, access.ErrConflict) {
		t.Fatal("обычный вход после старта")
	}
	must(t, p.ApplyTraveller(ctx, "alice", id, false))
	must(t, p.ApplyTraveller(ctx, "alice", id, false))
	requests, err := p.MyTravellerRequests(ctx, "alice")
	must(t, err)
	if len(requests.RoomIds) != 1 {
		t.Fatal("повторная заявка продублирована")
	}
	view, err = p.View(ctx, "owner", id)
	must(t, err)
	if len(view.TravellerRequests) != 1 || len(view.Participants) != 1 || view.Room.Joinable {
		t.Fatal("заявка изменила состав или доступность входа")
	}
	if _, err := p.View(ctx, "alice", id); !errors.Is(err, access.ErrDenied) {
		t.Fatal("заявка открыла комнату")
	}
	if _, err := p.Messages(ctx, "alice", id, "", ""); !errors.Is(err, access.ErrDenied) {
		t.Fatal("заявка открыла чат")
	}
	must(t, p.ApplyTraveller(ctx, "alice", id, true))
	requests, err = p.MyTravellerRequests(ctx, "alice")
	must(t, err)
	if len(requests.RoomIds) != 0 {
		t.Fatal("заявка не отменена")
	}
}
