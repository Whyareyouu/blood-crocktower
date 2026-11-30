package game

import (
	"fmt"
	"testing"
)

func bmrFixture(roles ...string) *State {
	s := &State{Script: "bad_moon_rising", Phase: "night", Day: 2, Choices: map[string]Command{}, Information: map[string][]Information{}, Nominated: map[string]bool{}, Nominators: map[string]bool{}}
	for len(roles) < 7 {
		roles = append(roles, "chef")
	}
	roles = append(roles, "po")
	for i, role := range roles {
		s.Players = append(s.Players, Player{ID: fmt.Sprint(i), Name: fmt.Sprint(i), Seat: i, Role: role, ShownRole: role, Alignment: alignment(role), Alive: true, PublicAlive: true, GhostVote: true})
	}
	return s
}
func bmrResolve(t *testing.T, s *State, id, role string, c Command) {
	t.Helper()
	handled, err := s.bmrNight(s.player(id), role, c)
	if !handled || err != nil {
		t.Fatalf("%s: handled=%v error=%v", role, handled, err)
	}
}
func TestBMRRoles(t *testing.T) {
	t.Run("grandmother", func(t *testing.T) {
		s := bmrFixture("grandmother", "chambermaid")
		bmrResolve(t, s, "0", "grandmother", Command{Targets: []string{"1"}})
		if s.Information["0"][0].LearnedRole != "chambermaid" {
			t.Fatal("role info missing")
		}
		_ = s.kill(s.player("1"), "demon", false, "")
		if s.player("0").Alive {
			t.Fatal("grandmother survived grandchild demon death")
		}
	})
	t.Run("sailor", func(t *testing.T) {
		s := bmrFixture("sailor", "chambermaid")
		bmrResolve(t, s, "0", "sailor", Command{Targets: []string{"1"}, TargetID: "1"})
		if s.healthy(s.player("1")) {
			t.Fatal("target sober")
		}
		_ = s.kill(s.player("0"), "execution", false, "")
		if !s.player("0").Alive {
			t.Fatal("sober sailor died")
		}
		s.player("0").Poisoned = true
		_ = s.kill(s.player("0"), "execution", false, "")
		if s.player("0").Alive {
			t.Fatal("poisoned sailor survived")
		}
	})
	t.Run("chambermaid", func(t *testing.T) {
		s := bmrFixture("chambermaid", "sailor", "fool")
		s.bmrRecordWake(s.player("1"), "sailor")
		s.bmrRecordWake(s.player("2"), "minioninfo")
		bmrResolve(t, s, "0", "chambermaid", Command{Targets: []string{"1", "2"}})
		if *s.Information["0"][0].Number != 1 {
			t.Fatal("setup awakening counted")
		}
	})
	t.Run("courtier", func(t *testing.T) {
		s := bmrFixture("courtier")
		bmrResolve(t, s, "0", "courtier", Command{Yes: true, Role: "po"})
		if s.healthy(s.player("7")) {
			t.Fatal("demon not drunk")
		}
		for day := 2; day < 4; day++ {
			s.Day = day
			_ = s.bmrDusk()
			if s.healthy(s.player("7")) {
				t.Fatal("courtier effect ended early")
			}
		}
		s.Day = 4
		_ = s.bmrDusk()
		if !s.healthy(s.player("7")) {
			t.Fatal("courtier effect lasted too long")
		}
	})
	t.Run("exorcist", func(t *testing.T) {
		s := bmrFixture("exorcist")
		bmrResolve(t, s, "0", "exorcist", Command{Targets: []string{"7"}})
		bmrResolve(t, s, "7", "po", Command{})
		if s.bmr().PoCharged["7"] {
			t.Fatal("exorcised Po charged")
		}
		if len(s.Information["7"]) != 1 {
			t.Fatal("demon did not learn exorcist")
		}
		_, err := s.bmrNight(s.player("0"), "exorcist", Command{Targets: []string{"7"}})
		if err == nil {
			t.Fatal("consecutive same choice allowed")
		}
	})
	t.Run("innkeeper", func(t *testing.T) {
		s := bmrFixture("innkeeper", "chambermaid", "fool")
		bmrResolve(t, s, "0", "innkeeper", Command{Targets: []string{"1", "2"}, TargetID: "1"})
		_ = s.kill(s.player("1"), "demon", false, "")
		if !s.player("1").Alive {
			t.Fatal("protected drunk player died")
		}
		s.bmrDawn()
		_ = s.kill(s.player("1"), "tinker", false, "")
		if s.player("1").Alive {
			t.Fatal("night protection persisted to day")
		}
	})
	t.Run("gambler", func(t *testing.T) {
		s := bmrFixture("gambler", "sailor")
		bmrResolve(t, s, "0", "gambler", Command{Targets: []string{"1"}, Role: "sailor"})
		if !s.player("0").Alive {
			t.Fatal("correct guess killed gambler")
		}
		bmrResolve(t, s, "0", "gambler", Command{Targets: []string{"1"}, Role: "fool"})
		if s.player("0").Alive {
			t.Fatal("incorrect guess spared gambler")
		}
	})
	t.Run("gossip", func(t *testing.T) {
		s := bmrFixture("gossip", "chambermaid")
		s.Phase = "day"
		_, err := s.bmrCommand(s.player("0"), false, Command{Kind: "gossip", Text: "Сегодня день."})
		if err != nil {
			t.Fatal(err)
		}
		s.Phase = "night"
		bmrResolve(t, s, "0", "gossip", Command{Yes: true, Targets: []string{"1"}})
		if s.player("1").Alive {
			t.Fatal("true statement had no death")
		}
	})
	t.Run("professor", func(t *testing.T) {
		s := bmrFixture("professor", "fool")
		s.player("1").Alive = false
		s.player("1").PublicAlive = false
		s.bmr().Used["1"] = true
		bmrResolve(t, s, "0", "professor", Command{Yes: true, Targets: []string{"1"}})
		if !s.player("1").Alive || s.bmr().Used["1"] {
			t.Fatal("resurrection did not restore ability")
		}
		if !s.bmr().Used["0"] {
			t.Fatal("professor ability not spent")
		}
	})
	t.Run("minstrel", func(t *testing.T) {
		s := bmrFixture("minstrel", "assassin")
		s.Phase = "execution"
		_ = s.kill(s.player("1"), "execution", false, "")
		if s.healthy(s.player("7")) || !s.healthy(s.player("0")) {
			t.Fatal("minstrel drunkenness targets wrong")
		}
		_ = s.bmrDusk()
		s.Day++
		if s.healthy(s.player("7")) {
			t.Fatal("minstrel expired too soon")
		}
		_ = s.bmrDusk()
		if !s.healthy(s.player("7")) {
			t.Fatal("minstrel expired too late")
		}
	})
	t.Run("tealady", func(t *testing.T) {
		s := bmrFixture("fool", "tealady", "chambermaid")
		_ = s.kill(s.player("0"), "demon", false, "")
		if !s.player("0").Alive || s.bmr().Used["0"] {
			t.Fatal("tea protection failed or consumed Fool")
		}
		s.player("2").Alignment = "evil"
		_ = s.kill(s.player("0"), "demon", false, "")
		if !s.player("0").Alive || !s.bmr().Used["0"] {
			t.Fatal("tea protection ignored evil neighbor")
		}
	})
	t.Run("pacifist", func(t *testing.T) {
		s := bmrFixture("pacifist", "chambermaid")
		s.Phase = "day"
		_, err := s.bmrCommand(nil, true, Command{Kind: "bmr_resolve", Role: "pacifist", PlayerID: "1", Yes: true})
		if err != nil {
			t.Fatal(err)
		}
		s.execute(s.player("1"))
		if !s.player("1").Alive || s.ExecutedID != "1" {
			t.Fatal("pacifist must prevent death without cancelling execution")
		}
	})
	t.Run("fool", func(t *testing.T) {
		s := bmrFixture("fool")
		_ = s.kill(s.player("0"), "demon", false, "")
		if !s.player("0").Alive {
			t.Fatal("first death not prevented")
		}
		_ = s.kill(s.player("0"), "demon", false, "")
		if s.player("0").Alive {
			t.Fatal("second death prevented")
		}
	})
	t.Run("goon", func(t *testing.T) {
		s := bmrFixture("goon", "assassin")
		s.bmrChoose(s.player("7"), s.player("0"))
		if s.player("0").Alignment != "evil" || s.healthy(s.player("7")) {
			t.Fatal("goon did not convert and intoxicate")
		}
		s.bmrChoose(s.player("1"), s.player("0"))
		if !s.healthy(s.player("1")) {
			t.Fatal("goon triggered twice")
		}
	})
	t.Run("lunatic", func(t *testing.T) {
		s := bmrFixture("lunatic", "chambermaid")
		s.player("0").ShownRole = "po"
		bmrResolve(t, s, "0", "lunatic", Command{Targets: []string{"1"}})
		if !s.player("1").Alive {
			t.Fatal("lunatic killed")
		}
		if len(s.Information["7"]) != 1 || s.Information["7"][0].Targets[1] != "1" {
			t.Fatal("demon did not learn choice")
		}
	})
	t.Run("tinker", func(t *testing.T) {
		s := bmrFixture("tinker")
		_, err := s.bmrCommand(nil, true, Command{Kind: "bmr_resolve", Role: "tinker", PlayerID: "0"})
		if err != nil || s.player("0").Alive {
			t.Fatal("tinker did not die")
		}
	})
	t.Run("moonchild", func(t *testing.T) {
		s := bmrFixture("moonchild", "chambermaid")
		s.Phase = "execution"
		_ = s.kill(s.player("0"), "execution", false, "")
		s.Phase = "day"
		_, err := s.bmrCommand(s.player("0"), false, Command{Kind: "moonchild", TargetID: "1"})
		if err != nil {
			t.Fatal(err)
		}
		s.player("1").Alignment = "evil"
		s.Phase = "night"
		bmrResolve(t, s, "0", "moonchild", Command{})
		if s.player("1").Alive {
			t.Fatal("choice-time good alignment not remembered")
		}
	})
	t.Run("godfather", func(t *testing.T) {
		s := bmrFixture("godfather", "tinker", "chambermaid")
		s.Phase = "first_night"
		bmrResolve(t, s, "0", "godfather", Command{})
		if len(s.Information["0"]) != 1 {
			t.Fatal("outsider info missing")
		}
		s.Phase = "day"
		_ = s.kill(s.player("1"), "tinker", false, "")
		_ = s.bmrDusk()
		s.Day++
		s.Phase = "night"
		bmrResolve(t, s, "0", "godfather", Command{Targets: []string{"2"}})
		if s.player("2").Alive {
			t.Fatal("godfather did not kill after outsider death")
		}
	})
	t.Run("devilsadvocate", func(t *testing.T) {
		s := bmrFixture("devilsadvocate", "chambermaid")
		bmrResolve(t, s, "0", "devilsadvocate", Command{Targets: []string{"1"}})
		s.Phase = "execution"
		s.execute(s.player("1"))
		if !s.player("1").Alive {
			t.Fatal("advocate protection failed")
		}
	})
	t.Run("assassin", func(t *testing.T) {
		s := bmrFixture("assassin", "sailor")
		bmrResolve(t, s, "0", "assassin", Command{Yes: true, Targets: []string{"1"}})
		if s.player("1").Alive {
			t.Fatal("assassin did not override invulnerability")
		}
	})
	t.Run("mastermind", func(t *testing.T) {
		s := bmrFixture("mastermind", "sailor")
		s.Phase = "execution"
		s.execute(s.player("7"))
		if s.Winner != "" || s.bmr().MastermindDay != 3 {
			t.Fatal("mastermind did not extend game")
		}
		s.Day = 3
		s.execute(s.player("1"))
		if s.Winner != "evil" || !s.player("1").Alive {
			t.Fatal("mastermind must use execution alignment even when protected")
		}
	})
	t.Run("zombuul", func(t *testing.T) {
		s := bmrFixture("chambermaid")
		s.player("7").Role = "zombuul"
		s.player("7").ShownRole = "zombuul"
		s.Phase = "execution"
		s.execute(s.player("7"))
		if !s.player("7").Alive || s.player("7").PublicAlive || s.Winner != "" {
			t.Fatal("zombuul first death incorrect")
		}
		s.execute(s.player("7"))
		if s.player("7").Alive || s.Winner != "good" {
			t.Fatal("zombuul second death incorrect")
		}
	})
	t.Run("pukka", func(t *testing.T) {
		s := bmrFixture("chambermaid", "fool", "sailor")
		s.player("7").Role = "pukka"
		bmrResolve(t, s, "7", "pukka", Command{Targets: []string{"1"}})
		if s.healthy(s.player("1")) {
			t.Fatal("pukka did not poison immediately")
		}
		bmrResolve(t, s, "7", "pukka", Command{Targets: []string{"2"}})
		if s.player("1").Alive || !s.healthy(s.player("1")) || s.healthy(s.player("2")) {
			t.Fatal("pukka poison/death ordering incorrect")
		}
	})
	t.Run("shabaloth", func(t *testing.T) {
		s := bmrFixture("chambermaid", "pacifist", "gambler")
		s.player("7").Role = "shabaloth"
		bmrResolve(t, s, "7", "shabaloth", Command{Targets: []string{"0", "1"}})
		if s.player("0").Alive || s.player("1").Alive {
			t.Fatal("two attacks missing")
		}
		bmrResolve(t, s, "7", "shabaloth", Command{Targets: []string{"2", "3"}, TargetID: "0"})
		if !s.player("0").Alive {
			t.Fatal("regurgitation missing")
		}
	})
	t.Run("po", func(t *testing.T) {
		s := bmrFixture("chambermaid", "pacifist", "gambler")
		bmrResolve(t, s, "7", "po", Command{})
		if !s.bmr().PoCharged["7"] {
			t.Fatal("Po did not charge")
		}
		bmrResolve(t, s, "7", "po", Command{Targets: []string{"0", "1", "2"}})
		if s.player("0").Alive || s.player("1").Alive || s.player("2").Alive || s.bmr().PoCharged["7"] {
			t.Fatal("Po triple attack missing")
		}
	})
}
func TestBMRGoonStopsLaterAttacks(t *testing.T) {
	s := bmrFixture("chambermaid", "goon", "pacifist")
	s.bmr().PoCharged["7"] = true
	bmrResolve(t, s, "7", "po", Command{Targets: []string{"0", "1", "2"}})
	if s.player("0").Alive || !s.player("1").Alive || !s.player("2").Alive || s.player("1").Alignment != "evil" {
		t.Fatal("ordered Goon consequences incorrect")
	}
}
func TestBMRNightQueueSkipsSpentAndPassiveRoles(t *testing.T) {
	s := bmrFixture("courtier", "assassin", "grandmother", "tinker", "godfather", "chambermaid")
	s.bmr().Used["0"] = true
	s.bmr().Used["1"] = true
	s.bmr().Grandchildren["2"] = "5"
	s.buildNight(false)
	for _, step := range s.NightQueue {
		if step.Role == "courtier" || step.Role == "assassin" || step.Role == "grandmother" || step.Role == "tinker" || step.Role == "godfather" {
			t.Fatalf("unexpected step %+v", step)
		}
	}
}
func TestBMRInnkeeperSelfDrunkLosesProtection(t *testing.T) {
	s := bmrFixture("innkeeper", "chambermaid")
	bmrResolve(t, s, "0", "innkeeper", Command{Targets: []string{"0", "1"}, TargetID: "0"})
	_ = s.kill(s.player("1"), "demon", false, "")
	if s.player("1").Alive {
		t.Fatal("self-drunk Innkeeper protected target")
	}
}

