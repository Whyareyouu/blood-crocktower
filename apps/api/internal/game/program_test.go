package game

import (
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"strings"
	"testing"
)

func attachProgram(s *State) {
	s.Program = &ProgramState{ModeratorID: s.Players[0].ID, Ready: map[string]bool{}, Orders: map[string][]Command{}, Decisions: map[string]Command{}, Gossip: map[string]bool{}, Notes: map[string]string{}, Clarifications: map[string]string{}, Proposals: []Proposal{}}
	for i := range s.Program.Seed {
		s.Program.Seed[i] = byte(i + 1)
	}
}
func programOK(t *testing.T, s *State, id string, c Command) {
	t.Helper()
	if err := ApplyProgram(s, id, c); err != nil {
		t.Fatalf("%+v: %v", c, err)
	}
}
func readyProgram(t *testing.T, s *State) {
	t.Helper()
	for _, p := range s.Players {
		if !p.Exiled {
			programOK(t, s, p.ID, Command{Kind: "night_ready", Yes: true})
		}
	}
}
func programCopy(s *State) *State {
	data, _ := json.Marshal(s)
	var copy State
	_ = json.Unmarshal(data, &copy)
	return &copy
}

func TestProgramSetupAllScriptsAndCounts(t *testing.T) {
	for _, script := range []string{"trouble_brewing", "bad_moon_rising", "sects_and_violets"} {
		for n := 5; n <= 20; n++ {
			t.Run(fmt.Sprintf("%s/%d", script, n), func(t *testing.T) {
				players := []Player{}
				for i := 0; i < n; i++ {
					players = append(players, Player{ID: fmt.Sprint(i), Name: fmt.Sprint(i), Seat: i})
				}
				s, err := NewProgram(script, players, "0")
				if err != nil {
					t.Fatal(err)
				}
				if s.Phase != "first_night" || s.player("0").Role == "" || RoleType(s.player("0").Role) == "traveller" {
					t.Fatal("Не началась ночь или создатель без роли")
				}
				roles := map[string]bool{}
				ordinary := 0
				for _, p := range s.Players {
					if p.Role == "mutant" || p.Role == "cerenovus" {
						t.Fatal("Роль для ведущего-человека попала в автоматическую партию", p.Role)
					}
					if roles[p.Role] {
						t.Fatal("Повтор роли")
					}
					roles[p.Role] = true
					if RoleType(p.Role) != "traveller" {
						ordinary++
					}
				}
				for _, role := range s.Bluffs {
					if role == "mutant" {
						t.Fatal("Мутант предложен Демону для блефа в автоматической партии")
					}
				}
				if ordinary != min(n, 15) {
					t.Fatal("Неверное число обычных игроков")
				}
				copy := programCopy(s)
				first, _ := json.Marshal(s)
				second, _ := json.Marshal(copy)
				if string(first) != string(second) {
					t.Fatal("Состояние не пережило сериализацию")
				}
				v := Project(s, "0", true)
				if v.Grimoire != nil || v.Self == nil || !v.Arbitration.Moderator {
					t.Fatal("Неверные права создателя")
				}
			})
		}
	}
}

func TestProgramFullTBMatchAndSavedDecisions(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "empath", "soldier", "slayer", "mayor")
	s.Script = "trouble_brewing"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	attachProgram(s)
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"5"}})
	if err := ApplyProgram(s, "2", Command{Kind: "night_choice", Ability: "monk", Targets: []string{"0"}}); !errors.Is(err, ErrDenied) {
		t.Fatal("Старая партия приняла чужую способность", err)
	}
	before := programCopy(s)
	if err := ApplyProgram(s, "0", Command{Kind: "advance"}); !errors.Is(err, ErrInvalid) || !reflect.DeepEqual(s, before) {
		t.Fatal("Ночь обработана до подтверждения всех")
	}
	readyProgram(t, s)
	copy := programCopy(s)
	programOK(t, s, "0", Command{Kind: "advance"})
	programOK(t, copy, "0", Command{Kind: "advance"})
	if !reflect.DeepEqual(s, copy) || s.Phase != "day" || s.Program.Paused || !s.bmrImpaired(s.player("5")) {
		t.Fatalf("Ночь не воспроизводится: %s %+v", s.Phase, s.Program)
	}
	if len(s.Information["2"]) == 0 || len(s.Information["3"]) == 0 {
		t.Fatal("Не выдана информация")
	}
	programOK(t, s, "0", Command{Kind: "advance"})
	programOK(t, s, "4", Command{Kind: "nominate", TargetID: "0"})
	programOK(t, s, "0", Command{Kind: "advance"})
	for _, p := range s.Players {
		programOK(t, s, p.ID, Command{Kind: "vote", Yes: true})
	}
	for range s.Players {
		programOK(t, s, "0", Command{Kind: "advance"})
	}
	programOK(t, s, "0", Command{Kind: "advance"})
	if s.Winner != "good" {
		t.Fatalf("Партия не завершена: %s", s.Phase)
	}
}

