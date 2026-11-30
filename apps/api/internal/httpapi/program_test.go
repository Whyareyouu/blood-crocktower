package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
)

// Random setup is checked before installing a reproducible role composition.
// The remainder exercises full formal matches through real HTTP and WebSocket,
// without Storyteller endpoints or privileged commands from the moderator.
func TestProgramFullMatchesHTTPWebSocket(t *testing.T) {
	for _, script := range []contracts.Script{contracts.ScriptTroubleBrewing, contracts.ScriptBadMoonRising, contracts.ScriptSectsAndViolets} {
		t.Run(string(script), func(t *testing.T) {
			h, db := setup(t)
			defer h.(*Handler).Close()
			server := h.(*Handler).server
			server.stopTimers()
			<-server.timersDone
			srv := httptest.NewServer(h)
			defer srv.Close()
			actors := newGameMatchActors(t, h)
			players, users := actors.players, actors.users
			owner := players[0]
			body := expectLobby(t, owner, h, "POST", "/api/v1/rooms", fmt.Sprintf(`{"name":"Программная партия","mode":"program_storyteller","script":%q,"capacity":7}`, script), 201, "RoomView")
			var room contracts.RoomView
			_ = json.Unmarshal(body, &room)
			base := "/api/v1/rooms/" + room.Room.Id
			for i, b := range players {
				if i > 0 {
					expectLobby(t, b, h, "PUT", base+"/members/me", "", 200, "RoomView")
				}
				expectLobby(t, owner, h, "PUT", base+"/members/"+users[i]+"/seat", fmt.Sprintf(`{"seat":%d}`, i), 204, "")
			}
			for _, b := range players {
				expectLobby(t, b, h, "PUT", base+"/ready", `{"ready":true}`, 204, "")
			}
			verifyResult := prepareResultPrivacy(t, h, srv.URL, base, actors, owner)
			sequence := 0
			request := func(b *browser, path string, c any, status int) game.View {
				t.Helper()
				sequence++
				payload, _ := json.Marshal(c)
				key := fmt.Sprintf("123e4567-e89b-42d3-a456-%012d", sequence)
				wrapped := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { r.Header.Set("Idempotency-Key", key); h.ServeHTTP(w, r) })
				schema := "GameView"
				if status != 200 {
					schema = "APIError"
				}
				data := expectLobby(t, b, wrapped, "POST", path, string(payload), status, schema)
				var result game.View
				if status == 200 {
					_ = json.Unmarshal(data, &result)
				}
				if cmd, ok := c.(game.Command); ok && cmd.Kind == "resume" && status == http.StatusConflict {
					var conflict contracts.APIError
					if err := json.Unmarshal(data, &conflict); err != nil ||
						conflict.Code != contracts.ErrorCodeConflict ||
						!strings.HasPrefix(conflict.Message, "Сейчас паузу снять нельзя.") {
						t.Fatalf("Некорректный ответ на resume: %s", data)
					}
				}
				return result
			}
			initial := request(owner, base+"/game/start", access.StartGame{}, 200)
			if initial.Deal == nil || initial.Self != nil || initial.Grimoire != nil || initial.Arbitration == nil || !initial.Arbitration.Timed || initial.Arbitration.Timer != nil || initial.Phase != "role_deal" {
				t.Fatal("Не работает автоматический старт")
			}
			finishHTTPDeal(t, h, base, players, users)
			request(players[1], base+"/game/commands", game.Command{Kind: "night_resolve"}, 403)
			request(owner, base+"/game/commands", game.Command{Kind: "configure"}, 403)
			var record access.GameRecord
			if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&record).Error; err != nil {
				t.Fatal(err)
			}
			roles := []string{"imp", "poisoner", "fortuneteller", "slayer", "virgin", "mayor", "ravenkeeper"}
			bluffs := []string{"chef", "empath", "monk"}
			if script == contracts.ScriptBadMoonRising {
				roles = []string{"po", "assassin", "courtier", "professor", "fool", "pacifist", "chambermaid"}
				bluffs = []string{"sailor", "innkeeper", "gambler"}
			}
			if script == contracts.ScriptSectsAndViolets {
				roles = []string{"nodashii", "witch", "clockmaker", "dreamer", "seamstress", "artist", "sage"}
				bluffs = []string{"mathematician", "flowergirl", "towncrier"}
			}
			assignments := []game.Assignment{}
			for i, role := range roles {
				assignments = append(assignments, game.Assignment{PlayerID: users[i], Role: role})
			}
			redHerring := ""
			if script == contracts.ScriptTroubleBrewing {
				redHerring = users[4]
			}
			state, err := game.NewForScript(string(script), record.State.Players, assignments, bluffs, redHerring)
			if err != nil {
				t.Fatal(err)
			}
			if err = game.Apply(state, "st", true, game.Command{Kind: "advance"}); err != nil {
				t.Fatal(err)
			}
			state.Program = record.State.Program
			state.Program.Decisions = map[string]game.Command{}
			state.Program.Timing = nil
			state.CandidateVoting = true
			state.StartProgramTiming(time.Now())
			record.State = state
			if err = db.Save(&record).Error; err != nil {
				t.Fatal(err)
			}
			turn := state.Program.Timing.Window.PlayerID
			watcher := owner
			playerAt := func(id string) int {
				t.Helper()
				for i, player := range users {
					if player == id {
						return i
					}
				}
				t.Fatal("Неизвестный игрок в окне")
				return -1
			}
			connection, _, err := dial(t, srv.URL, watcher, testOrigin, []string{"blood.v1"})
			if err != nil {
				t.Fatal(err)
			}
			defer connection.CloseNow()
			response := exchange(t, connection, command("room.subscribe", fmt.Sprintf(`{"roomId":%q}`, room.Room.Id)))
			if !strings.Contains(string(response), `"type":"ack"`) {
				t.Fatal(string(response))
			}
			readWatchView := func() game.View {
				t.Helper()
				payload := readLive(t, connection, func(kind string, _ json.RawMessage) bool { return kind == "game.snapshot" })
				var snapshot struct {
					View game.View `json:"view"`
				}
				if err := json.Unmarshal(payload, &snapshot); err != nil {
					t.Fatal(err)
				}
				return snapshot.View
			}
			previous := readWatchView()
			exchange(t, connection, command("ping", `{}`))
			order := game.Command{Kind: "night_choice", Ability: "monk", Targets: []string{users[0]}}
			request(watcher, base+"/game/commands", order, 409)
			request(players[playerAt(turn)], base+"/game/commands", order, 403)
			request(owner, base+"/game/commands", game.Command{Kind: "advance"}, 409)
			choice := func(step game.NightStep) game.Command {
				c := game.Command{Kind: "night_choice", Ability: step.Role}
				switch step.Role {
				case "poisoner":
					c.Targets = []string{users[3]}
				case "fortuneteller", "chambermaid":
					c.Targets = []string{users[0], users[3]}
				case "courtier":
					c.Role = "assassin"
				case "witch":
					c.Targets = []string{users[5]}
				case "dreamer":
					c.Targets = []string{users[6]}
				case "seamstress":
					// Пропуск необязательной способности.
				default:
					t.Fatal("Неожиданная способность", step)
				}
				return c
			}
			first := state.NightQueue[state.NightIndex]
			private := request(players[playerAt(turn)], base+"/game/commands", choice(first), 200)
			if private.Self.NightAction != nil || private.Arbitration.Timer != nil {
				t.Fatal("Исполненный ход остался доступным")
			}
			next := readWatchView()
			if next.NightTurnSeat == 0 || next.NightTurnSeat == previous.NightTurnSeat || next.NightTurnSeat != private.NightTurnSeat {
				t.Fatal("Наблюдатель не получил номер следующего игрока", previous.NightTurnSeat, next.NightTurnSeat)
			}
			if next.Arbitration.Timer != nil || next.Self.NightAction != nil || len(next.Self.Information) != len(previous.Self.Information) {
				t.Fatal("Наблюдатель получил таймер, форму или результат чужого хода")
			}
			policy := access.New(db)
			read := func() *game.View {
				t.Helper()
				view, err := policy.GameView(context.Background(), users[0], room.Room.Id)
				if err != nil {
					t.Fatal(err)
				}
				return view
			}
			due := func() {
				t.Helper()
				var latest access.GameRecord
				if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&latest).Error; err != nil {
					t.Fatal(err)
				}
				window := latest.State.CandidateWindow
				if window == nil {
					window = latest.State.Program.Timing.Window
				}
				window.ExpiresAt = time.Now().Add(-time.Second)
				if err := db.Save(&latest).Error; err != nil {
					t.Fatal(err)
				}
			}
			tick := func() {
				t.Helper()
				due()
				if changed, err := policy.AdvanceProgramTimers(context.Background()); err != nil || !changed {
					t.Fatal("Таймер не продвинул окно", err)
				}
			}
			for i := 0; read().Phase == "first_night"; i++ {
				if i >= len(roles) {
					t.Fatal("Ночь не завершилась")
				}
				var latest access.GameRecord
				if err := db.Where(&access.GameRecord{RoomID: room.Room.Id}).Take(&latest).Error; err != nil {
					t.Fatal(err)
				}
				next := latest.State.NightQueue[latest.State.NightIndex]
				nextID := latest.State.Program.Timing.Window.PlayerID
				if read().Self.NightAction != nil || read().Arbitration.Timer != nil || next.PlayerID != nextID {
					t.Fatal("Чужой ход раскрыт или нарушен ночной порядок")
				}
				command := choice(next)
				recipient := request(players[playerAt(nextID)], base+"/game/commands", command, 200)
				if next.Role == "fortuneteller" || next.Role == "dreamer" {
					information := recipient.Self.Information
					if len(information) == 0 {
						t.Fatal("После выбора цели игрок не получил сведения", next.Role)
					}
					learned := information[len(information)-1]
					if learned.Role != next.Role || !slices.Equal(learned.Targets, command.Targets) ||
						(next.Role == "fortuneteller" && (learned.Yes == nil || !*learned.Yes)) ||
						(next.Role == "dreamer" && len(learned.Bluffs) != 2) {
						t.Fatalf("Неполный результат способности: %+v", learned)
					}
					if next.Role == "fortuneteller" && !slices.Equal(recipient.Players, previous.Players) {
						t.Fatal("Запрос Гадалки изменил публичное состояние игроков в первую ночь")
					}
					for _, item := range read().Self.Information {
						if item.Role == next.Role {
							t.Fatal("Чужие сведения выданы игроку-модератору", next.Role)
						}
					}
				}
			}
			view := *read()
			if view.Phase != "day" || view.Arbitration.Paused {
				t.Fatalf("Не завершена ночь: %+v", view.Arbitration)
			}
			view = request(owner, base+"/game/commands", game.Command{Kind: "pause"}, 200)
			if allowed := view.Arbitration.ResumeAllowed; allowed == nil || !*allowed {
				t.Fatal("Снятие технической паузы недоступно модератору")
			}
			view = request(owner, base+"/game/commands", game.Command{Kind: "resume"}, 200)
			if view.Arbitration.Paused || view.Arbitration.ResumeAllowed != nil {
				t.Fatal("Техническая пауза не снята")
			}
			if script == contracts.ScriptSectsAndViolets {
				clockmaker, err := policy.GameView(context.Background(), users[2], room.Room.Id)
				if err != nil {
					t.Fatal(err)
				}
				learnedDistance := false
				for _, item := range clockmaker.Self.Information {
					if item.Role == "clockmaker" && item.Number != nil {
						learnedDistance = true
					}
				}
				if !learnedDistance {
					t.Fatal("Часовщик не получил автоматические сведения первой ночи")
				}
				artist := players[5]
				request(artist, base+"/game/commands", game.Command{Kind: "ability", Role: "artist", Text: "Что он подразумевал?"}, 200)
				restored, err := access.New(db).GameView(context.Background(), users[0], room.Room.Id)
				if err != nil || !restored.Arbitration.Paused || restored.Arbitration.ResumeAllowed == nil || *restored.Arbitration.ResumeAllowed {
					t.Fatal("Пауза не восстановлена", err)
				}
				request(owner, base+"/game/commands", game.Command{Kind: "resume"}, http.StatusConflict)
				answered := request(artist, base+"/game/commands", game.Command{
					Kind: "ability", Role: "artist", QuestionID: "player_role", TargetID: users[0], QuestionRole: roles[0],
				}, 200)
				if answered.Self == nil || len(answered.Self.ArtistQuestions) == 0 || len(answered.Self.Information) == 0 {
					t.Fatal("HTTP-ответ не содержит выбор вопросов и личные сведения Художника")
				}
				info := answered.Self.Information[len(answered.Self.Information)-1]
				if info.Role != "artist" || info.Yes == nil || !strings.Contains(info.Text, "Выбранная роль") {
					t.Fatalf("Не получен ответ на выбранный вопрос: %+v", info)
				}
				view = request(owner, base+"/game/commands", game.Command{Kind: "retry_step"}, 200)
				if view.Phase != "day" || view.Arbitration.Paused {
					t.Fatal("Не разрешена уточнённая формулировка")
				}
				if len(view.Self.ArtistQuestions) != 0 || (view.Self.Choice != nil && view.Self.Choice.QuestionID != "") ||
					slices.ContainsFunc(view.Self.Information, func(info game.Information) bool { return info.Role == "artist" }) {
					t.Fatal("Чужой выбор или ответ Художника раскрыт через HTTP")
				}
			}
			view = request(players[2], base+"/game/commands", game.Command{Kind: "nominate", TargetID: users[0]}, 200)
			if view.Phase != "day" || view.Pending != nil || len(view.Nominees) != 1 {
				t.Fatal("Номинация требует отдельного подтверждения")
			}
			for _, b := range players[:4] {
				view = request(b, base+"/game/commands", game.Command{Kind: "end_day_vote", Yes: true}, 200)
			}
			if view.Phase != "vote_preparation" || view.VoteTimer == nil || view.Ballot != nil {
				t.Fatal("Голосование большинства не запустило отсчёт")
			}
			tick()
			for _, b := range players {
				request(b, base+"/game/commands", game.Command{Kind: "vote", Yes: true, TargetID: users[0]}, 200)
			}
			due()
			server.startGameTimers()
			final := readLive(t, connection, func(kind string, payload json.RawMessage) bool {
				return kind == "game.snapshot" && strings.Contains(string(payload), `"winner":"good"`)
			})
			for _, secret := range []string{"nightQueue", "seed", "decisions", "poisoned", "grimoire"} {
				if strings.Contains(string(final), `"`+secret+`"`) {
					t.Fatal("Утечка через WebSocket", secret)
				}
			}
			if !strings.Contains(string(final), `"result"`) {
				t.Fatal("WebSocket не доставил программный итог")
			}
			view = *read()
			if view.Winner != "good" || view.Grimoire != nil {
				t.Fatal("Программа не завершила партию")
			}
			verifyResult(view)
		})
	}
}
