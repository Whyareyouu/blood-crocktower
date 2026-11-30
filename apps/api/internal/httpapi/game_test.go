package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"github.com/coder/websocket"
	"golang.org/x/time/rate"
)

func gameMatchScenario(t *testing.T, h http.Handler, wsBase string) {
	gameMatchScenarioScript(t, h, wsBase, contracts.ScriptTroubleBrewing)
}

func gameMatchScenarioScript(t *testing.T, h http.Handler, wsBase string, script contracts.Script) {
	gameMatchScenarioScriptWithActors(t, h, wsBase, script, nil)
}

type gameMatchActors struct {
	storyteller *browser
	players     []*browser
	users       []string
}

func newGameMatchActors(t *testing.T, h http.Handler) *gameMatchActors {
	t.Helper()
	stamp := time.Now().UnixNano()
	st := newBrowser()
	st.signIn(t, h, fmt.Sprintf("st_%d", stamp), true)
	players := make([]*browser, 7)
	users := make([]string, 7)
	for i := range players {
		players[i] = newBrowser()
		session := players[i].signIn(t, h, fmt.Sprintf("p%d_%d", i, stamp), true)
		users[i] = session.User.Id
	}
	return &gameMatchActors{storyteller: st, players: players, users: users}
}

func gameMatchScenarioScriptWithActors(t *testing.T, h http.Handler, wsBase string, script contracts.Script, actors *gameMatchActors) {
	t.Helper()
	if actors == nil {
		actors = newGameMatchActors(t, h)
	}
	st, players, users := actors.storyteller, actors.players, actors.users
	body := expectLobby(t, st, h, "POST", "/api/v1/rooms", fmt.Sprintf(`{"name":"Полная партия","mode":"human_storyteller","script":%q,"capacity":7}`, script), 201, "RoomView")
	var room contracts.RoomView
	if err := json.Unmarshal(body, &room); err != nil {
		t.Fatal(err)
	}
	base := "/api/v1/rooms/" + room.Room.Id
	expectLobby(t, st, h, "POST", base+"/game/start", `{}`, 400, "APIError")
	for _, b := range players {
		expectLobby(t, b, h, "PUT", base+"/members/me", "", 200, "RoomView")
	}
	for i, id := range users {
		expectLobby(t, st, h, "PUT", base+"/members/"+id+"/seat", fmt.Sprintf(`{"seat":%d}`, i), 204, "")
	}
	for _, b := range players {
		expectLobby(t, b, h, "PUT", base+"/ready", `{"ready":true}`, 204, "")
	}
	verifyResult := prepareResultPrivacy(t, h, wsBase, base, actors, st)
	if response := expectLobby(t, st, h, "GET", base+"/game", "", 200, ""); strings.TrimSpace(string(response)) != "null" {
		t.Fatal("до старта появилась партия")
	}
	nextID := 0
	request := func(b *browser, path string, value any, status int) []byte {
		// В полном двухдневном цикле соблюдаем production-лимит 5 команд/с.
		if script != contracts.ScriptTroubleBrewing {
			time.Sleep(210 * time.Millisecond)
		}
		data, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		nextID++
		key := fmt.Sprintf("123e4567-e89b-42d3-a456-%012d", nextID)
		withKey := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { r.Header.Set("Idempotency-Key", key); h.ServeHTTP(w, r) })
		schema := "APIError"
		if status == 200 {
			schema = "GameView"
		}
		return expectLobby(t, b, withKey, "POST", path, string(data), status, schema)
	}
	roles := []string{"imp", "poisoner", "soldier", "slayer", "virgin", "mayor", "ravenkeeper"}
	start := access.StartGame{Bluffs: []string{"chef", "empath", "monk"}}
	if script == contracts.ScriptBadMoonRising {
		roles = []string{"po", "assassin", "courtier", "professor", "fool", "pacifist", "chambermaid"}
		start.Bluffs = []string{"sailor", "innkeeper", "gambler"}
	}
	if script == contracts.ScriptSectsAndViolets {
		roles = []string{"nodashii", "witch", "clockmaker", "dreamer", "seamstress", "artist", "sage"}
		start.Bluffs = []string{"mathematician", "flowergirl", "towncrier"}
	}
	if script == contracts.ScriptExperimental {
		roles = []string{"ojo", "poisoner", "soldier", "banshee", "virgin", "mayor", "ravenkeeper"}
	}
	for i, id := range users {
		start.Assignments = append(start.Assignments, game.Assignment{PlayerID: id, Role: roles[i]})
	}
	request(players[0], base+"/game/start", start, 403)
	data := request(st, base+"/game/start", start, 200)
	var view game.View
	if err := json.Unmarshal(data, &view); err != nil {
		t.Fatal(err)
	}
	if view.Grimoire == nil || view.Self != nil {
		t.Fatal("неверная роль Рассказчика")
	}
	// Новый ключ старта не меняет уже сохранённую жеребьёвку.
	data = request(st, base+"/game/start", start, 200)
	var repeated game.View
	_ = json.Unmarshal(data, &repeated)
	for i, p := range view.Players {
		if p != repeated.Players[i] {
			t.Fatal("повторный старт изменил места")
		}
	}
	finishHTTPDeal(t, h, base, players, users)
	connection, _, err := dial(t, wsBase, players[2], testOrigin, []string{"blood.v1"})
	if err != nil {
		t.Fatal(err)
	}
	defer connection.CloseNow()
	exchange(t, connection, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, room.Room.Id)))
	projection := readLive(t, connection, func(kind string, payload json.RawMessage) bool { return kind == "game.snapshot" })
	if strings.Contains(string(projection), `"grimoire"`) || strings.Contains(string(projection), `"poisoned"`) || strings.Contains(string(projection), `"nightQueue"`) {
		t.Fatal("закрытый Гримуар попал игроку в WebSocket")
	}
	apply := func(c game.Command) {
		data := request(st, base+"/game/commands", c, 200)
		if err := contracts.Validate("GameView", data); err != nil {
			t.Fatalf("проекция: %v %s", err, data)
		}
		view = game.View{}
		if err := json.Unmarshal(data, &view); err != nil {
			t.Fatal(err)
		}
	}
	waitForVotePhase := func(phase string) {
		t.Helper()
		readLiveWithin(t, connection, 10*time.Second, func(kind string, payload json.RawMessage) bool {
			return kind == "game.snapshot" && strings.Contains(string(payload), fmt.Sprintf(`"phase":%q`, phase))
		})
		data := expectLobby(t, st, h, "GET", base+"/game", "", 200, "GameView")
		view = game.View{}
		if err := json.Unmarshal(data, &view); err != nil || view.Phase != phase {
			t.Fatalf("неверная фаза голосования: %s, %v", view.Phase, err)
		}
	}
	apply(game.Command{Kind: "advance"})
	if view.Phase != "first_night" {
		t.Fatal("не наступила первая ночь")
	}
	readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		return kind == "game.snapshot" && strings.Contains(string(payload), `"phase":"first_night"`)
	})
	exchange(t, connection, command("ping", `{}`))
	chooser, _, err := dial(t, wsBase, players[1], testOrigin, []string{"blood.v1"})
	if err != nil {
		t.Fatal(err)
	}
	defer chooser.CloseNow()
	readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		if kind != "room.snapshot" {
			return false
		}
		var snapshot contracts.RoomSnapshotPayload
		if json.Unmarshal(payload, &snapshot) != nil {
			return false
		}
		for _, participant := range snapshot.View.Participants {
			if participant.User.Id == users[1] {
				return participant.Connected
			}
		}
		return false
	})
	exchange(t, connection, command("ping", `{}`))
	response := exchange(t, chooser, command("game.command", fmt.Sprintf(`{"roomId":%q,"command":{"kind":"night_choice","role":"monk","targets":[%q]}}`, room.Room.Id, users[0])))
	if !strings.Contains(string(response), `"type":"error"`) {
		t.Fatalf("Неверный ночной выбор был принят: %s", response)
	}
	// Чужой скрытый выбор не создаёт кадра или видимой ревизии.
	pingCtx, cancelPing := context.WithTimeout(context.Background(), 5*time.Second)
	if err := connection.Write(pingCtx, websocket.MessageText, []byte(command("ping", `{}`))); err != nil {
		cancelPing()
		t.Fatal(err)
	}
	_, nextFrame, err := connection.Read(pingCtx)
	cancelPing()
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(nextFrame), `"type":"pong"`) {
		t.Fatalf("чужой выбор изменил публичную проекцию: %s", nextFrame)
	}
	resolveNight := func() {
		for view.Grimoire.NightIndex < len(view.Grimoire.NightQueue) {
			step := view.Grimoire.NightQueue[view.Grimoire.NightIndex]
			c := game.Command{Kind: "night_resolve", PlayerID: step.PlayerID}
			switch step.Role {
			case "poisoner":
				c.Targets = []string{users[2]}
			case "courtier":
				c.Yes = view.Day == 1
				c.Role = "assassin"
			case "chambermaid":
				c.Targets = []string{users[0], users[2]}
			case "witch":
				c.Targets = []string{users[6]}
			case "dreamer":
				c.Targets = []string{users[0]}
				c.Bluffs = []string{"artist", "nodashii"}
			case "po", "nodashii":
				c.Targets = []string{users[3]}
			case "ojo":
				c.Role = "banshee"
			}
			apply(c)
		}
	}
	resolveNight()
	if script == contracts.ScriptBadMoonRising && (view.Grimoire.BMR == nil || len(view.Grimoire.BMR.Effects) == 0) {
		t.Fatal("ночное опьянение Придворного не сохранено")
	}
	if script == contracts.ScriptSectsAndViolets && (view.Grimoire.SNV == nil || len(view.Grimoire.SNV.Curses) == 0) {
		t.Fatal("ночное проклятие Ведьмы не сохранено")
	}
	apply(game.Command{Kind: "advance"})
	if view.Phase != "dawn" {
		t.Fatal("нет рассвета")
	}
	apply(game.Command{Kind: "advance"})
	nominee := users[0]
	if script != contracts.ScriptTroubleBrewing {
		nominee = users[1]
	}
	request(players[2], base+"/game/commands", game.Command{Kind: "nominate", TargetID: nominee}, 200)
	apply(game.Command{Kind: "resolve_nomination"})
	apply(game.Command{Kind: "advance"})
	if view.Phase != "vote_preparation" || view.VoteTimer == nil {
		t.Fatal("нет отсчёта до голосования")
	}
	waitForVotePhase("voting")
	for _, b := range players[:4] {
		request(b, base+"/game/commands", game.Command{Kind: "vote", TargetID: view.Ballot.NomineeID, Yes: true}, 200)
	}
	waitForVotePhase("execution")
	if view.BlockID != nominee || view.BlockVotes != 4 {
		t.Fatal("не подсчитаны голоса по кругу")
	}
	apply(game.Command{Kind: "advance"})
	if script != contracts.ScriptTroubleBrewing {
		if view.Winner != "" {
			t.Fatal("казнь Приспешника преждевременно завершила партию")
		}
		apply(game.Command{Kind: "advance"})
		resolveNight()
		for _, phase := range []string{"dawn", "day"} {
			apply(game.Command{Kind: "advance"})
			if view.Phase != phase {
				t.Fatalf("ожидалась фаза %s, получена %s", phase, view.Phase)
			}
			for _, player := range view.Players {
				if player.ID == users[3] && player.Alive != (phase == "dawn") {
					t.Fatalf("ночная смерть должна стать публичной при открытии дня, фаза %s", phase)
				}
			}
		}
		if script == contracts.ScriptExperimental {
			banshee := expectLobby(t, players[3], h, "GET", base+"/game", "", 200, "GameView")
			if !strings.Contains(string(banshee), `"bansheeActivated":true`) {
				t.Fatal("Активация Банши не показана после объявления смерти")
			}
		}
		request(players[2], base+"/game/commands", game.Command{Kind: "nominate", TargetID: users[0]}, 200)
		apply(game.Command{Kind: "resolve_nomination"})
		apply(game.Command{Kind: "advance"})
		waitForVotePhase("voting")
		for _, browser := range players[:4] {
			request(browser, base+"/game/commands", game.Command{Kind: "vote", TargetID: view.Ballot.NomineeID, Yes: true}, 200)
		}
		waitForVotePhase("execution")
		apply(game.Command{Kind: "advance"})
	}
	if view.Winner != "good" || view.Phase != "finished" {
		t.Fatal("казнь Беса не завершила партию")
	}
	data = expectLobby(t, players[2], h, "GET", base, "", 200, "RoomView")
	var finished contracts.RoomView
	_ = json.Unmarshal(data, &finished)
	if finished.Room.State != contracts.RoomStateFinished {
		t.Fatal("каталог не завершил комнату")
	}
	for _, p := range finished.Participants {
		if p.User.Id == users[0] && p.PublicAlive {
			t.Fatal("казнённый публично жив")
		}
	}
	final := readLive(t, connection, func(kind string, payload json.RawMessage) bool {
		return kind == "game.snapshot" && strings.Contains(string(payload), `"winner":"good"`)
	})
	if strings.Contains(string(final), `"grimoire"`) {
		t.Fatal("завершение раскрыло Гримуар")
	}
	if !strings.Contains(string(final), `"result"`) {
		t.Fatal("WebSocket не доставил итог партии")
	}
	verifyResult(view)
}