func TestProgramArbitrationDoesNotProvideTruthOracle(t *testing.T) {
	s := snvFixture("artist", "savant", "mutant", "witch", "vortox")
	s.Phase = "day"
	attachProgram(s)
	programOK(t, s, "0", Command{Kind: "pause"})
	technical := Project(s, "0", false).Arbitration.ResumeAllowed
	if technical == nil || !*technical || Project(s, "1", false).Arbitration.ResumeAllowed != nil {
		t.Fatal("Доступность снятия технической паузы должна быть видна только модератору")
	}
	programOK(t, s, "0", Command{Kind: "resume"})
	if Project(s, "0", false).Arbitration.ResumeAllowed != nil {
		t.Fatal("Действие опубликовано после снятия паузы")
	}
	query := Command{Kind: "rule_query", Statements: []Statement{{Kind: "role", PlayerID: "4", Value: "vortox"}}}
	programOK(t, s, "0", query)
	note := s.Program.Notes["0"]
	s.player("4").Role = "fanggu"
	programOK(t, s, "0", query)
	if note != s.Program.Notes["0"] || !strings.Contains(note, "Условный пример") {
		t.Fatal("Арбитраж раскрыл истинность")
	}
	programOK(t, s, "0", Command{Kind: "ability", Role: "artist", Text: "Что имел в виду сосед?"})
	if !s.Program.Paused || len(s.Information["0"]) != 0 || s.Choices["0"].Text == "" {
		t.Fatal("Выдуман ответ на свободный текст")
	}
	unresolved := Project(s, "0", false).Arbitration.ResumeAllowed
	if unresolved == nil || *unresolved || Project(s, "1", false).Arbitration.ResumeAllowed != nil {
		t.Fatal("Команда resume предложена для паузы незавершённого шага")
	}
	if ApplyProgram(s, "0", Command{Kind: "resume"}) == nil {
		t.Fatal("Неуточнённый вопрос снял паузу")
	}
	programOK(t, s, "0", Command{Kind: "ability", Role: "artist", Statements: query.Statements})
	if len(s.Program.Requests["0"]) != 2 || s.Program.Requests["0"][0].Text != "Что имел в виду сосед?" {
		t.Fatal("Исходный вопрос утрачен после уточнения")
	}
	if len(s.Information["0"]) != 1 || *s.Information["0"][0].Yes {
		t.Fatal("Неверный адресный ответ Художника")
	}
	clarified := Project(s, "0", false).Arbitration.ResumeAllowed
	if clarified == nil || *clarified {
		t.Fatal("Доступность resume раскрыла отправку скрытого уточнения")
	}
	programOK(t, s, "0", Command{Kind: "retry_step"})
	if s.Program.Paused {
		t.Fatal("Уточнение не разрешило паузу")
	}
	if ApplyProgram(s, "0", Command{Kind: "retry_step"}) == nil {
		t.Fatal("Повтор изменяет уже завершённый шаг")
	}
	if err := ApplyProgram(s, "1", Command{Kind: "ability", Role: "artist", Statements: query.Statements}); !errors.Is(err, ErrInvalid) {
		t.Fatal("Чужой персонаж выбрал способность Художника", err)
	}
	if len(s.Information["1"]) != 0 {
		t.Fatal("Блеф получил ответ Художника")
	}
	for _, kind := range []string{"configure", "night_resolve", "resolve_ability", "madness", "arbitrary_deaths"} {
		if !errors.Is(ApplyProgram(s, "0", Command{Kind: kind}), ErrDenied) {
			t.Fatal("Модератор вызвал секретный обработчик", kind)
		}
	}
	if Apply(s, "0", true, Command{Kind: "advance"}) != ErrDenied {
		t.Fatal("Обход программной политики через ручную")
	}
}

