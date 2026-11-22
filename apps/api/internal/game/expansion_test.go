package game

import (
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"
)

func expansionFixture(roles ...string) *State {
	s := snvFixture(roles...)
	s.Script = "experimental"
	return s
}

func TestExpansionOjo(t *testing.T) {
	for _, role := range []string{"chef", "empath", "soldier"} {
		s := expansionFixture("ojo", "chef", "poisoner", "soldier", "virgin")
		nightAt(s, "0", "ojo")
		attachProgram(s)
		now := time.Now()
		s.StartProgramTiming(now)
		if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "ojo", Targets: []string{"1"}}, now); !errors.Is(err, ErrInvalid) {
			t.Fatal("Ход по идентификатору игрока принят", err)
		}
		if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "ojo", Role: role}, now); err != nil {
			t.Fatal(err)
		}
		if role == "chef" && s.player("1").Alive || role == "soldier" && !s.player("3").Alive {
			t.Fatal("Цель или защита разрешены неверно", role)
		}
		if role == "empath" && s.Program.Decisions["2/night/0"].TargetID == "" {
			t.Fatal("При отсутствии роли программа не выбрала запасную цель")
		}
	}
}

func TestExpansionPlayableInBothModes(t *testing.T) {
	for n := 5; n <= 20; n++ {
		players := make([]Player, n)
		for i := range players {
			players[i] = Player{ID: fmt.Sprint(i), Name: fmt.Sprint(i), Seat: i}
		}
		for range 4 {
			s, err := NewProgram("experimental", players, "0")
			if err != nil {
				t.Fatal(n, err)
			}
			for _, p := range s.Players {
				if roleCatalog[p.Role].AdaptationLevel == "D" || RoleType(p.Role) == "" {
					t.Fatal("Программе выдана недоступная роль", p.Role)
				}
			}
			s.StartProgramTiming(time.Now())
			for i := 0; i < 100 && s.Winner == "" && (s.Day < 3 || s.isNight()); i++ {
				window := s.Program.Timing.Window
				if window == nil || s.Program.Paused || !AdvanceProgramTimer(s, window.ExpiresAt) {
					t.Fatalf("Партия остановилась: игроков %d, день %d, фаза %s, шаг %d, очередь %v", n, s.Day, s.Phase, s.NightIndex, s.NightQueue)
				}
			}
			if s.Winner == "" && (s.Day != 3 || s.Phase != "day") || s.Program.Paused {
				t.Fatal("Партия не дошла до третьего дня или законного завершения", n, s.Phase)
			}
		}
	}
	pl := []Player{{ID: "0", Seat: 0}, {ID: "1", Seat: 1}, {ID: "2", Seat: 2}, {ID: "3", Seat: 3}, {ID: "4", Seat: 4}}
	aa := []Assignment{{PlayerID: "0", Role: "highpriestess"}, {PlayerID: "1", Role: "knight"}, {PlayerID: "2", Role: "chef"}, {PlayerID: "3", Role: "poisoner"}, {PlayerID: "4", Role: "ojo"}}
	if _, err := NewForScript("experimental", pl, aa, []string{"monk", "empath", "washerwoman"}, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := NewForScript("trouble_brewing", pl, aa, []string{"monk", "empath", "washerwoman"}, ""); !errors.Is(err, ErrInvalid) {
		t.Fatal("Расширение попало в базовый сценарий", err)
	}
}

func TestExpansionKazali(t *testing.T) {
	s := expansionFixture("kazali", "chef", "empath", "monk", "slayer", "soldier", "ravenkeeper")
	s.Phase, s.Day = "first_night", 1
	s.NightQueue = []NightStep{{"0", "kazali"}, {"0", "demoninfo"}}
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	action := Project(s, "0", false).Self.NightAction
	if action == nil || action.Role != "minions" || !slices.Contains(action.RoleOptions, "poisoner") {
		t.Fatal("Казали недоступен подготовительный выбор", action)
	}
	c := Command{Kind: "night_choice", Ability: "kazali", Assignments: []Assignment{{PlayerID: "2", Role: "poisoner"}}}
	if err := ApplyProgramAt(s, "0", c, now); err != nil {
		t.Fatal(err)
	}
	self := Project(s, "2", false).Self
	if self.Role != "poisoner" || self.Alignment != "evil" || !s.Expansion.Used["kazali-setup"] {
		t.Fatal("Приспешник не получил назначенную роль и сторону", self)
	}
	if observer := Project(s, "1", true); observer.Grimoire != nil || len(observer.Self.Information) != 0 {
		t.Fatal("Выбор Казали раскрыт другим участникам")
	}
}

func TestExpansionSummoner(t *testing.T) {
	for _, timeout := range []bool{false, true} {
		s := expansionFixture("summoner", "chef", "empath", "monk", "soldier")
		s.Day = 2
		s.checkVictory()
		if s.Winner != "" {
			t.Fatal("Добро победило до ночи призыва")
		}
		s.Day = 3
		nightAt(s, "0", "summoner")
		s.Day = 3
		attachProgram(s)
		now := time.Now()
		s.StartProgramTiming(now)
		if timeout {
			if !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) || s.Winner != "good" {
				t.Fatal("Игра без Демона продолжилась после пропуска призыва")
			}
			continue
		}
		if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "summoner", Role: "ojo", Targets: []string{"1"}}, now); err != nil {
			t.Fatal(err)
		}
		if s.player("1").Role != "ojo" || s.player("1").Alignment != "evil" || s.Winner != "" {
			t.Fatal("Превращение Призывателя не применено")
		}
	}
}

func TestExpansionPrincess(t *testing.T) {
	s := expansionFixture("princess", "chef", "poisoner", "ojo", "soldier")
	s.Phase, s.Day = "execution", 1
	s.event("nomination", "0", "1", "")
	s.execute(s.player("1"))
	s.beginNight()
	if err := s.kill(s.player("2"), "demon", false, ""); err != nil || !s.player("2").Alive {
		t.Fatal("Принцесса не остановила ночное убийство", err)
	}
	if err := s.kill(s.player("2"), "witch", false, ""); err != nil || s.player("2").Alive {
		t.Fatal("Принцесса остановила убийство другого персонажа", err)
	}
}

func TestExpansionAlsaahir(t *testing.T) {
	s := expansionFixture("alsaahir", "chef", "poisoner", "ojo", "soldier")
	s.Phase = "day"
	wrong := Command{Kind: "expansion_ability", Ability: "alsaahir", Assignments: []Assignment{{PlayerID: "2", Role: "poisoner"}, {PlayerID: "3", Role: "imp"}}}
	applyOK(t, s, "0", false, wrong)
	if s.Winner != "" || len(s.History) != 1 || s.History[0].Kind != "claim" {
		t.Fatal("Неверная догадка изменила исход")
	}
	s.Day++
	wrong.Assignments[1].Role = "ojo"
	applyOK(t, s, "0", false, wrong)
	if s.Winner != "good" {
		t.Fatal("Точное сопоставление не дало победу добра")
	}
}

func TestExpansionFisherman(t *testing.T) {
	s := expansionFixture("fisherman", "chef", "poisoner", "ojo", "soldier")
	s.Phase = "day"
	s.player("1").Poisoned = true
	c := Command{Kind: "expansion_ability", Ability: "fisherman"}
	applyOK(t, s, "0", false, c)
	applyOK(t, s, "0", false, c)
	if len(Project(s, "0", false).Self.Information) != 1 || len(Project(s, "1", false).Self.Information) != 0 {
		t.Fatal("Совет выдан повторно или раскрыт другому игроку")
	}
}
