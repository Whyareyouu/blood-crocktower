package game

import "testing"

// Official Barista Summary/How to Run: an unused once-per-game ability can be
// used twice before dusk; a previously used one can be used once more.
// https://wiki.bloodontheclocktower.com/Barista
func TestBaristaOncePerGameAbilities(t *testing.T) {
	for _, spent := range []bool{false, true} {
		name := "fresh"
		if spent {
			name = "spent"
		}
		t.Run("courtier_"+name, func(t *testing.T) {
			s := bmrFixture("courtier", "barista")
			s.bmr().Used["0"] = spent
			s.buildNight(false)
			applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 2})
			count := 2
			if spent {
				count = 1
			}
			for range count {
				if s.NightQueue[s.NightIndex].Role != "courtier" {
					t.Fatal("missing Courtier opportunity")
				}
				applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "sailor", Yes: true})
			}
			if _, err := s.bmrNight(s.player("0"), "courtier", Command{Role: "sailor", Yes: true}); err == nil {
				t.Fatal("extra Courtier use exceeded Barista grant")
			}
			s.extraDusk()
			if s.extraOnceAvailable(s.player("0"), "courtier", true) {
				t.Fatal("Barista restored permanent uses")
			}
		})
		t.Run("artist_"+name, func(t *testing.T) {
			s := snvFixture("artist", "barista", "witch", "dreamer", "fanggu")
			s.snvState().Used["0|artist"] = spent
			s.buildNight(false)
			applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 2})
			s.Phase = "day"
			command := Command{Kind: "resolve_ability", PlayerID: "0", Role: "artist", Text: "Проверяемый вопрос", Registration: map[string]string{"truth": "true"}}
			count := 2
			if spent {
				count = 1
			}
			for range count {
				applyOK(t, s, "st", true, command)
			}
			if Apply(s, "st", true, command) == nil {
				t.Fatal("extra Artist use exceeded Barista grant")
			}
		})
		t.Run("seamstress_"+name, func(t *testing.T) {
			s := snvFixture("seamstress", "barista", "witch", "artist", "fanggu")
			s.snvState().Used["0|seamstress"] = spent
			s.buildNight(false)
			applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 2})
			// Intervening Witch selection is resolved before information abilities.
			for s.NightIndex < len(s.NightQueue) && s.NightQueue[s.NightIndex].Role != "seamstress" {
				applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
			}
			count := 2
			if spent {
				count = 1
			}
			for range count {
				applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2", "3"}, Yes: true})
			}
			if _, err := s.snvNight(s.player("0"), "seamstress", Command{Targets: []string{"2", "3"}, Yes: true}); err == nil {
				t.Fatal("extra Seamstress use exceeded grant")
			}
		})
	}
	t.Run("professor_revives_twice", func(t *testing.T) {
		s := bmrFixture("professor", "barista", "fool", "sailor")
		for _, id := range []string{"2", "3"} {
			s.player(id).Alive = false
			s.player(id).PublicAlive = false
		}
		s.buildNight(false)
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 2})
		for _, id := range []string{"2", "3"} {
			for s.NightQueue[s.NightIndex].Role != "professor" {
				step := s.NightQueue[s.NightIndex]
				if step.Role == "po" {
					applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
				} else {
					t.Fatalf("unexpected step %+v", step)
				}
			}
			applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{id}, Yes: true})
		}
		if !s.player("2").Alive || !s.player("3").Alive {
			t.Fatal("second revival missing")
		}
	})
	t.Run("fool_survives_two_threats", func(t *testing.T) {
		s := bmrFixture("fool", "barista")
		s.extraGrantDouble(s.player("0"))
		for range 2 {
			if err := s.kill(s.player("0"), "test", false, ""); err != nil || !s.player("0").Alive {
				t.Fatal("double Fool did not survive", err)
			}
		}
		_ = s.kill(s.player("0"), "test", false, "")
		if s.player("0").Alive {
			t.Fatal("third threat incorrectly prevented")
		}
	})
	t.Run("virgin_second_nomination", func(t *testing.T) {
		s := fixture(t, "virgin", "chef", "soldier", "poisoner", "imp")
		s.Players = append(s.Players, Player{ID: "barista", Seat: 5, Role: "barista", ShownRole: "barista", Alignment: "good", Alive: true, PublicAlive: true})
		s.extraGrantDouble(s.player("0"))
		for _, id := range []string{"1", "2"} {
			s.Phase = "nominations"
			s.Pending = &PublicAction{Kind: "nomination", PlayerID: id, TargetID: "0"}
			applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
			if s.player(id).Alive {
				t.Fatal("Virgin did not use second first-nomination effect")
			}
		}
		if s.extraOnceAvailable(s.player("0"), "virgin", true) {
			t.Fatal("third Virgin activation allowed")
		}
	})
	t.Run("slayer_two_uses_before_dusk", func(t *testing.T) {
		s := fixture(t, "slayer", "chef", "soldier", "poisoner", "imp")
		s.Players = append(s.Players, Player{ID: "barista", Seat: 5, Role: "barista", ShownRole: "barista", Alignment: "good", Alive: true, PublicAlive: true})
		s.Phase = "day"
		s.extraGrantDouble(s.player("0"))
		for range 2 {
			applyOK(t, s, "0", false, Command{Kind: "slayer", TargetID: "1"})
			applyOK(t, s, "st", true, Command{Kind: "resolve_slayer"})
		}
		if s.extraOnceAvailable(s.player("0"), "slayer", true) {
			t.Fatal("third Slayer activation allowed")
		}
	})
}

func TestBaristaPhilosopherCanChooseAgain(t *testing.T) {
	s := snvFixture("philosopher", "barista", "artist", "witch", "fanggu")
	x := s.snvState()
	x.Used["0|philosopher"] = true
	x.Abilities["0"] = "oracle"
	s.buildNight(false)
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, Number: 2})
	if s.NightQueue[s.NightIndex].Role != "philosopher" {
		t.Fatalf("previously used Philosopher not reawakened: %+v", s.NightQueue)
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "artist"})
	if s.ability(s.player("0")) != "artist" {
		t.Fatal("Philosopher did not receive new ability")
	}
	if _, err := s.snvNight(s.player("0"), "philosopher", Command{Role: "oracle"}); err == nil {
		t.Fatal("Philosopher received more than one extra choice")
	}
}

func TestApprenticeStartsKnowingImmediatelyOnItsOwnSheet(t *testing.T) {
	s := withTraveler(t, "apprentice", false)
	nightAt(s, "visitor", "apprentice")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Role: "chef"})
	if s.NightIndex >= len(s.NightQueue) || s.NightQueue[s.NightIndex].Role != "chef" {
		t.Fatal("acquired first-night ability absent tonight")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.Information["visitor"][1].Number == nil {
		t.Fatal("acquired Chef information absent")
	}
	s = withTraveler(t, "apprentice", false)
	s.Script = "bad_moon_rising"
	nightAt(s, "visitor", "apprentice")
	if Apply(s, "st", true, Command{Kind: "night_resolve", Role: "chef"}) == nil {
		t.Fatal("out-of-script Apprentice ability accepted")
	}
}