func TestProgramChoicePauseRefinementAndCorrectionLog(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	attachProgram(s)
	readyProgram(t, s)
	programOK(t, s, "0", Command{Kind: "advance"})
	if !s.Program.Paused {
		t.Fatal("Обязательный выбор сделан за игрока")
	}
	before := programCopy(s)
	programOK(t, s, "0", Command{Kind: "propose", Ability: "rule_amendment", Text: "Уточнить правило после согласования", Reason: "Разбор правила"})
	if s.Phase != before.Phase || s.NightIndex != before.NightIndex || !s.Program.Paused {
		t.Fatal("Предложение изменило механику")
	}
	proposalID := s.Program.Proposals[0].ID
	for _, id := range []string{"1", "2"} {
		programOK(t, s, id, Command{Kind: "proposal_vote", ProposalID: proposalID, Yes: true})
	}
	programOK(t, s, "1", Command{Kind: "night_ready", Yes: false})
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"4"}})
	programOK(t, s, "1", Command{Kind: "night_ready", Yes: true})
	programOK(t, s, "0", Command{Kind: "retry_step"})
	if s.Phase != "day" || s.Program.Paused {
		t.Fatal("Выбор не восстановил обработку")
	}
	found := false
	for _, e := range s.History {
		if e.Kind == "correction" {
			found = true
		}
	}
	if !found {
		t.Fatal("Исправление не сохранено отдельным событием")
	}
	programOK(t, s, "3", Command{Kind: "slayer", TargetID: "0"})
	programOK(t, s, "3", Command{Kind: "cancel_pending"})
	if s.Pending != nil || s.player("3").SlayerUsed {
		t.Fatal("Отмена исполнила способность")
	}
}

func TestProgramFormalInformationVortoxAndPrivacy(t *testing.T) {
	s := snvFixture("clockmaker", "dreamer", "savant", "witch", "vortox")
	attachProgram(s)
	s.NightQueue = []NightStep{{"0", "clockmaker"}, {"1", "dreamer"}, {"3", "witch"}, {"4", "vortox"}}
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "dreamer", Targets: []string{"2"}})
	programOK(t, s, "3", Command{Kind: "night_choice", Ability: "witch", Targets: []string{"0"}})
	programOK(t, s, "4", Command{Kind: "night_choice", Ability: "vortox", Targets: []string{"0"}})
	readyProgram(t, s)
	programOK(t, s, "0", Command{Kind: "advance"})
	if s.Program.Paused || s.Phase != "day" {
		t.Fatalf("Не разрешена ночь SNV: %+v", s.Program)
	}
	if info := s.Information["1"][0]; info.Bluffs[0] == "savant" || info.Bluffs[1] == "savant" {
		t.Fatal("Сновидец получил истину при Вортоксе")
	}
	programOK(t, s, "2", Command{Kind: "ability", Role: "savant"})
	if len(s.Information["2"]) != 1 {
		t.Fatal("Учёный без информации")
	}
	v := Project(s, "0", true)
	data, _ := json.Marshal(v)
	for _, secret := range []string{"seed", "decisions", "nightQueue", "poisoned", "moderatorId", "clarifications", "grimoire"} {
		if strings.Contains(string(data), `"`+secret+`"`) {
			t.Fatal("Утечка", secret)
		}
	}
	if len(v.Arbitration.Orders) != 0 {
		t.Fatal("Чужие заявки в проекции")
	}
}

