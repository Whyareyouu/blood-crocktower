package game

import (
	"slices"
	"testing"
)

func TestExpansionAlchemist(t *testing.T) {
	s := expansionFixture("alchemist", "chef", "soldier", "goblin", "ojo")
	s.Phase, s.Day = "first_night", 1
	s.NightQueue = []NightStep{{"0", "alchemist"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "poisoner"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	if s.player("0").Role != "alchemist" || s.player("0").Alignment != "good" || s.ability(s.player("0")) != "poisoner" || s.healthy(s.player("2")) {
		t.Fatal("Алхимик не получил работающую способность Приспешника")
	}
}

func TestExpansionBoffin(t *testing.T) {
	s := expansionFixture("boffin", "ojo", "chef", "poisoner", "soldier")
	s.Phase, s.Day = "first_night", 1
	s.NightQueue = []NightStep{{"0", "boffin"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "empath"})
	s.player("1").Poisoned = true
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Number: 0})
	info := s.Information["1"]
	if s.player("1").Role != "ojo" || s.healthy(s.player("1")) || len(info) != 2 || info[1].Number == nil || *info[1].Number != 1 {
		t.Fatal("Дополнительная способность неверна или отравление Демона снято", info)
	}
}

func TestExpansionCannibal(t *testing.T) {
	s := expansionFixture("cannibal", "empath", "chef", "poisoner", "ojo", "soldier", "monk")
	s.Phase = "execution"
	s.BlockID = "1"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.ability(s.player("0")) != "empath" {
		t.Fatal("Каннибал не скопировал способность казнённого")
	}
	s.Day++
	s.Phase = "execution"
	s.BlockID = "3"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.healthy(s.player("0")) || s.ability(s.player("0")) == "poisoner" {
		t.Fatal("Каннибал получил полноценную злую способность")
	}
}

func TestExpansionPlagueDoctor(t *testing.T) {
	s := expansionFixture("plaguedoctor", "chef", "empath", "poisoner", "ojo", "knight")
	s.Phase = "day"
	if err := s.kill(s.player("0"), "execution", false, ""); err != nil {
		t.Fatal(err)
	}
	s.beginNight()
	q := s.player(s.Expansion.Targets["plague-poison"])
	if q == nil || !q.Alive || s.healthy(q) {
		t.Fatal("Системная способность не отравила цель после смерти Чумного доктора")
	}
}

