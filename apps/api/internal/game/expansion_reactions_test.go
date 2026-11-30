package game

import (
	"slices"
	"testing"
	"time"
)

func TestExpansionWidow(t *testing.T) {
	s := expansionFixture("widow", "chef", "empath", "knight", "ojo")
	s.Day, s.Phase = 1, "first_night"
	s.NightQueue = []NightStep{{"0", "widow"}}
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if view := Project(s, "0", true); view.Grimoire != nil || len(view.Self.Information[0].Grimoire) != 5 {
		t.Fatal("Вдова должна видеть собственный снимок Гримуара")
	}
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "widow", Targets: []string{"1"}}, now); err != nil {
		t.Fatal(err)
	}
	if s.healthy(s.player("1")) {
		t.Fatal("Выбранный игрок не отравлен")
	}
	alerts := 0
	for _, p := range s.Players[1:] {
		for _, info := range Project(s, p.ID, false).Self.Information {
			if info.Role == "widow" {
				if p.Alignment != "good" || len(info.Grimoire) != 0 {
					t.Fatal("Снимок или оповещение раскрыты чужой стороне")
				}
				alerts++
			}
		}
	}
	if alerts != 1 {
		t.Fatal("О Вдове узнаёт один добрый игрок", alerts)
	}
}

func TestExpansionXaan(t *testing.T) {
	s := expansionFixture("xaan", "chef", "soldier", "damsel", "butler", "ojo")
	s.expansionMinionSetup()
	s.Day = 2
	s.NightQueue = []NightStep{{"0", "xaan"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.healthy(s.player("1")) || s.healthy(s.player("2")) || !s.healthy(s.player("3")) || !s.healthy(s.player("5")) {
		t.Fatal("Ксаан должен отравить Горожан в ночь по числу Изгоев")
	}
	s.bmrRolloverDay()
	if !s.healthy(s.player("1")) {
		t.Fatal("Отравление Ксаана не закончилось в сумерках")
	}
}

func TestExpansionWraith(t *testing.T) {
	s := expansionFixture("wraith", "poisoner", "chef", "ojo", "soldier")
	nightAt(s, "1", "poisoner")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	info := Project(s, "0", false).Self.Information
	if len(info) != 1 || !slices.Equal(info[0].Targets, []string{"1"}) || info[0].LearnedRole != "" || len(Project(s, "4", false).Self.Information) != 0 {
		t.Fatal("Призраку положен адресный факт пробуждения без цели")
	}
}

func TestExpansionFearmonger(t *testing.T) {
	s := expansionFixture("fearmonger", "chef", "soldier", "empath", "ojo")
	nightAt(s, "0", "fearmonger")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	s.beginDawn()
	s.beginDay()
	if len(s.History) != 1 || s.History[0].PlayerID != "" || s.History[0].TargetID != "" {
		t.Fatal("Публичное объявление Страшилы раскрыло личности")
	}
	s.event("nomination", "0", "1", "")
	s.Phase = "execution"
	s.execute(s.player("1"))
	if s.Winner != "evil" {
		t.Fatal("Казнь выдвинутой Страшилой цели не завершила игру")
	}
}

func TestExpansionGoblin(t *testing.T) {
	for _, actual := range []string{"goblin", "poisoner"} {
		s := expansionFixture(actual, "chef", "soldier", "empath", "ojo")
		s.Phase = "nominations"
		applyOK(t, s, "1", false, Command{Kind: "nominate", TargetID: "0"})
		if ability := Project(s, "0", false).Self.DayAbility; ability != "goblin" {
			t.Fatal("Доступность заявления Гоблина раскрыла настоящую роль")
		}
		applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "goblin"})
		s.Phase = "execution"
		s.execute(s.player("0"))
		if (s.Winner == "evil") != (actual == "goblin") {
			t.Fatal("Казнь после заявления неверно определила исход")
		}
	}
}

