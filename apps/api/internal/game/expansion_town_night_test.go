package game

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

func expansionTownNightFixture(role, demon string) *State {
	s := snvFixture(role, "empath", "soldier", "poisoner", demon)
	s.Script = "experimental"
	nightAt(s, "0", role)
	return s
}

func TestExpansionSteward(t *testing.T) {
	s := expansionTownNightFixture("steward", "imp")
	c := Command{Kind: "night_resolve", Targets: []string{"3"}}
	if err := Apply(s, "st", true, c); !errors.Is(err, ErrInvalid) {
		t.Fatal("Управляющему показан злой игрок", err)
	}
	c.Targets = []string{"1"}
	applyOK(t, s, "st", true, c)
	info := Project(s, "0", false).Self.Information[0]
	if !slices.Equal(info.Targets, []string{"1"}) || info.LearnedRole != "" || len(Project(s, "1", false).Self.Information) != 0 {
		t.Fatal("Управляющий должен приватно узнать только игрока", info)
	}
}

func TestExpansionKnight(t *testing.T) {
	s := expansionTownNightFixture("knight", "imp")
	c := Command{Kind: "night_resolve", Targets: []string{"3", "4"}}
	if err := Apply(s, "st", true, c); !errors.Is(err, ErrInvalid) {
		t.Fatal("Здоровому Рыцарю показан Демон", err)
	}
	c.Targets = []string{"1", "3"}
	applyOK(t, s, "st", true, c)
	if got := s.Information["0"][0].Targets; !slices.Equal(got, c.Targets) {
		t.Fatal("Рыцарь не получил пару игроков", got)
	}

	s = expansionTownNightFixture("knight", "vortox")
	attachProgram(s)
	c, ok := s.programDecision(s.NightQueue[0], s.decisionKey())
	if !ok || len(c.Targets) != 2 || c.Targets[0] == c.Targets[1] || !slices.Contains(c.Targets, "4") {
		t.Fatal("Вортокс должен включить Демона в подсказку Рыцаря", c, ok)
	}
}

func TestExpansionNoble(t *testing.T) {
	s := expansionTownNightFixture("noble", "imp")
	attachProgram(s)
	step := s.NightQueue[0]
	c, ok := s.programDecision(step, s.decisionKey())
	if !ok {
		t.Fatal("Сервер не подобрал подсказку Аристократу")
	}
	n := 0
	for _, id := range c.Targets {
		if s.player(id).Alignment == "evil" {
			n++
		}
	}
	if len(c.Targets) != 3 || n != 1 {
		t.Fatal("Аристократ должен узнать троих с одним злым", c.Targets)
	}
	if err := s.resolveNightStep(step, c); err != nil {
		t.Fatal(err)
	}
	if len(Project(s, "0", false).Self.Information) != 1 || len(Project(s, "3", false).Self.Information) != 0 {
		t.Fatal("Подсказка должна остаться личной")
	}
}

func TestExpansionShugenja(t *testing.T) {
	s := expansionTownNightFixture("shugenja", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Yes: true})
	info := s.Information["0"][0]
	if !strings.Contains(info.Text, "против часовой") || len(info.Targets) != 0 || info.Number != nil {
		t.Fatal("Сюгэндзя узнаёт только направление", info)
	}
	for _, clockwise := range []bool{false, true} {
		s := expansionTownNightFixture("shugenja", "imp")
		s.player("1").Alignment = "evil"
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Yes: clockwise})
		if strings.Contains(s.Information["0"][0].Text, "по часовой") != clockwise {
			t.Fatal("При равном расстоянии допустимы оба направления")
		}
	}
}

func TestExpansionGeneral(t *testing.T) {
	s := expansionTownNightFixture("general", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Number: 2})
	if s.Information["0"][0].Text != "Преимущество у добра." {
		t.Fatal("Рассказчик должен передать свою оценку")
	}

	s = expansionTownNightFixture("general", "imp")
	attachProgram(s)
	check := func(expected string) {
		t.Helper()
		step := s.NightQueue[0]
		c, ok := s.programDecision(step, s.decisionKey())
		if !ok {
			t.Fatal("Сервер не решил ход Генерала")
		}
		probe := programCopy(s)
		if err := probe.resolveNightStep(step, c); err != nil {
			t.Fatal(err)
		}
		if probe.Information["0"][0].Text != expected {
			t.Fatal("Неверная оценка состава живых", probe.Information["0"][0])
		}
	}
	check("Ни у одной стороны нет преимущества.")
	s.player("1").Alive = false
	check("Преимущество у зла.")
	s.player("3").Alive = false
	check("Ни у одной стороны нет преимущества.")
}

