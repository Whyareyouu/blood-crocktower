package game

import (
	"slices"
	"testing"
	"time"
)

func TestExpansionOgreChoosesFriendPrivately(t *testing.T) {
	s := snvFixture("ogre", "poisoner", "imp", "artist", "savant")
	s.Script = ""
	nightAt(s, "0", "ogre")
	s.Phase, s.Day = "first_night", 1
	s.player("0").Poisoned = true
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "ogre", Targets: []string{"0"}}, now); err == nil {
		t.Fatal("Огр выбрал себя")
	}
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "ogre", Targets: []string{"1"}}, now); err != nil {
		t.Fatal(err)
	}
	s = programCopy(s)
	if s.player("0").Alignment != "evil" || s.Expansion.Targets["ogre|0"] != "1" {
		t.Fatal("Отравленный Огр не принял сторону друга")
	}
	owner := Project(s, "0", false)
	if owner.Self.Alignment != "" || len(owner.Self.Information) != 0 || len(Project(s, "1", false).Self.Information) != 0 {
		t.Fatal("Сторона или результат выбора были раскрыты")
	}
}

func TestExpansionGolemNomination(t *testing.T) {
	for _, target := range []string{"1", "2"} {
		s := snvFixture("golem", "imp", "chef", "poisoner", "artist")
		s.Phase = "nominations"
		applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: target})
		applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
		if s.player(target).Alive != (target == "1") || s.Ballot == nil || s.Ballot.NomineeID != target {
			t.Fatal("Номинация Голема должна продолжиться после проверки смерти цели")
		}
		s = programCopy(s)
		s.Day++
		s.Phase, s.Ballot = "nominations", nil
		clear(s.Nominated)
		clear(s.Nominators)
		if err := Apply(s, "0", false, Command{Kind: "nominate", TargetID: "3"}); err == nil {
			t.Fatal("Голем повторно номинировал в другой день")
		}
	}
}

func TestExpansionHereticReversesVictoryAfterDeath(t *testing.T) {
	for _, impaired := range []bool{false, true} {
		s := snvFixture("heretic", "imp", "poisoner", "chef", "artist")
		s.player("0").Alive, s.player("0").PublicAlive = false, false
		s.player("0").Poisoned = impaired
		s.finish("good", "За столом не осталось живых Демонов.")
		if (s.Winner == "evil") == impaired || s.History[len(s.History)-1].Text != s.Winner {
			t.Fatal("Итог должен учитывать действующего Еретика после его смерти")
		}
	}
}

func TestExpansionSnitchSuppliesPrivateBluffs(t *testing.T) {
	for _, automatic := range []bool{false, true} {
		s := snvFixture("snitch", "poisoner", "witch", "imp", "chef", "sailor", "artist")
		s.Script = ""
		s.Bluffs = []string{"empath", "monk", "saint"}
		nightAt(s, "0", "snitch")
		s.Phase, s.Day = "first_night", 1
		if automatic {
			attachProgram(s)
			s.StartProgramTiming(time.Now())
		} else {
			applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
		}
		for _, id := range []string{"1", "2"} {
			infos := Project(s, id, false).Self.Information
			if len(infos) != 1 || infos[0].Role != "snitch" || len(infos[0].Bluffs) != 3 || slices.Contains(infos[0].Bluffs, "chef") {
				t.Fatal("Приспешник не получил свои три блефа", infos)
			}
		}
		for _, id := range []string{"0", "3", "4", "5", "6"} {
			if len(Project(s, id, false).Self.Information) != 0 {
				t.Fatal("Три блефа попали к другому игроку", id)
			}
		}
	}
}

func TestExpansionZealotVotesOnEachEligibleNomination(t *testing.T) {
	for _, live := range []int{4, 5} {
		s := snvFixture("zealot", "imp", "poisoner", "chef", "artist")
		s.Phase = "voting"
		s.player("4").Alive, s.player("4").PublicAlive = live == 5, live == 5
		for _, target := range []string{"1", "2"} {
			s.Ballot = &Ballot{NomineeID: target, Order: []string{"0", "1"}, Hands: map[string]bool{}, Counted: map[string]bool{}}
			applyOK(t, s, "st", true, Command{Kind: "count_vote"})
			if s.Ballot.Counted["0"] != (live == 5) || s.Ballot.Votes != live-4 {
				t.Fatal("Неверно применён обязательный голос Фанатика", live)
			}
		}
	}
}

func TestExpansionDamselSharesOneMinionGuess(t *testing.T) {
	s := snvFixture("damsel", "poisoner", "witch", "imp", "artist", "savant", "chef")
	s.Script = "experimental"
	nightAt(s, "0", "damsel")
	s.Phase = "first_night"
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if role := Project(s, "1", false).Self.DayAbility; role != "damsel" {
		t.Fatal("Приспешник не получил приватное уведомление и возможность сделать догадку", role)
	}
	if own := Project(s, "3", false).Self; own.DayAbility == "damsel" || len(own.Information) > 0 {
		t.Fatal("Способность раскрыта Демону")
	}
	guess := Command{Kind: "expansion_ability", Ability: "damsel", TargetID: "0"}
	applyOK(t, s, "3", false, guess)
	if s.Winner != "" {
		t.Fatal("Догадка Демона сработала")
	}
	correct := programCopy(s)
	applyOK(t, correct, "1", false, guess)
	if correct.Winner != "evil" {
		t.Fatal("Верная догадка Приспешника не завершила игру")
	}
	wrong := guess
	wrong.TargetID = "4"
	applyOK(t, s, "1", false, wrong)
	s = programCopy(s)
	applyOK(t, s, "2", false, guess)
	if s.Winner != "" || !s.Expansion.Used["damsel-guess"] {
		t.Fatal("Приспешники смогли повторить общую догадку")
	}
}

func TestExpansionPuzzlemasterRemembersDrunkAndPrivateGuess(t *testing.T) {
	s := snvFixture("puzzlemaster", "chef", "artist", "imp", "witch")
	s.Script = "experimental"
	s.Phase, s.Day = "first_night", 1
	s.NightQueue = []NightStep{{"0", "puzzlemaster"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.healthy(s.player("1")) || !s.healthy(s.player("2")) {
		t.Fatal("Опьянение Головоломщика применено не к выбранному игроку")
	}
	dead := programCopy(s)
	dead.player("0").Alive, dead.player("0").PublicAlive = false, false
	if dead.healthy(dead.player("1")) {
		t.Fatal("Опьянение пропало после смерти Головоломщика")
	}
	s.Phase = "day"
	guess := Command{Kind: "expansion_ability", Ability: "puzzlemaster", TargetID: "1"}
	applyOK(t, s, "0", false, guess)
	answer := Command{Kind: "expansion_resolve", Ability: "puzzlemaster", PlayerID: "0", TargetID: "3"}
	if err := Apply(s, "0", false, answer); err == nil {
		t.Fatal("Игрок разрешил собственную догадку как Рассказчик")
	}
	applyOK(t, s, "st", true, answer)
	infos := Project(s, "0", false).Self.Information
	if len(infos) != 1 || !slices.Equal(infos[0].Targets, []string{"3"}) || len(Project(s, "1", false).Self.Information) != 0 {
		t.Fatal("Неверная или раскрытая подсказка Головоломщика")
	}
	if err := Apply(s, "0", false, guess); err == nil {
		t.Fatal("Догадку Головоломщика можно повторить")
	}
}
