package game

import (
	"errors"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestProgramHumanOnlyRoleChoices(t *testing.T) {
	for _, tt := range []struct {
		ability, available string
		unavailable        []string
		targets            []string
	}{
		{"pithag", "clockmaker", []string{"mutant", "cerenovus"}, []string{"1"}},
		{"philosopher", "clockmaker", []string{"mutant"}, nil},
	} {
		t.Run(tt.ability, func(t *testing.T) {
			manual := snvFixture(tt.ability, "artist", "sage", "witch", "fanggu")
			nightAt(manual, "0", tt.ability)
			legacy := programCopy(manual)
			attachProgram(legacy)
			s := programCopy(legacy)
			now := time.Now()
			s.StartProgramTiming(now)
			action := Project(s, "0", false).Self.NightAction
			if action == nil || !slices.Contains(action.RoleOptions, tt.available) {
				t.Fatal("Не показана допустимая роль", action)
			}
			if Project(s, "1", false).Self.NightAction != nil {
				t.Fatal("Другому игроку показан чужой выбор")
			}
			for _, role := range tt.unavailable {
				if slices.Contains(action.RoleOptions, role) {
					t.Fatal("Недоступная роль предложена для выбора", role)
				}
				c := Command{Kind: "night_choice", Ability: tt.ability, Targets: tt.targets, Role: role}
				if !errors.Is(ApplyProgramAt(s, "0", c, now), ErrInvalid) || !errors.Is(ApplyProgram(legacy, "0", c), ErrInvalid) {
					t.Fatal("Сервер принял недоступную роль", role)
				}
				applyOK(t, programCopy(manual), "0", false, c)
			}
			c := Command{Kind: "night_choice", Ability: tt.ability, Targets: tt.targets, Role: tt.available}
			if err := ApplyProgramAt(s, "0", c, now); err != nil {
				t.Fatal(err)
			}
			if tt.ability == "pithag" && s.player("1").Role != tt.available || tt.ability == "philosopher" && s.ability(s.player("0")) != tt.available {
				t.Fatal("Допустимое превращение не произошло")
			}
		})
	}
}

func TestProgramPukkaTimeoutResolvesPreviousPoison(t *testing.T) {
	for _, tt := range []struct {
		name                string
		protected, impaired bool
	}{
		{name: "отложенная смерть"},
		{name: "ночная защита", protected: true},
		{name: "опьянение Пукки", impaired: true},
	} {
		t.Run(tt.name, func(t *testing.T) {
			s := bmrFixture("innkeeper", "chambermaid", "fool")
			s.player("7").Role, s.player("7").ShownRole = "pukka", "pukka"
			bmrResolve(t, s, "7", "pukka", Command{Targets: []string{"2"}})
			s.Day++
			s.NightQueue = []NightStep{{"7", "pukka"}}
			if tt.protected {
				s.bmrEffect(s.player("0"), "2", "night_safe", s.Day)
			}
			s.player("7").Drunk = tt.impaired
			attachProgram(s)
			s.StartProgramTiming(time.Now())
			s = programCopy(s)
			if !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) || s.Phase != "day" || s.Program.Paused {
				t.Fatal("Ночь не завершилась после истечения хода Пукки")
			}
			if s.player("2").PublicAlive != (tt.protected || tt.impaired) || (s.BMR.Pukka["7"] != "") != tt.impaired || s.BMR.Woke["7"] {
				t.Fatal("Неверный результат отложенного отравления при пропуске хода")
			}
			if !s.healthy(s.player("2")) || s.BMR.Used["2"] {
				t.Fatal("Яд остался активен или Дурак потратил защиту в момент отравления")
			}
		})
	}
}