func TestGameFullMatchHTTPAndWebSocket(t *testing.T) {
	for _, script := range []contracts.Script{contracts.ScriptTroubleBrewing, contracts.ScriptBadMoonRising, contracts.ScriptSectsAndViolets, contracts.ScriptExperimental} {
		t.Run(string(script), func(t *testing.T) {
			h, _ := setup(t)
			defer h.(*Handler).Close()
			srv := httptest.NewServer(h)
			defer srv.Close()
			gameMatchScenarioScript(t, h, srv.URL, script)
		})
	}
}

func TestGameFullMatchThroughProxy(t *testing.T) {
	base := os.Getenv("SMOKE_WEB_URL")
	if base == "" {
		t.Skip("задайте SMOKE_WEB_URL для проверки запущенного стека")
	}
	upstream, err := url.Parse(base)
	if err != nil {
		t.Fatal(err)
	}
	client := &http.Client{Timeout: 5 * time.Second}
	// За production-прокси HTTP, WebSocket и браузер могут иметь общий IP.
	// Оставляем запас к лимиту API 2 запроса/с, не отключая защиту приложения.
	requests := rate.NewLimiter(rate.Every(time.Second), 20)
	forward := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := requests.Wait(r.Context()); err != nil {
			t.Fatal(err)
		}
		request := r.Clone(r.Context())
		request.RequestURI = ""
		request.URL.Scheme = upstream.Scheme
		request.URL.Host = upstream.Host
		request.Host = upstream.Host
		response, err := client.Do(request)
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		for key, values := range response.Header {
			for _, value := range values {
				w.Header().Add(key, value)
			}
		}
		w.WriteHeader(response.StatusCode)
		if _, err := io.Copy(w, response.Body); err != nil {
			t.Fatal(err)
		}
	})
	// Одни аккаунты играют три независимые партии. Это сохраняет production-
	// ограничения регистрации и одновременно проверяет повторное использование сессий.
	actors := newGameMatchActors(t, forward)
	for _, script := range []contracts.Script{contracts.ScriptTroubleBrewing, contracts.ScriptBadMoonRising, contracts.ScriptSectsAndViolets} {
		t.Run(string(script), func(t *testing.T) { gameMatchScenarioScriptWithActors(t, forward, base, script, actors) })
	}
}