func TestProgramBMRChoicesUseExistingEffects(t *testing.T) {
	s := bmrFixture("sailor", "innkeeper", "chambermaid", "assassin", "godfather", "gossip", "fool")
	attachProgram(s)
	s.NightQueue = []NightStep{{"0", "sailor"}, {"1", "innkeeper"}, {"3", "assassin"}, {"7", "po"}, {"2", "chambermaid"}}
	orders := map[string]Command{"0": {Ability: "sailor", Targets: []string{"6"}}, "1": {Ability: "innkeeper", Targets: []string{"0", "6"}}, "2": {Ability: "chambermaid", Targets: []string{"0", "1"}}, "3": {Ability: "assassin"}, "7": {Ability: "po"}}
	for id, c := range orders {
		c.Kind = "night_choice"
		programOK(t, s, id, c)
	}
	readyProgram(t, s)
	copy := programCopy(s)
	programOK(t, s, "0", Command{Kind: "advance"})
	programOK(t, copy, "0", Command{Kind: "advance"})
	if s.Program.Paused || s.Phase != "day" || !reflect.DeepEqual(s, copy) || len(s.Information["2"]) == 0 || !s.BMR.PoCharged["7"] {
		t.Fatal("Не воспроизведены эффекты BMR")
	}
}

func TestProgramNightDeathReactionAndReplay(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "monk", "ravenkeeper", "soldier", "empath", "mayor")
	s.Script = "trouble_brewing"
	attachProgram(s)
	s.Phase = "night"
	s.Day = 2
	s.buildNight(false)
	for id, c := range map[string]Command{"0": {Ability: "imp", Targets: []string{"3"}}, "1": {Ability: "poisoner", Targets: []string{"2"}}, "2": {Ability: "monk", Targets: []string{"4"}}, "3": {Ability: "ravenkeeper", Targets: []string{"0"}}} {
		c.Kind = "night_choice"
		programOK(t, s, id, c)
	}
	readyProgram(t, s)
	copy := programCopy(s)
	programOK(t, s, "0", Command{Kind: "advance"})
	programOK(t, copy, "0", Command{Kind: "advance"})
	if s.Program.Paused || s.Phase != "day" || s.player("3").PublicAlive || !reflect.DeepEqual(s, copy) {
		t.Fatal("Ночная цепочка не воспроизводится")
	}
	info := s.Information["3"]
	if len(info) != 1 || info[0].LearnedRole != "imp" {
		t.Fatal("Не разрешён Смотритель воронов")
	}
	programOK(t, s, "0", Command{Kind: "advance"})
	if len(s.Information["3"]) != 1 {
		t.Fatal("Информация выдана повторно")
	}
}

func TestProgramSweetheartBarberAndPitHag(t *testing.T) {
	t.Run("sweetheart", func(t *testing.T) {
		s := snvFixture("fanggu", "witch", "sweetheart", "artist", "sage")
		attachProgram(s)
		s.NightQueue = []NightStep{{"0", "fanggu"}}
		// Choose a non-Outsider demon so this is a death, not the Fang Gu jump.
		s.player("0").Role = "nodashii"
		s.player("0").ShownRole = "nodashii"
		s.NightQueue[0].Role = "nodashii"
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "nodashii", Targets: []string{"2"}})
		readyProgram(t, s)
		programOK(t, s, "0", Command{Kind: "advance"})
		if s.Program.Paused || s.SNV.Reactions["2"] != "" || s.SNV.Sweetheart["2"] == "" {
			t.Fatal("Не разрешено опьянение Милой")
		}
	})
	t.Run("barber", func(t *testing.T) {
		s := snvFixture("vortox", "witch", "barber", "artist", "sage")
		attachProgram(s)
		s.NightQueue = []NightStep{{"0", "vortox"}}
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "vortox", Targets: []string{"2"}})
		readyProgram(t, s)
		programOK(t, s, "0", Command{Kind: "advance"})
		if !s.Program.Paused || len(s.Information["0"]) != 1 || s.Information["0"][0].Role != "barber" {
			t.Fatal("Демон не получил возможность выбрать обмен")
		}
		programOK(t, s, "0", Command{Kind: "night_ready", Yes: false})
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "barber"})
		programOK(t, s, "0", Command{Kind: "night_ready", Yes: true})
		programOK(t, s, "0", Command{Kind: "retry_step"})
		if s.Program.Paused || s.Phase != "day" || s.SNV.Reactions["2"] != "" {
			t.Fatal("Не разрешён отказ от обмена")
		}
	})
	t.Run("pithag", func(t *testing.T) {
		s := snvFixture("pithag", "witch", "artist", "sage", "vortox")
		attachProgram(s)
		s.NightQueue = []NightStep{{"0", "pithag"}}
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "pithag", Role: "fanggu", Targets: []string{"2"}})
		readyProgram(t, s)
		// The new demon's mandatory choice may need clarification. Arbitrary
		// deaths nevertheless finish atomically and deterministically first.
		copy := programCopy(s)
		programOK(t, s, "0", Command{Kind: "advance"})
		programOK(t, copy, "0", Command{Kind: "advance"})
		if !reflect.DeepEqual(s, copy) || s.SNV.ArbitraryNight != 0 {
			t.Fatal("Произвольные смерти изменились после восстановления")
		}
		demons := 0
		for _, p := range s.Players {
			if p.Alive && RoleType(p.Role) == "demon" {
				demons++
			}
		}
		if demons != 1 {
			t.Fatal("Не завершена цепочка создания Демона")
		}
	})
}

