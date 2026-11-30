package game

import (
	"fmt"
	"testing"
	"time"
)

func seedProgram(t *testing.T, s *State, match func() bool) {
	t.Helper()
	for i := range 256 {
		s.Program.Seed[0] = byte(i)
		if match() {
			return
		}
	}
	t.Fatal("Не найдено зерно для проверяемого решения")
}

func TestProgramMayorRedirect(t *testing.T) {
	for _, tt := range []struct {
		name, replacement, dead string
		poisoned, alreadyDead   bool
		protected               bool
	}{
		{name: "другая цель", replacement: "1", dead: "1"},
		{name: "Солдат", replacement: "3"},
		{name: "мёртвая цель", replacement: "1", alreadyDead: true},
		{name: "отравленный Мэр", replacement: "1", dead: "4", poisoned: true},
		{name: "защищённый Мэр", replacement: "1", protected: true},
	} {
		t.Run(tt.name, func(t *testing.T) {
			s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "mayor")
			nightAt(s, "0", "imp")
			s.NightQueue = append(s.NightQueue, NightStep{"2", "fortuneteller"})
			s.Players = append(s.Players, Player{ID: "exiled", Exiled: true, Seat: 5})
			attachProgram(s)
			key := s.decisionKey()
			seedProgram(t, s, func() bool {
				target := s.programMayorTarget(s.player("4"), key)
				if target == "4" || target == "exiled" {
					t.Fatal("Недопустимая цель перенаправления", target)
				}
				return target == tt.replacement
			})
			if tt.alreadyDead {
				s.player("1").Alive, s.player("1").PublicAlive = false, false
			}
			s.player("4").Poisoned = tt.poisoned
			s.player("4").Protected = tt.protected
			now := time.Now()
			s.StartProgramTiming(now)
			order := Command{Kind: "night_choice", Ability: "imp", Targets: []string{"4"}, TargetID: "2"}
			if err := ApplyProgramAt(s, "0", order, now); err != nil {
				t.Fatal(err)
			}
			for _, p := range s.Players[:5] {
				wasDead := tt.alreadyDead && p.ID == "1"
				if p.Alive != (!wasDead && p.ID != tt.dead) || p.PublicAlive != !wasDead {
					t.Fatalf("Неверное состояние до дня у игрока %s: жив=%t публично=%t", p.ID, p.Alive, p.PublicAlive)
				}
			}
			if !AdvanceProgramTimer(s, now.Add(programNightTurn)) || s.Phase != "day" {
				t.Fatal("Ночь не завершилась")
			}
			if tt.dead != "" && s.player(tt.dead).PublicAlive {
				t.Fatal("Ночную смерть не объявили с началом дня")
			}
		})
	}
}

func TestProgramMayorNeverRedirectsToImp(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "mayor")
	nightAt(s, "0", "imp")
	attachProgram(s)
	for seed := range 256 {
		s.Program.Seed[0] = byte(seed)
		if target := s.programMayorTarget(s.player("4"), s.decisionKey()); target == "0" || target == "" {
			t.Fatalf("При зерне %d получена недопустимая цель %q", seed, target)
		}
	}
}

func TestProgramMayorRedirectsNightDeath(t *testing.T) {
	for _, tt := range []struct {
		name, phase, cause, dead string
		nightSafe                bool
	}{
		{name: "Оборотень", phase: "night", cause: "lycanthrope", dead: "1"},
		{name: "защита до перенаправления", phase: "night", cause: "gossip", nightSafe: true},
		{name: "Ассасин", phase: "night", cause: "assassin", dead: "4"},
		{name: "казнь", phase: "day", cause: "execution", dead: "4"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "mayor")
			s.Phase, s.Day = tt.phase, 2
			attachProgram(s)
			seedProgram(t, s, func() bool { return s.programMayorTarget(s.player("4"), s.decisionKey()) == "1" })
			if tt.nightSafe {
				s.bmrEffect(s.player("2"), "4", "night_safe", s.Day)
			}
			if err := s.kill(s.player("4"), tt.cause, false, ""); err != nil {
				t.Fatal(err)
			}
			for _, p := range s.Players {
				if p.Alive != (p.ID != tt.dead) {
					t.Fatalf("Неверный исход для игрока %s: жив=%t", p.ID, p.Alive)
				}
			}
		})
	}
}

func TestProgramInvestigatorWithSpyAsOnlyMinion(t *testing.T) {
	s := fixture(t, "imp", "spy", "investigator", "empath", "chef", "soldier", "slayer")
	nightAt(s, "2", "investigator")
	s.Phase, s.Day = "first_night", 1
	attachProgram(s)
	seedProgram(t, s, func() bool { return s.programRegistration(s.player("1")) != "" })
	s.StartProgramTiming(time.Now())
	info := s.Information["2"]
	if s.Program.Paused || s.Phase != "day" || len(info) != 1 || info[0].LearnedRole != "spy" {
		t.Fatalf("Сыщик должен узнать о единственном Приспешнике. Фаза %s, сведения %+v", s.Phase, info)
	}
	if len(info[0].Targets) != 2 || (info[0].Targets[0] != "1" && info[0].Targets[1] != "1") {
		t.Fatal("Шпион отсутствует среди целей Сыщика")
	}
}