func TestExpansionVillageIdiot(t *testing.T) {
	s := snvFixture("villageidiot", "villageidiot", "villageidiot", "poisoner", "imp")
	attachProgram(s)
	s.expansionTownSetup()
	drunk := s.Town.VillageDrunkID
	if drunk == "" {
		t.Fatal("Один экземпляр Дурачка должен быть пьян")
	}
	s = programCopy(s)
	s.expansionTownSetup()
	if s.Town.VillageDrunkID != drunk {
		t.Fatal("Расстановка изменилась после загрузки")
	}
	for i := range 3 {
		p := &s.Players[i]
		if p.Drunk != (p.ID == drunk) {
			t.Fatal("Пьян ровно один экземпляр Дурачка", p)
		}
		handled, err := s.expansionTownNight(p, "villageidiot", Command{Targets: []string{"4"}, Yes: true})
		if err != nil || !handled {
			t.Fatal(err)
		}
		expected := "Сторона выбранного игрока: Зло."
		if p.ID == drunk {
			expected = "Сторона выбранного игрока: Добро."
		}
		if s.Information[p.ID][0].Text != expected {
			t.Fatal("Неверная сторона для выбранного игрока", s.Information[p.ID])
		}
	}
}

func TestExpansionNightwatchman(t *testing.T) {
	s := expansionTownNightFixture("nightwatchman", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.expansionTownNightSpent(s.player("0"), "nightwatchman") {
		t.Fatal("Пропуск не должен расходовать способность")
	}
	nightAt(s, "0", "nightwatchman")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	info := Project(s, "1", false).Self.Information[0]
	if !slices.Equal(info.Targets, []string{"0"}) || info.LearnedRole != "nightwatchman" ||
		len(Project(s, "2", false).Self.Information) != 0 || !s.expansionTownNightSpent(s.player("0"), "nightwatchman") {
		t.Fatal("Не получено приватное разовое раскрытие", info)
	}
}

func TestExpansionPreacher(t *testing.T) {
	s := expansionTownNightFixture("preacher", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	s = programCopy(s)
	target := s.player("3")
	if !s.expansionTownImpaired(target) || s.expansionTownDrunkOrPoisoned(target) ||
		len(Project(s, target.ID, false).Self.Information) != 1 || len(Project(s, "0", false).Self.Information) != 0 {
		t.Fatal("Проповедник подавляет способность и уведомляет только цель")
	}
	if s.healthy(target) || s.validNightStep(NightStep{target.ID, "poisoner"}) {
		t.Fatal("Выбранному Приспешнику доступен ночной ход")
	}
	s.player("0").Poisoned = true
	if !s.healthy(target) || !s.validNightStep(NightStep{target.ID, "poisoner"}) {
		t.Fatal("Приспешник должен восстановить способность, пока Проповедник отравлен")
	}
	s.player("0").Poisoned = false
	s.player("0").Alive = false
	if !s.healthy(target) {
		t.Fatal("Проповедник продолжил подавлять способность после смерти")
	}
}

func TestExpansionAcrobat(t *testing.T) {
	s := expansionTownNightFixture("acrobat", "pukka")
	s.NightQueue = append(s.NightQueue, NightStep{"4", "pukka"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if !s.player("0").Alive {
		t.Fatal("Здоровая цель не должна убить Акробата")
	}
	s = programCopy(s)
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("0").Alive || !s.player("0").PublicAlive {
		t.Fatal("Позднее отравление должно вызвать скрытую ночную смерть Акробата")
	}

	s = expansionTownNightFixture("acrobat", "imp")
	s.player("1").Drunk = true
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("0").Alive {
		t.Fatal("Опьянение на момент выбора должно вызвать смерть")
	}
}