func TestExpansionMarionette(t *testing.T) {
	players := []Player{{ID: "0", Seat: 0}, {ID: "1", Seat: 1}, {ID: "2", Seat: 2}, {ID: "3", Seat: 3}, {ID: "4", Seat: 4}}
	assignments := []Assignment{{PlayerID: "0", Role: "ojo"}, {PlayerID: "1", Role: "marionette", ShownRole: "steward"}, {PlayerID: "2", Role: "chef"}, {PlayerID: "3", Role: "soldier"}, {PlayerID: "4", Role: "empath"}}
	s, err := NewForScript("experimental", players, assignments, []string{"monk", "slayer", "undertaker"}, "")
	if err != nil {
		t.Fatal(err)
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if err := s.resolveStep(s.player("1"), "marionette", Command{}); err != nil {
		t.Fatal(err)
	}
	self := Project(s, "1", false).Self
	if self.Role != "steward" || self.Alignment != "good" || s.player("1").Alignment != "evil" || len(self.Information) != 0 ||
		len(s.Information["0"]) != 1 || !slices.Equal(s.Information["0"][0].Targets, []string{"1"}) {
		t.Fatal("Настоящая роль Марионетки выдана неверному игроку")
	}
}

func TestExpansionEngineer(t *testing.T) {
	s := expansionFixture("engineer", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "0", "engineer")
	applyOK(t, s, "0", false, Command{Kind: "night_choice", Ability: "engineer", RoleChoices: []string{"ojo"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.player("4").Role != "ojo" || s.player("4").Alignment != "evil" || s.player("3").Role != "poisoner" || !s.Expansion.Used["engineer|0"] {
		t.Fatal("Инженер не заменил Демона на том же месте")
	}
}

func TestExpansionHatter(t *testing.T) {
	s := expansionFixture("hatter", "chef", "empath", "poisoner", "ojo", "soldier")
	s.Phase = "day"
	if err := s.kill(s.player("0"), "execution", false, ""); err != nil {
		t.Fatal(err)
	}
	s.beginNight()
	var group []NightStep
	for _, step := range s.NightQueue {
		if step.Role == "hatter" {
			group = append(group, step)
		}
	}
	s.NightQueue, s.NightIndex = group, 0
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "goblin"})
	if s.player("3").Role != "poisoner" || s.player("4").Role != "ojo" {
		t.Fatal("Шляпник применил промежуточный выбор")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "imp"})
	if s.player("3").Role != "goblin" || s.player("4").Role != "imp" {
		t.Fatal("Шляпник не применил общий набор")
	}
}

func TestExpansionAmnesiac(t *testing.T) {
	s := expansionFixture("amnesiac", "chef", "soldier", "poisoner", "ojo")
	nightAt(s, "0", "amnesiac")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	s.Phase = "day"
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "amnesiac", Text: "Я считаю злых?"})
	player := Project(s, "1", false)
	if len(player.History) != 0 || player.Grimoire != nil || len(Project(s, "st", true).Grimoire.ExpansionNotes) != 2 {
		t.Fatal("Догадка и шаблон не ограничены Гримуаром")
	}
	applyOK(t, s, "st", true, Command{Kind: "expansion_resolve", Ability: "amnesiac", PlayerID: "0", Number: 2})
	if s.Information["0"][1].Text != "Горячо" {
		t.Fatal("Ответ ведущего не передан Амнезиаку")
	}
}

func TestExpansionAtheist(t *testing.T) {
	players := []Player{{ID: "0", Seat: 0}, {ID: "1", Seat: 1}, {ID: "2", Seat: 2}, {ID: "3", Seat: 3}, {ID: "4", Seat: 4}}
	a := []Assignment{{PlayerID: "0", Role: "atheist"}, {PlayerID: "1", Role: "chef"}, {PlayerID: "2", Role: "soldier"}, {PlayerID: "3", Role: "empath"}, {PlayerID: "4", Role: "knight"}}
	s, err := NewForScript("experimental", players, a, []string{"monk", "slayer", "undertaker"}, "")
	if err != nil {
		t.Fatal(err)
	}
	s.Phase, s.Day = "nominations", 1
	s.checkVictory()
	if s.Winner != "" {
		t.Fatal("Атеист завершил партию при отсутствии Демона")
	}
	applyOK(t, s, "st", true, Command{Kind: "expansion_resolve", Ability: "atheist", TargetID: "1", Text: "Необычная подсказка."})
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "storyteller_trial"})
	for _, id := range []string{"0", "1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "expansion_ability", Ability: "storyteller_vote"})
	}
	if s.Winner != "good" || len(s.Information["1"]) != 1 {
		t.Fatal("Особое ведение Атеиста или казнь Рассказчика не сработали")
	}
}

func TestExpansionPsychopath(t *testing.T) {
	s := expansionFixture("psychopath", "chef", "empath", "ojo", "soldier", "monk", "slayer")
	s.Phase = "day"
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "psychopath", TargetID: "4"})
	if s.player("4").Alive {
		t.Fatal("Психопат не убил публично выбранного игрока")
	}
	s.Phase = "execution"
	s.event("nomination", "1", "0", "")
	s.execute(s.player("0"))
	if !s.player("0").Alive || s.Contest == nil || s.Contest.Kind != "psychopath" {
		t.Fatal("Казнь произошла без розыгрыша")
	}
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "contest", Number: 0})
	applyOK(t, s, "1", false, Command{Kind: "expansion_ability", Ability: "contest", Number: 1})
	if s.player("0").Alive || s.Phase != "dusk" || s.Contest != nil {
		t.Fatal("Бумага номинатора должна победить камень Психопата")
	}
}