func TestExpansionVizier(t *testing.T) {
	s := expansionFixture("vizier", "chef", "soldier", "empath", "ojo")
	s.Phase = "day"
	if err := s.kill(s.player("0"), "execution", false, ""); err != nil || !s.player("0").Alive {
		t.Fatal("Дневная защита Визиря не сработала", err)
	}
	s.Phase = "nominations"
	s.event("vote", "1", "2", "")
	s.History[len(s.History)-1].Yes = true
	s.event("ballot", "1", "2", "")
	if ability := Project(s, "0", false).Self.DayAbility; ability != "vizier" {
		t.Fatal("Визирю недоступно окно после голосования")
	}
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "vizier"})
	if s.player("2").Alive || s.Phase != "dusk" {
		t.Fatal("Голос доброго игрока не позволил Визирю утвердить казнь")
	}
}

func TestExpansionKing(t *testing.T) {
	s := expansionFixture("king", "chef", "soldier", "poisoner", "ojo", "empath")
	s.Phase = "first_night"
	s.NightQueue = []NightStep{{"0", "king"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if len(s.Information["4"]) != 1 || len(s.Information["0"]) != 0 {
		t.Fatal("Король раскрывается Демону в первую ночь")
	}
	s.Phase, s.NightIndex = "night", 0
	for _, id := range []string{"2", "3", "5"} {
		s.player(id).Alive = false
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if learned := s.Information["0"][0]; learned.LearnedRole != "chef" || len(learned.Targets) != 0 {
		t.Fatal("Король узнаёт только роль живого игрока", learned)
	}
}

func TestExpansionChoirboy(t *testing.T) {
	s := expansionFixture("king", "choirboy", "chef", "poisoner", "ojo")
	nightAt(s, "4", "ojo")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "king"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}})
	if len(s.Information["1"]) != 1 || !slices.Equal(s.Information["1"][0].Targets, []string{"4"}) {
		t.Fatal("Хорист не узнал Демона после смерти Короля")
	}
}

func TestExpansionFarmer(t *testing.T) {
	s := expansionFixture("farmer", "chef", "soldier", "poisoner", "ojo")
	nightAt(s, "4", "ojo")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "farmer"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("0").Alive || s.player("1").Role != "farmer" || s.player("1").Alignment != "good" {
		t.Fatal("Способность Фермера не передана живому доброму")
	}
}

func TestExpansionHighPriestess(t *testing.T) {
	s := expansionFixture("highpriestess", "chef", "soldier", "poisoner", "ojo")
	nightAt(s, "0", "highpriestess")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if info := s.Information["0"]; len(info) != 1 || !slices.Equal(info[0].Targets, []string{"1"}) || len(s.Information["1"]) != 0 {
		t.Fatal("Выбор ведущего не показан приватно")
	}
}

func TestExpansionBalloonist(t *testing.T) {
	s := expansionFixture("balloonist", "chef", "soldier", "poisoner", "ojo")
	nightAt(s, "0", "balloonist")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	s.NightIndex = 0
	if err := Apply(s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}}); err == nil {
		t.Fatal("Аэронавт получил подсказку прежнего типа")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	if len(s.Information["0"]) != 2 || s.Information["0"][1].LearnedRole != "" {
		t.Fatal("Аэронавт узнаёт игрока без типа роли")
	}
}

func TestExpansionPoppyGrower(t *testing.T) {
	s := expansionFixture("poppygrower", "chef", "soldier", "poisoner", "ojo")
	nightAt(s, "4", "demoninfo")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if len(s.Information["4"]) != 0 {
		t.Fatal("Живой Дурманщик пропустил знакомство зла")
	}
	s.Phase = "day"
	if err := s.kill(s.player("0"), "execution", false, ""); err != nil {
		t.Fatal(err)
	}
	s.beginNight()
	if !slices.Contains(s.NightQueue, NightStep{"4", "demoninfo"}) {
		t.Fatal("Знакомство не отложено до следующей ночи")
	}
}

func TestExpansionMagician(t *testing.T) {
	s := expansionFixture("magician", "chef", "soldier", "poisoner", "ojo")
	s.NightQueue = []NightStep{{"3", "minioninfo"}, {"4", "demoninfo"}}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if !slices.Contains(s.Information["3"][0].Targets, "0") || !slices.Contains(s.Information["4"][0].Targets, "0") || len(s.Information["0"]) != 0 {
		t.Fatal("Фокусник не участвовал в двух ложных знакомствах")
	}
}