func TestProgramPassiveExecutions(t *testing.T) {
	t.Run("пацифист", func(t *testing.T) {
		for _, poisoned := range []bool{false, true} {
			s := bmrFixture("pacifist", "chambermaid")
			s.Phase, s.BlockID = "execution", "1"
			s.player("0").Poisoned = poisoned
			attachProgram(s)
			seedProgram(t, s, func() bool { return s.rng("pacifist/execution/2/0").IntN(2) == 0 })
			programOK(t, s, "0", Command{Kind: "advance"})
			if s.ExecutedID != "1" || s.player("1").Alive == poisoned ||
				(s.ExecutedDiedID == "1") != poisoned {
				t.Fatal("Пацифист должен влиять на смерть, сама казнь учитывается")
			}
		}
	})
	t.Run("козёл отпущения", func(t *testing.T) {
		for _, evil := range []bool{false, true} {
			s := withTraveler(t, "scapegoat", evil)
			s.Phase, s.BlockID = "execution", "0"
			attachProgram(s)
			key := fmt.Sprintf("scapegoat/execution/%d/%d", s.Day, len(s.History))
			seedProgram(t, s, func() bool { return s.rng(key).IntN(2) == 0 })
			programOK(t, s, "0", Command{Kind: "advance"})
			want := "visitor"
			if evil {
				want = "0"
			}
			if s.ExecutedID != want || s.ExecutedDiedID != want {
				t.Fatalf("Казнён %q вместо %q", s.ExecutedID, want)
			}
		}
	})
}

func TestProgramShabalothRevivesWithoutAttack(t *testing.T) {
	for _, blocked := range []bool{false, true} {
		s := bmrFixture("exorcist", "pacifist", "chambermaid")
		s.Day = 3
		s.NightQueue = []NightStep{{"7", "shabaloth"}, {"2", "chambermaid"}}
		s.player("7").Role, s.player("7").ShownRole = "shabaloth", "shabaloth"
		s.player("1").Alive, s.player("1").PublicAlive = false, false
		s.bmr().Shabaloth["7"] = []string{"1", "2"}
		if blocked {
			s.bmrEffect(s.player("0"), "7", "exorcised", s.Day)
		}
		attachProgram(s)
		seedProgram(t, s, func() bool { return s.rng("shabaloth_revive/3/7").IntN(3) == 0 })
		now := time.Now()
		s.StartProgramTiming(now)
		wantOwner := "7"
		if blocked {
			wantOwner = "2"
		}
		if s.Program.Timing.Window.PlayerID != wantOwner || !s.player("1").Alive || s.player("1").PublicAlive ||
			s.Program.Decisions["shabaloth_revive/3/7"].TargetID != "1" {
			t.Fatal("Воскрешение должно произойти до атаки, в том числе при запрете пробуждения")
		}
		s = programCopy(s)
		for s.Phase == "night" {
			if !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) {
				t.Fatal("Ночной ход не пропущен")
			}
		}
		if s.Phase != "day" || !s.player("1").PublicAlive || len(s.History) != 1 || s.History[0].Kind != "resurrection" {
			t.Fatal("Ночь без атаки должна завершиться одним публичным воскрешением")
		}
		s.bmrRolloverDay()
		if len(s.BMR.Shabaloth["7"]) != 0 {
			t.Fatal("Цели пропущенной атаки остались доступны следующей ночью")
		}
	}
}

func TestProgramTinkerMayDieAtNight(t *testing.T) {
	s := bmrFixture("tinker")
	s.Phase, s.Day = "dusk", 1
	attachProgram(s)
	programOK(t, s, "0", Command{Kind: "advance"})
	seedProgram(t, s, func() bool { return s.rng("tinker/2/night/1").IntN(4) == 0 })
	now := time.Now()
	s.StartProgramTiming(now)
	if s.Program.Timing.Window.PlayerID != "7" || !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) {
		t.Fatal("Автоматический ход должен следовать за ночным ходом По")
	}
	if s.Phase != "day" || s.player("0").Alive || s.player("0").PublicAlive || s.BMR.Woke["0"] {
		t.Fatal("Лудильщик должен погибнуть без пробуждения с объявлением на день")
	}
}

func TestProgramPassiveRegistration(t *testing.T) {
	s := fixture(t, "imp", "spy", "recluse", "fortuneteller", "soldier", "empath", "virgin", "slayer")
	s.RedHerring = "3"
	nightAt(s, "3", "fortuneteller")
	s.player("1").Alive = false
	attachProgram(s)
	seedProgram(t, s, func() bool {
		return RoleType(s.programRegistration(s.player("2"))) == "demon" &&
			alignment(s.programRegistration(s.player("1"))) == "good" &&
			s.programRegistration(s.player("1")) != ""
	})
	if role, side, err := s.registered(s.player("1"), Command{}); err != nil ||
		side != "good" || (RoleType(role) != "townsfolk" && RoleType(role) != "outsider") {
		t.Fatal("Мёртвый Шпион должен определиться добрым", role, side, err)
	}
	s.player("1").Poisoned = true
	if role, _, _ := s.registered(s.player("1"), Command{}); role != "spy" {
		t.Fatal("Отравленный Шпион сохранил ложную регистрацию")
	}
	now := time.Now()
	s.StartProgramTiming(now)
	if err := ApplyProgramAt(s, "3", Command{Kind: "night_choice", Ability: "fortuneteller", Targets: []string{"2", "4"}}, now); err != nil {
		t.Fatal(err)
	}
	info := Project(s, "3", false).Self.Information
	if len(info) != 1 || info[0].Yes == nil || !*info[0].Yes || s.player("2").Role != "recluse" || s.player("2").Alignment != "good" {
		t.Fatal("Гадалка должна увидеть Демона по регистрации Отшельника")
	}
}