func TestProgramGossipCompoundStatement(t *testing.T) {
	for _, bothTrue := range []bool{false, true} {
		s := bmrFixture("gossip", "innkeeper", "gambler", "sailor", "professor", "assassin", "godfather")
		s.Phase = "day"
		s.player("1").Alive, s.player("1").PublicAlive = false, false
		s.player("2").Exiled = true
		attachProgram(s)
		c := Command{Kind: "gossip", Text: "Произвольный текст", Statements: []Statement{
			{Kind: "alignment", PlayerID: "7", Value: "evil"},
			{Kind: "role", PlayerID: "6", Value: "godfather", Not: !bothTrue},
		}}
		programOK(t, s, "0", c)
		event := s.History[len(s.History)-1]
		if s.Program.Paused || s.Program.Gossip["0"] != bothTrue || !strings.Contains(event.Text, "\nи\n") || strings.Contains(event.Text, c.Text) {
			t.Fatal("Опубликован текст, не соответствующий проверенному условию", event)
		}
		c.Statements[1].Not = bothTrue
		programOK(t, s, "0", c)
		if s.Program.Gossip["0"] != bothTrue {
			t.Fatal("Повторное заявление заменило уже зафиксированную сплетню")
		}
		s.Phase, s.Day = "night", 3
		nightAt(s, "0", "gossip")
		for seed := range 24 {
			s.Program.Seed[0] = byte(seed)
			decision, ok := s.programDecision(s.NightQueue[0], s.decisionKey())
			if !ok || decision.Yes != bothTrue || len(decision.Targets) != 1 {
				t.Fatal("Сервер не разрешил зафиксированное утверждение", decision)
			}
			if p := s.player(decision.Targets[0]); !p.Alive || p.Exiled {
				t.Fatal("Цель сплетни уже мертва или изгнана", p.ID)
			}
		}
	}
}

func TestProgramDreamerShufflesPrivatePair(t *testing.T) {
	for _, demon := range []string{"fanggu", "vortox"} {
		firstTypes := map[string]bool{}
		for seed := range 24 {
			s := snvFixture("dreamer", "witch", "artist", "sage", demon)
			s.player("1").Alignment = "good" // A role change can preserve the old alignment.
			nightAt(s, "0", "dreamer")
			attachProgram(s)
			s.Program.Seed[0] = byte(seed)
			now := time.Now()
			s.StartProgramTiming(now)
			if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "dreamer", Targets: []string{"1"}}, now); err != nil {
				t.Fatal(err)
			}
			options := Project(s, "0", false).Self.Information[0].Bluffs
			firstTypes[alignment(options[0])] = true
			if slices.Contains(options, "witch") != (demon != "vortox") || len(Project(s, "1", false).Self.Information) != 0 {
				t.Fatal("Сведения Сновидца неверны или раскрыты другим игрокам", options)
			}
		}
		if len(firstTypes) < 2 {
			t.Fatal("Роли показаны в постоянном порядке")
		}
	}
}

func TestProgramLunaticMirrorsShownDemon(t *testing.T) {
	s := bmrFixture("lunatic", "chambermaid", "tealady", "assassin", "courtier", "sailor", "professor")
	s.player("0").ShownRole = "pukka"
	s.Phase, s.Day = "first_night", 1
	s.NightQueue = []NightStep{{"0", "lunatic"}, {"7", "demoninfo"}}
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	s = programCopy(s)
	decoy := Project(s, "0", false).Self
	if decoy.NightAction == nil || decoy.NightAction.Ability != "pukka" || len(decoy.Information) != 1 ||
		len(decoy.Information[0].Targets) != 1 || len(decoy.Information[0].Bluffs) != 3 {
		t.Fatal("Безумец не получил поддельное знакомство и ход Пукки", decoy)
	}
	if len(Project(s, "1", false).Self.Information) != 0 || !slices.Equal(s.Information["7"][0].Targets, []string{"0"}) {
		t.Fatal("Личность Безумца раскрыта не тому игроку")
	}
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "pukka", Targets: []string{"2"}}, now); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(s.Information["7"][1].Targets, []string{"0", "2"}) || !s.healthy(s.player("2")) || !s.player("2").Alive {
		t.Fatal("Настоящий Демон не узнал ложный выбор или тот применил яд")
	}
	s.player("0").ShownRole = "zombuul"
	s.Phase, s.Day = "night", 2
	s.bmr().PreviousDayDeath = true
	s.buildNight(false)
	if slices.Contains(s.NightQueue, NightStep{"0", "lunatic"}) {
		t.Fatal("Безумец с картой Зомбула получил ход после дневной смерти")
	}
}