func TestProgramUnformalizedSocialJudgementStaysPaused(t *testing.T) {
	s := snvFixture("deviant", "witch", "artist", "sage", "vortox")
	s.Phase = "day"
	attachProgram(s)
	programOK(t, s, "0", Command{Kind: "traveler_action", Yes: true})
	if err := ApplyProgram(s, "0", Command{Kind: "ability", Role: "artist", Text: "Другой неясный вопрос"}); !errors.Is(err, ErrInvalid) {
		t.Fatal("Чудак использовал способность Художника", err)
	}
	programOK(t, s, "2", Command{Kind: "ability", Role: "artist", Statements: []Statement{{Kind: "alignment", PlayerID: "0", Value: "good"}}})
	if ApplyProgram(s, "0", Command{Kind: "retry_step"}) == nil || !s.Program.Paused {
		t.Fatal("Подмена вопроса обошла социальную паузу")
	}
}

func TestProgramHarlotExplicitConsentAndBishopNoOracle(t *testing.T) {
	t.Run("consent", func(t *testing.T) {
		s := snvFixture("harlot", "witch", "artist", "sage", "vortox")
		attachProgram(s)
		s.NightQueue = []NightStep{{"0", "harlot"}}
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "harlot", Targets: []string{"2"}, Yes: true})
		// The visitor cannot manufacture the other participant's consent.
		readyProgram(t, s)
		programOK(t, s, "0", Command{Kind: "advance"})
		if len(s.Information["0"]) != 0 || s.Program.Paused {
			t.Fatal("Согласие подделано")
		}
		s.Phase = "night"
		s.Day = 3
		s.NightIndex = 0
		s.Program.Ready = map[string]bool{}
		programOK(t, s, "2", Command{Kind: "visit_consent", TargetID: "0", Yes: true})
		if len(Project(s, "1", false).Arbitration.Consents) != 0 || !Project(s, "2", false).Arbitration.Consents["0"] {
			t.Fatal("Чужое согласие попало в проекцию")
		}
		readyProgram(t, s)
		programOK(t, s, "0", Command{Kind: "advance"})
		if len(s.Information["0"]) != 1 || s.Information["0"][0].LearnedRole != "artist" {
			t.Fatal("Визит не разрешён")
		}
	})
	t.Run("bishop", func(t *testing.T) {
		s := snvFixture("bishop", "witch", "artist", "sage", "vortox")
		s.Phase = "day"
		attachProgram(s)
		programOK(t, s, "0", Command{Kind: "advance"})
		if s.Pending == nil || s.player(s.Pending.TargetID).Alignment == s.player("0").Alignment {
			t.Fatal("Нет обязательной номинации Епископа")
		}
		before := programCopy(s)
		programOK(t, s, "0", Command{Kind: "traveler_action", TargetID: "2"})
		if !reflect.DeepEqual(s, before) {
			t.Fatal("Произвольная цель Епископа проверила скрытую сторону")
		}
	})
}

