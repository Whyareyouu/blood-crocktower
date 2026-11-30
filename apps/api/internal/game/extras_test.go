package game

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
)

func withTraveler(t *testing.T, role string, evil bool) *State {
	t.Helper()
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.Phase = "day"
	s.Day = 1
	applyOK(t, s, "st", true, Command{Kind: "admit_traveler", PlayerID: "visitor", Text: "Странник", Role: role, Yes: evil})
	return s
}
func TestAllFifteenTravelersAdmissionPrivacy(t *testing.T) {
	n := 0
	for role, m := range roleCatalog {
		if m.Team != "traveller" {
			continue
		}
		n++
		t.Run(role, func(t *testing.T) {
			s := withTraveler(t, role, true)
			p := s.player("visitor")
			if p.Alignment != "evil" || p.Role != role {
				t.Fatal("assignment")
			}
			public := Project(s, "0", false)
			data, _ := json.Marshal(public)
			if strings.Contains(string(data), "evil") || strings.Contains(string(data), "grimoire") {
				t.Fatal("secret traveler alignment leaked")
			}
			if public.Players[5].TravelerRole != role {
				t.Fatal("role must be public")
			}
			self := Project(s, "visitor", false)
			if self.Self.Alignment != "evil" || len(self.Self.Information) != 1 || self.Self.Information[0].Targets[0] != "4" {
				t.Fatal("evil traveler must privately learn only demon")
			}
			before, _ := json.Marshal(s)
			if Apply(s, "0", false, Command{Kind: "traveler_action", PlayerID: "visitor", Role: role}) == nil {
				t.Fatal("player adjudicated traveler")
			}
			after, _ := json.Marshal(s)
			if string(before) != string(after) {
				t.Fatal("rejection mutated state")
			}
		})
	}
	if n != 15 {
		t.Fatal(n)
	}
}
func TestTwentyPlayerLimitAndTravelerVictory(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.Phase = "day"
	for role, m := range roleCatalog {
		if m.Team == "traveller" {
			applyOK(t, s, "st", true, Command{Kind: "admit_traveler", PlayerID: role, Role: role})
		}
	}
	if len(s.Players) != 20 {
		t.Fatal(len(s.Players))
	}
	if Apply(s, "st", true, Command{Kind: "admit_traveler", PlayerID: "extra", Role: "thief"}) == nil {
		t.Fatal("over cap")
	}
	for i := 0; i < 3; i++ {
		s.Players[i].Alive = false
		s.Players[i].PublicAlive = false
	}
	s.checkVictory()
	if s.Winner != "evil" {
		t.Fatal("travelers counted towards two alive victory")
	}
}
func TestExileVotesIgnoreAbilitiesGhostTokensAndNominationLimits(t *testing.T) {
	s := withTraveler(t, "voudon", false)
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	s.player("0").GhostVote = false
	s.Nominators["0"] = true
	s.Nominated["visitor"] = true
	applyOK(t, s, "0", false, Command{Kind: "exile", TargetID: "visitor"})
	for _, id := range []string{"0", "1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for range 6 {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	p := s.player("visitor")
	if p.Exiled || p.Alive || !p.GhostVote {
		t.Fatal("exile must kill without removing the Traveller or spending their token")
	}
	if s.player("0").GhostVote {
		t.Fatal("exile replenished vote")
	}
	applyOK(t, s, "visitor", false, Command{Kind: "claim", Text: "заявление мёртвого Странника"})
	if Apply(s, "0", false, Command{Kind: "exile", TargetID: "visitor"}) == nil {
		t.Fatal("Traveller proposed for exile twice in one day")
	}
}
func TestTravelerNightAndVoteEffects(t *testing.T) {
	for _, role := range []string{"bureaucrat", "thief"} {
		t.Run(role, func(t *testing.T) {
			s := withTraveler(t, role, false)
			nightAt(s, "visitor", role)
			applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
			w, err := s.extraVote(s.player("0"))
			want := 3
			if role == "thief" {
				want = -1
			}
			if err != nil || w != want {
				t.Fatalf("weight=%d %v", w, err)
			}
			s.exile(s.player("visitor"))
			w, _ = s.extraVote(s.player("0"))
			if w != 1 {
				t.Fatal("exiled source still changes votes")
			}
		})
	}
	s := withTraveler(t, "beggar", false)
	s.player("visitor").Poisoned = true
	if !s.healthy(s.player("visitor")) {
		t.Fatal("beggar impaired")
	}
	if _, err := s.extraVote(s.player("visitor")); err == nil {
		t.Fatal("beggar voted without token")
	}
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	applyOK(t, s, "0", false, Command{Kind: "donate_vote", TargetID: "visitor"})
	if s.player("0").GhostVote {
		t.Fatal("donor kept token")
	}
	if w, err := s.extraVote(s.player("visitor")); err != nil || w != 1 {
		t.Fatal(w, err)
	}
}
func TestTravelerAbilities(t *testing.T) {
	t.Run("apprentice", func(t *testing.T) {
		s := withTraveler(t, "apprentice", false)
		nightAt(s, "visitor", "apprentice")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "empath"})
		if s.ability(s.player("visitor")) != "empath" || s.player("visitor").Role != "apprentice" {
			t.Fatal("acquired ability changed actual role")
		}
	})
	t.Run("matron", func(t *testing.T) {
		s := withTraveler(t, "matron", false)
		for range 3 {
			applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Targets: []string{"0", "1"}})
		}
		for _, player := range Project(s, "0", false).Players {
			if (player.ID == "0" && (player.Seat != 1 || player.ColorSeat != 1)) ||
				(player.ID == "1" && (player.Seat != 0 || player.ColorSeat != 2)) {
				t.Fatal("цвет игрока изменился после пересадки")
			}
		}
		if Apply(s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Targets: []string{"0", "1"}}) == nil {
			t.Fatal("fourth swap")
		}
		if s.player("0").Seat != 1 {
			t.Fatal("seats unchanged")
		}
	})
	t.Run("deviant", func(t *testing.T) {
		s := withTraveler(t, "deviant", false)
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Yes: true})
		s.exile(s.player("visitor"))
		if s.player("visitor").Exiled {
			t.Fatal("funny deviant exiled")
		}
	})
	t.Run("harlot", func(t *testing.T) {
		s := withTraveler(t, "harlot", false)
		nightAt(s, "visitor", "harlot")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Yes: true})
		if s.Information["visitor"][0].LearnedRole != "chef" {
			t.Fatal("no role information")
		}
	})
	t.Run("bonecollector", func(t *testing.T) {
		s := withTraveler(t, "bonecollector", false)
		s.player("0").Alive = false
		nightAt(s, "visitor", "bonecollector")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
		if !s.extraCanActDead(s.player("0")) {
			t.Fatal("dead ability absent")
		}
	})
	t.Run("barista", func(t *testing.T) {
		s := withTraveler(t, "barista", false)
		s.player("0").Poisoned = true
		nightAt(s, "visitor", "barista")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 1})
		if !s.healthy(s.player("0")) {
			t.Fatal("barista failed health")
		}
	})
	t.Run("scapegoat", func(t *testing.T) {
		s := withTraveler(t, "scapegoat", false)
		s.Phase = "execution"
		s.BlockID = "0"
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Yes: true})
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		if s.player("visitor").Alive || !s.player("0").Alive {
			t.Fatal("substitution")
		}
	})
	t.Run("bishop", func(t *testing.T) {
		s := withTraveler(t, "bishop", false)
		s.Phase = "nominations"
		if Apply(s, "0", false, Command{Kind: "nominate", TargetID: "4"}) == nil {
			t.Fatal("normal nomination")
		}
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", TargetID: "4"})
		if s.Pending == nil {
			t.Fatal("storyteller nomination")
		}
	})
	t.Run("judge", func(t *testing.T) {
		s := withTraveler(t, "judge", false)
		s.Phase = "nominations"
		applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "1"})
		applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", Yes: true})
		if s.player("1").Alive || s.Phase != "dusk" {
			t.Fatal("forced execution")
		}
	})
	t.Run("butcher", func(t *testing.T) {
		s := withTraveler(t, "butcher", false)
		s.Phase = "dusk"
		s.ExecutedID = "0"
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", TargetID: "1"})
		if s.Pending == nil || s.Phase != "nominations" {
			t.Fatal("extra nomination")
		}
	})
	t.Run("gunslinger", func(t *testing.T) {
		s := withTraveler(t, "gunslinger", false)
		s.History = append(s.History, PublicEvent{Day: 1, Kind: "vote", PlayerID: "0", Yes: true}, PublicEvent{Day: 1, Kind: "ballot"})
		applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", TargetID: "0"})
		if s.player("0").Alive {
			t.Fatal("voter survived")
		}
	})
}
func TestCatalogAndScriptSetup(t *testing.T) {
	base := 0
	for _, role := range roleCatalog {
		if role.Edition != "carousel" {
			base++
		}
	}
	if base != 99 {
		t.Fatal(base)
	}
	for _, script := range []string{"bad_moon_rising", "sects_and_violets"} {
		players := []Player{}
		a := []Assignment{}
		roles := []string{"clockmaker", "dreamer", "oracle", "witch", "vortox"}
		bluffs := []string{"artist", "savant", "juggler"}
		if script == "bad_moon_rising" {
			roles = []string{"sailor", "fool", "gossip", "assassin", "po"}
			bluffs = []string{"gambler", "chambermaid", "courtier"}
		}
		for i, r := range roles {
			id := fmt.Sprint(i)
			players = append(players, Player{ID: id, Seat: i})
			a = append(a, Assignment{PlayerID: id, Role: r})
		}
		s, err := NewForScript(script, players, a, bluffs, "")
		if err != nil {
			t.Fatal(err)
		}
		if s.Script != script {
			t.Fatal("lost script")
		}
		if _, err = NewForScript("trouble_brewing", players, a, bluffs, ""); err == nil {
			t.Fatal("cross script setup accepted")
		}
	}
}