func TestExpansionBountyHunter(t *testing.T) {
	s := expansionFixture("bountyhunter", "chef", "soldier", "poisoner", "ojo")
	s.expansionBountySetup()
	if s.player("1").Alignment != "evil" {
		t.Fatal("Подготовка не изменила сторону Горожанина")
	}
	nightAt(s, "0", "bountyhunter")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	s.player("1").Alive = false
	s.NightIndex = 0
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	if len(s.Information["0"]) != 2 || !slices.Equal(s.Information["0"][1].Targets, []string{"3"}) {
		t.Fatal("Охотник не получил новую цель после смерти первой")
	}
}

func TestExpansionOrganGrinder(t *testing.T) {
	s := expansionFixture("organgrinder", "chef", "soldier", "poisoner", "ojo")
	s.Phase = "nominations"
	applyOK(t, s, "1", false, Command{Kind: "nominate", TargetID: "2"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	applyOK(t, s, "1", false, Command{Kind: "vote", Yes: true})
	applyOK(t, s, "3", false, Command{Kind: "vote", Yes: true})
	v := Project(s, "1", false)
	if !v.SecretVoting || len(v.Ballot.Hands) != 1 || !v.Ballot.Hands["1"] || v.Ballot.Hands["3"] {
		t.Fatal("Открыты чужие руки", v.Ballot)
	}
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	v = Project(s, "0", false)
	for _, event := range v.History {
		if event.Kind == "vote" || event.Kind == "ballot" && event.Number != 0 {
			t.Fatal("История раскрыла тайное голосование", event)
		}
	}
	s.beginNight()
	s.NightQueue = []NightStep{{"0", "organgrinder"}}
	applyOK(t, s, "0", false, Command{Kind: "night_choice", Ability: "organgrinder", Yes: true})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.healthy(s.player("0")) {
		t.Fatal("Ночной выбор не сделал Шарманщика пьяным")
	}
	s.beginDay()
	s.expansionStartVoting()
	if Project(s, "1", false).SecretVoting {
		t.Fatal("Пьяный Шарманщик скрыл голосование")
	}
}

func TestExpansionCultLeader(t *testing.T) {
	s := expansionFixture("cultleader", "poisoner", "chef", "ojo", "soldier")
	nightAt(s, "0", "cultleader")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", TargetID: "1"})
	if s.player("0").Alignment != "evil" {
		t.Fatal("Лидер не получил сторону выбранного соседа")
	}
	s.Phase = "day"
	applyOK(t, s, "0", false, Command{Kind: "expansion_ability", Ability: "cultleader"})
	applyOK(t, s, "2", false, Command{Kind: "expansion_ability", Ability: "cult_join"})
	if s.Winner != "" {
		t.Fatal("Культ принят без последнего доброго игрока")
	}
	applyOK(t, s, "4", false, Command{Kind: "expansion_ability", Ability: "cult_join"})
	if s.Winner != "evil" {
		t.Fatal("Культ не дал победу стороне лидера")
	}
}

func TestExpansionWizard(t *testing.T) {
	s := expansionFixture("wizard", "chef", "soldier", "empath", "ojo")
	s.Phase = "day"
	attachProgram(s)
	seedProgram(t, s, func() bool { return s.rng("wizard|0").IntN(2) == 0 })
	programOK(t, s, "0", Command{Kind: "expansion_ability", Ability: "wizard", QuestionID: "night_protection", TargetID: "1"})
	if s.healthy(s.player("0")) || len(s.Information["0"]) != 1 || len(s.Information["1"]) != 0 {
		t.Fatal("Желание без цены или с раскрытой приватной информацией")
	}
	s.beginNight()
	if err := s.kill(s.player("1"), "demon", false, ""); err != nil || !s.player("1").Alive {
		t.Fatal("Исполненное желание не защитило цель", err)
	}
}
