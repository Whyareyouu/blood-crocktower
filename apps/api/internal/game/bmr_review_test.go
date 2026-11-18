package game

import "testing"

func TestBMRLunaticMayShareShownDemon(t *testing.T) {
	players := []Player{{ID: "0", Seat: 0}, {ID: "1", Seat: 1}, {ID: "2", Seat: 2}, {ID: "3", Seat: 3}, {ID: "4", Seat: 4}, {ID: "5", Seat: 5}}
	assignments := []Assignment{{PlayerID: "0", Role: "lunatic", ShownRole: "po"}, {PlayerID: "1", Role: "sailor"}, {PlayerID: "2", Role: "chambermaid"}, {PlayerID: "3", Role: "fool"}, {PlayerID: "4", Role: "assassin"}, {PlayerID: "5", Role: "po"}}
	for _, reverse := range []bool{false, true} {
		if reverse {
			for i, j := 0, len(assignments)-1; i < j; i, j = i+1, j-1 {
				assignments[i], assignments[j] = assignments[j], assignments[i]
			}
		}
		s, err := NewForScript("bad_moon_rising", players, assignments, []string{"gambler", "exorcist", "pacifist"}, "")
		if err != nil {
			t.Fatal(err)
		}
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		for _, step := range s.NightQueue {
			if step.PlayerID == "0" && step.Role != "lunatic" {
				t.Fatal("Lunatic queued with real Demon ability")
			}
		}
		if Project(s, "0", false).Self.Alignment != "evil" {
			t.Fatal("Lunatic shown actual alignment")
		}
	}
}
func TestTravelersDoNotEnableTeensyEvilInformation(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.Players = append(s.Players, Player{ID: "a", Seat: 5, Role: "thief", ShownRole: "thief", Alignment: "evil", Alive: true, PublicAlive: true}, Player{ID: "b", Seat: 6, Role: "bureaucrat", ShownRole: "bureaucrat", Alignment: "good", Alive: true, PublicAlive: true})
	s.Phase = "first_night"
	s.Day = 1
	s.buildNight(true)
	for _, step := range s.NightQueue {
		if step.Role == "minioninfo" || step.Role == "demoninfo" {
			t.Fatal("Travellers counted for Teensyville starting information")
		}
	}
	if len(s.Information["a"]) != 1 || len(s.Information["a"][0].Targets) != 1 || s.Information["a"][0].Targets[0] != "4" {
		t.Fatal("evil Traveller did not learn only Demon")
	}
}
func TestBMRAcquiredTroubleBrewingAbilities(t *testing.T) {
	t.Run("slayer", func(t *testing.T) {
		s := withTraveler(t, "apprentice", false)
		s.extras().Abilities["visitor"] = "slayer"
		applyOK(t, s, "visitor", false, Command{Kind: "slayer", TargetID: "4"})
		applyOK(t, s, "st", true, Command{Kind: "resolve_slayer"})
		if s.Winner != "good" || s.player("visitor").Role != "apprentice" {
			t.Fatal("acquired Slayer did not work while retaining Traveller role")
		}
	})
	t.Run("soldier", func(t *testing.T) {
		s := withTraveler(t, "apprentice", false)
		s.extras().Abilities["visitor"] = "soldier"
		nightAt(s, "4", "imp")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"visitor"}})
		if !s.player("visitor").Alive {
			t.Fatal("acquired Soldier did not protect")
		}
	})
	t.Run("poisoner_cleanup", func(t *testing.T) {
		s := withTraveler(t, "apprentice", true)
		s.extras().Abilities["visitor"] = "poisoner"
		nightAt(s, "visitor", "poisoner")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
		if !s.player("0").Poisoned {
			t.Fatal("acquired Poisoner did not poison")
		}
		_ = s.kill(s.player("visitor"), "demon", false, "")
		if s.player("0").Poisoned {
			t.Fatal("dead acquired Poisoner retained poison")
		}
	})
	t.Run("registration", func(t *testing.T) {
		s := withTraveler(t, "apprentice", true)
		s.extras().Abilities["visitor"] = "spy"
		r, a, err := s.registered(s.player("visitor"), Command{Registration: map[string]string{"visitor": "chef"}})
		if err != nil || r != "chef" || a != "good" {
			t.Fatal("acquired Spy registration missing")
		}
	})
}
func TestBMRGoonTriggersForAcquiredOtherScriptChoice(t *testing.T) {
	s := bmrFixture("goon", "apprentice")
	s.player("1").Alignment = "evil"
	s.extras().Abilities["1"] = "poisoner"
	nightAt(s, "1", "poisoner")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
	if s.player("0").Alignment != "evil" || s.player("0").Poisoned || s.healthy(s.player("1")) {
		t.Fatal("Goon failed to cancel acquired Poisoner selection")
	}
}
func TestBMRResurrectionRestoresOnceAndStartKnowingAbilities(t *testing.T) {
	s := bmrFixture("professor", "clockmaker")
	q := s.player("1")
	q.Alive = false
	q.PublicAlive = false
	x := s.snvState()
	x.Used["1|clockmaker"] = true
	x.Used["1|artist"] = true
	s.NightQueue = []NightStep{{PlayerID: "0", Role: "professor"}}
	s.NightIndex = 0
	bmrResolve(t, s, "0", "professor", Command{Yes: true, Targets: []string{"1"}})
	if !q.Alive || x.Used["1|clockmaker"] || x.Used["1|artist"] {
		t.Fatal("resurrection did not reset once markers")
	}
	if len(s.NightQueue) != 2 || s.NightQueue[1].Role != "clockmaker" {
		t.Fatal("resurrected start-knowing ability not queued immediately")
	}
}
func TestBMRExileKillsWithoutRemovingParticipation(t *testing.T) {
	s := withTraveler(t, "matron", false)
	s.player("4").Role = "zombuul"
	s.player("4").ShownRole = "zombuul"
	applyOK(t, s, "0", false, Command{Kind: "exile", TargetID: "visitor"})
	for _, id := range []string{"0", "1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	if s.Phase != "day" || s.player("visitor").Alive || !s.player("visitor").GhostVote || s.player("visitor").Exiled {
		t.Fatal("exile changed phase or removed token/participation")
	}
	if !s.bmr().DayDeath {
		t.Fatal("Traveller death did not count for Zombuul")
	}
	applyOK(t, s, "visitor", false, Command{Kind: "claim", Text: "Продолжаю обсуждать."})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "3"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	applyOK(t, s, "visitor", false, Command{Kind: "vote", Yes: true})
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	if s.player("visitor").GhostVote {
		t.Fatal("dead Traveller did not spend their ordinary ghost vote")
	}
}
func TestBMRMatronPrivateChatFollowsSeatsAndDeath(t *testing.T) {
	s := withTraveler(t, "matron", false)
	if !PrivateChatAllowed(s, "0", "1") || !PrivateChatAllowed(s, "0", "visitor") || PrivateChatAllowed(s, "0", "2") || !PrivateChatAllowed(s, "st", "2") {
		t.Fatal("Matron allowed non-neighbor or blocked adjacent/Storyteller chat")
	}
	applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Targets: []string{"1", "3"}})
	if PrivateChatAllowed(s, "0", "1") || !PrivateChatAllowed(s, "0", "3") {
		t.Fatal("Matron did not apply changed seats immediately")
	}
	s.exile(s.player("visitor"))
	if !PrivateChatAllowed(s, "0", "1") {
		t.Fatal("dead Matron continued restricting chats")
	}
}