func TestProgramGossipFormalTruthAndUnknownQuestion(t *testing.T) {
	s := bmrFixture("gossip", "godfather", "grandmother", "fool", "sailor", "professor", "assassin")
	s.Phase = "day"
	attachProgram(s)
	programOK(t, s, "0", Command{Kind: "gossip", Text: "Кто-то задумал что-то злое"})
	if !s.Program.Paused || s.Program.Clarifications["0"] != "gossip" {
		t.Fatal("Неформальная сплетня получила истинность")
	}
	programOK(t, s, "0", Command{Kind: "gossip", Text: "Проверяемая сплетня", Statements: []Statement{{Kind: "role", PlayerID: "7", Value: "po"}}})
	programOK(t, s, "0", Command{Kind: "retry_step"})
	if s.Phase != "day" || s.Program.Paused || !s.Program.Gossip["0"] {
		t.Fatal("Не зафиксирована истинность произнесённой сплетни")
	}
	s.Phase = "night"
	s.Day = 3
	s.NightQueue = []NightStep{{"0", "gossip"}}
	s.NightIndex = 0
	alive := s.aliveCount()
	readyProgram(t, s)
	programOK(t, s, "0", Command{Kind: "advance"})
	// The existing Fool/Tea Lady protections may prevent a death; the saved
	// command must nevertheless preserve the true assertion and its victim.
	decision := s.Program.Decisions["3/night/0"]
	if !decision.Yes || len(decision.Targets) != 1 || s.aliveCount() > alive {
		t.Fatal("Неверное разрешение Сплетницы")
	}
}

func TestProgramSavantAssertionsHaveRequiredTruthValues(t *testing.T) {
	for _, demon := range []string{"fanggu", "vortox"} {
		t.Run(demon, func(t *testing.T) {
			s := snvFixture("savant", "witch", "artist", "sage", demon)
			s.Phase = "day"
			attachProgram(s)
			programOK(t, s, "0", Command{Kind: "ability", Role: "savant"})
			info := s.Information["0"][0]
			truths := map[string]bool{}
			for _, p := range s.Players {
				for _, a := range []string{"good", "evil"} {
					for _, not := range []bool{false, true} {
						st := Statement{Kind: "alignment", PlayerID: p.ID, Value: a, Not: not}
						truths[s.statementText(st)] = s.statementTruth(st)
					}
				}
				for role := range roleCatalog {
					st := Statement{Kind: "role", PlayerID: p.ID, Value: role}
					truths[s.statementText(st)] = s.statementTruth(st)
				}
			}
			parts := strings.Split(info.Text, "\n")
			count := 0
			if len(parts) != 2 {
				t.Fatal("Нужны два утверждения")
			}
			for _, part := range parts {
				actual, ok := truths[part]
				if !ok {
					t.Fatal("Непроверяемое утверждение")
				}
				if actual {
					count++
				}
			}
			want := 1
			if demon == "vortox" {
				want = 0
			}
			if count != want {
				t.Fatal("Неверная истинность сведений Учёного", count)
			}
		})
	}
}

func TestProgramVoteAcceptanceDoesNotRevealVoudonImpairment(t *testing.T) {
	s := snvFixture("artist", "voudon", "savant", "witch", "vortox")
	attachProgram(s)
	s.Phase = "voting"
	s.Ballot = &Ballot{Order: []string{"0"}, Hands: map[string]bool{}, Counted: map[string]bool{}, NomineeID: "4", NominatorID: "0", Threshold: 1}
	poisoned := programCopy(s)
	poisoned.player("1").Poisoned = true
	programOK(t, s, "0", Command{Kind: "vote", Yes: true})
	programOK(t, poisoned, "0", Command{Kind: "vote", Yes: true})
	view, poisonedView := Project(s, "0", false), Project(poisoned, "0", false)
	// Часы синхронизации не зависят от состояния роли и могут перейти границу мс.
	view.Arbitration.ServerTime, poisonedView.Arbitration.ServerTime = "", ""
	if !reflect.DeepEqual(view, poisonedView) {
		t.Fatal("Приём голоса раскрыл отравление Вудуиста")
	}
	programOK(t, s, "0", Command{Kind: "advance"})
	programOK(t, poisoned, "0", Command{Kind: "advance"})
	if s.BlockVotes != 0 || poisoned.BlockVotes != 1 {
		t.Fatal("Действующая способность не применена при подсчёте")
	}
}