func TestBMRCourtierSourceSuppressionAndRecovery(t *testing.T) {
	s := bmrFixture("courtier", "sailor")
	bmrResolve(t, s, "0", "courtier", Command{Yes: true, Role: "po"})
	if s.healthy(s.player("7")) {
		t.Fatal("courtier did not intoxicate demon")
	}
	s.bmrEffect(s.player("1"), "0", "drunk", s.Day)
	if !s.healthy(s.player("7")) {
		t.Fatal("drunk courtier continued intoxication")
	}
	_ = s.bmrDusk()
	s.Day++
	if s.healthy(s.player("7")) {
		t.Fatal("courtier did not resume intoxication after sobering")
	}
}
func TestBMRPukkaExorcismStillResolvesPreviousVictim(t *testing.T) {
	s := bmrFixture("exorcist", "chambermaid")
	s.player("7").Role = "pukka"
	bmrResolve(t, s, "7", "pukka", Command{Targets: []string{"1"}})
	bmrResolve(t, s, "0", "exorcist", Command{Targets: []string{"7"}})
	bmrResolve(t, s, "7", "pukka", Command{})
	if s.player("1").Alive || s.bmr().Pukka["7"] != "" {
		t.Fatal("exorcism incorrectly blocked passive Pukka death")
	}
}
func TestBMRCompleteManualGame(t *testing.T) {
	roles := []string{"grandmother", "chambermaid", "fool", "assassin", "po"}
	players := []Player{}
	assignments := []Assignment{}
	for i, r := range roles {
		id := fmt.Sprint(i)
		players = append(players, Player{ID: id, Seat: i, Name: id})
		assignments = append(assignments, Assignment{PlayerID: id, Role: r})
	}
	s, err := NewForScript("bad_moon_rising", players, assignments, []string{"gambler", "exorcist", "pacifist"}, "")
	if err != nil {
		t.Fatal(err)
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	for s.NightIndex < len(s.NightQueue) {
		step := s.NightQueue[s.NightIndex]
		c := Command{Kind: "night_resolve"}
		switch step.Role {
		case "grandmother":
			c.Targets = []string{"2"}
		case "chambermaid":
			c.Targets = []string{"0", "3"}
		default:
			t.Fatalf("unexpected first-night step %+v", step)
		}
		applyOK(t, s, "st", true, c)
	}
	for s.Phase != "nominations" {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "4"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	for _, id := range []string{"0", "1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "good" || s.Phase != "finished" {
		t.Fatal("complete manual BMR game did not finish")
	}
}
