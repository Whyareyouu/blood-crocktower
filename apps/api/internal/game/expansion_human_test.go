package game

import (
	"slices"
	"testing"
)

func TestExpansionYaggababble(t *testing.T) {
	s := expansionFixture("yaggababble", "chef", "soldier", "poisoner", "empath")
	s.Day, s.Phase = 1, "first_night"
	s.NightQueue = []NightStep{{"0", "yaggababble"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Text: "Сова считает тени"})
	if len(s.Information["1"]) != 0 || s.Information["0"][0].Text != "Сова считает тени" {
		t.Fatal("Фраза не выдана приватно")
	}
	s.Phase = "day"
	if s.RecordPublicRoleMessage("1", "Сова считает тени.") || !s.RecordPublicRoleMessage("0", "Сова считает тени.") {
		t.Fatal("Общий чат не отфильтровал говорящего")
	}
	s.Day, s.Phase, s.NightIndex = 2, "night", 0
	if err := Apply(s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1", "4"}}); err == nil {
		t.Fatal("Ягатрёп получил лишнюю смерть от чужого заявления")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("1").Alive || !s.player("4").Alive {
		t.Fatal("Фраза Ягатрёпа не применена")
	}
}

func TestExpansionMezepheles(t *testing.T) {
	s := expansionFixture("mezepheles", "chef", "soldier", "ojo", "empath")
	s.Day, s.Phase = 1, "first_night"
	s.NightQueue = []NightStep{{"0", "mezepheles"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Text: "карусель"})
	s.Phase = "day"
	applyOK(t, s, "1", false, Command{Kind: "claim", Text: "Карусель!"})
	applyOK(t, s, "2", false, Command{Kind: "claim", Text: "Карусель!"})
	if s.player("1").Alignment != "good" {
		t.Fatal("Переход произошёл раньше ночи")
	}
	s.Day, s.Phase, s.NightIndex = 2, "night", 0
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.player("1").Alignment != "evil" || s.player("2").Alignment != "good" {
		t.Fatal("Слово применено не к первому доброму говорящему")
	}
}

func TestExpansionHarpy(t *testing.T) {
	s := expansionFixture("harpy", "chef", "soldier", "ojo", "empath")
	nightAt(s, "0", "harpy")
	applyOK(t, s, "0", false, Command{Kind: "night_choice", Ability: "harpy", Targets: []string{"1", "2"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if len(s.Information["1"]) != 1 || !slices.Equal(s.Information["1"][0].Targets, []string{"2"}) || len(s.Information["2"]) != 0 {
		t.Fatal("Требование Гарпии выдано чужому игроку")
	}
	s.Phase = "day"
	action := Command{Kind: "expansion_resolve", Ability: "harpy", PlayerID: "0", Targets: []string{"1"}}
	if err := Apply(s, "0", false, action); err == nil {
		t.Fatal("Гарпия смогла принять закрытое решение")
	}
	applyOK(t, s, "st", true, action)
	if s.player("1").Alive || !s.player("2").Alive {
		t.Fatal("К жертвам применено неверное решение ведущего")
	}
}

func TestExpansionPixie(t *testing.T) {
	s := expansionFixture("pixie", "monk", "soldier", "ojo", "poisoner", "empath")
	nightAt(s, "0", "pixie")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if learned := s.Information["0"][0]; learned.LearnedRole != "monk" || len(learned.Targets) != 0 {
		t.Fatal("Пикси узнаёт только роль")
	}
	s.Phase = "day"
	if err := s.kill(s.player("1"), "execution", false, ""); err != nil {
		t.Fatal(err)
	}
	applyOK(t, s, "st", true, Command{Kind: "expansion_resolve", Ability: "pixie", PlayerID: "0", Yes: true})
	s.beginNight()
	if s.player("0").Role != "pixie" || !slices.Contains(s.NightQueue, NightStep{"0", "monk"}) {
		t.Fatal("Способность не передана Пикси")
	}
}

func TestExpansionLycanthrope(t *testing.T) {
	s := expansionFixture("lycanthrope", "chef", "soldier", "ojo", "poisoner", "empath")
	s.expansionLycanthropeSetup()
	registered := s.player(s.Expansion.Targets["lycanthrope-register"])
	if _, side, _ := s.registered(registered, Command{}); side != "evil" || registered.Alignment != "good" {
		t.Fatal("Ложная регистрация изменила или раскрыла фактическую сторону")
	}
	s.NightQueue = []NightStep{{"0", "lycanthrope"}, {"3", "ojo"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "empath"})
	if s.player("1").Alive || !s.player("5").Alive {
		t.Fatal("Ночное убийство Демона не подавлено после удара Оборотня")
	}
}

func TestExpansionHuntsman(t *testing.T) {
	s := expansionFixture("huntsman", "damsel", "soldier", "ojo", "poisoner", "empath")
	nightAt(s, "0", "huntsman")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}, Role: "chef"})
	if s.player("1").Role != "chef" || s.player("1").Alignment != "good" || !s.Expansion.Used["huntsman|0"] {
		t.Fatal("Егерь не превратил Дамочку в Горожанина")
	}
}

func TestExpansionBanshee(t *testing.T) {
	s := expansionFixture("banshee", "chef", "soldier", "ojo", "poisoner", "empath")
	s.player("0").GhostVote = false
	if err := s.kill(s.player("0"), "demon", false, ""); err != nil {
		t.Fatal(err)
	}
	if Project(s, "0", false).Self.BansheeActivated {
		t.Fatal("Активация объявлена ночью")
	}
	s.beginDay()
	if !Project(s, "0", false).Self.BansheeActivated {
		t.Fatal("Активация не объявлена на рассвете")
	}
	for _, target := range []string{"1", "2"} {
		s.Phase = "nominations"
		applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: target})
		applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
		applyOK(t, s, "0", false, Command{Kind: "vote", Yes: true})
		for s.Ballot != nil {
			applyOK(t, s, "st", true, Command{Kind: "count_vote"})
		}
		if last := s.History[len(s.History)-1]; last.Kind != "ballot" || last.Number != 2 {
			t.Fatal("Голос Банши не получил двойной вес", last)
		}
	}
	if err := Apply(s, "0", false, Command{Kind: "nominate", TargetID: "4"}); err == nil {
		t.Fatal("Третья номинация принята")
	}
}