func TestExpansionBoomdandy(t *testing.T) {
	s := expansionFixture("boomdandy", "chef", "empath", "ojo", "soldier", "monk", "slayer")
	s.Phase = "execution"
	s.execute(s.player("0"))
	s = programCopy(s)
	if s.aliveCount() != 3 || !s.player("3").Alive || s.Contest == nil || s.Contest.Kind != "boomdandy" {
		t.Fatal("Взрыв должен оставить троих, включая Демона")
	}
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "contest", TargetID: "3"})
	if !AdvanceProgramTimer(s, s.Contest.ExpiresAt) || s.Winner != "good" {
		t.Fatal("Быстрый выбор не разрешил смерть Демона")
	}
}

func TestExpansionPolitician(t *testing.T) {
	s := expansionFixture("politician", "chef", "empath", "ojo", "soldier")
	attachProgram(s)
	s.Program.ModeratorID = "1"
	s.player("0").Alive = false
	s.finish("evil", "В живых осталось два игрока.")
	v := Project(s, "1", true)
	if v.Winner != "" || v.Result != nil || v.Grimoire != nil || !v.Contest.CanAct || len(v.Contest.Targets) != 5 || Project(s, "2", false).Contest.CanAct {
		t.Fatal("Решение модератора раскрыло скрытые данные")
	}
	programOK(t, s, "1", Command{Kind: "expansion_ability", Ability: "contest", TargetID: "0"})
	if s.Winner != "evil" || s.player("0").Alignment != "evil" {
		t.Fatal("Политик не присоединился к стороне победителя")
	}
}

func TestExpansionLilMonsta(t *testing.T) {
	players := []Player{{ID: "0", Seat: 0}, {ID: "1", Seat: 1}, {ID: "2", Seat: 2}, {ID: "3", Seat: 3}, {ID: "4", Seat: 4}}
	a := []Assignment{{PlayerID: "0", Role: "lilmonsta"}, {PlayerID: "1", Role: "chef"}, {PlayerID: "2", Role: "soldier"}, {PlayerID: "3", Role: "empath"}, {PlayerID: "4", Role: "poisoner"}}
	s, err := NewForScript("experimental", players, a, []string{"monk", "slayer", "undertaker"}, "")
	if err != nil || RoleType(s.player("0").Role) != "minion" {
		t.Fatal("При подготовке обычный Демон заменён Приспешником", err)
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	s.NightQueue = []NightStep{{"0", "lilmonsta"}, {"4", "lilmonsta"}}
	s.NightIndex = 0
	for range 2 {
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	}
	registered, side, err := s.registered(s.player("1"), Command{})
	if err != nil || registered != "lilmonsta" || side != "good" || s.player("1").Role != "chef" {
		t.Fatal("Носитель должен определяться Демоном и сохранять роль", registered, side, err)
	}
	s.Phase = "day"
	if err := s.kill(s.player("1"), "execution", false, ""); err != nil || s.Winner != "good" {
		t.Fatal("Смерть носителя завершает партию победой добра", err)
	}
}

func TestExpansionHermit(t *testing.T) {
	s := expansionFixture("hermit", "chef", "poisoner", "ojo", "empath", "monk")
	s.player("0").ShownRole = "soldier"
	nightAt(s, "0", "butler")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("0").MasterID != "1" || !s.expansionOutsiderNominationAllowed(s.player("0")) || s.expansionOutsiderWinner("good") != "evil" {
		t.Fatal("Отшельник потерял одну из независимых способностей")
	}
	if registered, _, err := s.registered(s.player("0"), Command{Registration: map[string]string{"0": "ojo"}}); err != nil || registered != "ojo" {
		t.Fatal("Не унаследована ложная регистрация Отшельника базовой игры")
	}
	s.player("0").PublicAlive = false
	s.player("0").Alive = false
	if s.expansionOutsiderWinner("good") != "evil" || Project(s, "0", false).Self.Role != "soldier" {
		t.Fatal("Смерть отключила пассивную способность или раскрыла роль")
	}
}
