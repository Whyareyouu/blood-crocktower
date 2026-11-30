package game

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"
)

func fixture(t *testing.T, roles ...string) *State {
	t.Helper()
	players := []Player{}
	a := []Assignment{}
	for i, r := range roles {
		id := fmt.Sprint(i)
		players = append(players, Player{ID: id, Seat: i, Name: "Игрок " + id})
		show := ""
		if r == "drunk" {
			show = "empath"
		}
		a = append(a, Assignment{PlayerID: id, Role: r, ShownRole: show})
	}
	taken := map[string]bool{}
	for _, x := range a {
		taken[x.Role] = true
		taken[x.ShownRole] = true
	}
	bluffs := []string{}
	for _, r := range []string{"washerwoman", "librarian", "investigator", "chef", "monk", "slayer", "virgin", "soldier", "mayor", "butler", "recluse", "saint"} {
		if !taken[r] && len(bluffs) < 3 {
			bluffs = append(bluffs, r)
		}
	}
	red := ""
	for _, r := range roles {
		if r == "fortuneteller" {
			for i, r2 := range roles {
				if alignment(r2) == "good" {
					red = fmt.Sprint(i)
					break
				}
			}
		}
	}
	s, err := New(players, a, bluffs, red)
	if err != nil {
		t.Fatal(err)
	}
	return s
}
func applyOK(t *testing.T, s *State, actor string, st bool, c Command) {
	t.Helper()
	if err := Apply(s, actor, st, c); err != nil {
		t.Fatalf("%+v: %v", c, err)
	}
}
func nightAt(s *State, id, role string) {
	s.Phase = "night"
	s.Day = 2
	s.NightQueue = []NightStep{{PlayerID: id, Role: role}}
	s.NightIndex = 0
}
func TestSetupAndBaronDrunk(t *testing.T) {
	s := fixture(t, "drunk", "saint", "chef", "baron", "imp")
	if s.player("0").ShownRole != "empath" || s.player("0").Role != "drunk" {
		t.Fatal("Drunk split missing")
	}
	before, _ := json.Marshal(s)
	err := Apply(s, "st", true, Command{Kind: "configure", Assignments: []Assignment{}})
	after, _ := json.Marshal(s)
	if !errors.Is(err, ErrInvalid) || string(before) != string(after) {
		t.Fatal("invalid setup mutated state")
	}
	players := []Player{}
	for i := 0; i < 5; i++ {
		players = append(players, Player{ID: fmt.Sprint(i), Seat: i})
	}
	unconfigured, err := New(players, nil, nil, "")
	if err != nil {
		t.Fatal(err)
	}
	if Apply(unconfigured, "st", true, Command{Kind: "advance"}) == nil {
		t.Fatal("unconfigured game started")
	}
	s.Players[0].Seat = s.Players[1].Seat
	if _, err := New(s.Players, nil, nil, ""); err == nil {
		t.Fatal("duplicate seats")
	}
}
func TestProjectionSecretsAndPublicDeath(t *testing.T) {
	s := fixture(t, "drunk", "saint", "chef", "baron", "imp")
	s.Phase = "night"
	s.player("2").Alive = false
	s.player("2").Poisoned = true
	s.Choices["4"] = Command{Role: "imp", Targets: []string{"2"}}
	s.info("4", Information{Role: "secret", Text: "тайна"})
	v := Project(s, "0", false)
	b, _ := json.Marshal(v)
	for _, secret := range []string{"poisoned", "redHerring", "nightQueue", "тайна", "trueRole", "baron"} {
		if strings.Contains(string(b), secret) {
			t.Fatalf("leaked %s: %s", secret, b)
		}
	}
	if !v.Players[2].Alive || v.Self.Role != "empath" {
		t.Fatal("night death or drunk exposed")
	}
	if Project(s, "st", true).Grimoire == nil {
		t.Fatal("missing grimoire")
	}
	v.Players[0].Name = "changed"
	if s.Players[0].Name == "changed" {
		t.Fatal("view aliases authoritative state")
	}
}
func TestNightOrderAndPhases(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Phase != "first_night" || s.NightQueue[0].Role != "poisoner" {
		t.Fatalf("%+v", s.NightQueue)
	}
	if Apply(s, "st", true, Command{Kind: "advance"}) == nil {
		t.Fatal("night skipped")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	for _, phase := range []string{"dawn", "day", "nominations", "execution", "dusk", "night"} {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		if s.Phase != phase {
			t.Fatalf("want %s got %s", phase, s.Phase)
		}
	}
	if s.player("2").Poisoned {
		t.Fatal("poison did not expire")
	}
}

func TestManualNightChoiceIsBoundToAbility(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "slayer")
	nightAt(s, "0", "imp")
	s.Choices["0"] = Command{Kind: "night_choice", Ability: "poisoner", Number: 1, Targets: []string{"4"}}
	if err := Apply(s, "st", true, Command{Kind: "night_resolve"}); !errors.Is(err, ErrInvalid) ||
		!s.player("4").Alive || s.NightIndex != 0 {
		t.Fatal("Сохранённый выбор для другой способности не должен становиться целью Беса", err)
	}
	action := Project(s, "0", false).Self.NightAction
	if action == nil || action.Ability != "imp" {
		t.Fatal("Устаревший выбор закрыл текущий ход Беса")
	}
	applyOK(t, s, "0", false, Command{Kind: "night_choice", Ability: "imp", Targets: []string{"4"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if s.player("4").Alive {
		t.Fatal("Движок не использовал выбор текущей способности")
	}
}

func TestInformationRolesAndRegistration(t *testing.T) {
	t.Run("washerwoman", func(t *testing.T) {
		s := fixture(t, "washerwoman", "chef", "soldier", "spy", "imp")
		nightAt(s, "0", "washerwoman")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1", "3"}, Role: "mayor", Registration: map[string]string{"3": "mayor"}})
		if s.Information["0"][0].LearnedRole != "mayor" {
			t.Fatal("Spy registration missing")
		}
	})
	t.Run("investigator", func(t *testing.T) {
		s := fixture(t, "investigator", "chef", "recluse", "soldier", "virgin", "empath", "poisoner", "imp")
		nightAt(s, "0", "investigator")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1", "2"}, Role: "spy", Registration: map[string]string{"2": "spy"}})
	})
	t.Run("librarian zero", func(t *testing.T) {
		s := fixture(t, "librarian", "chef", "soldier", "spy", "imp")
		nightAt(s, "0", "librarian")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
		if *s.Information["0"][0].Number != 0 {
			t.Fatal("expected no outsiders")
		}
	})
	t.Run("chef", func(t *testing.T) {
		s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
		nightAt(s, "0", "chef")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
		if *s.Information["0"][0].Number != 1 {
			t.Fatal("wrap-adjacent evil pair")
		}
	})
	t.Run("empath skips dead", func(t *testing.T) {
		s := fixture(t, "chef", "empath", "soldier", "spy", "imp")
		s.player("2").Alive = false
		nightAt(s, "1", "empath")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"3": "chef"}})
		if *s.Information["1"][0].Number != 0 {
			t.Fatal("empath wrong live neighbours")
		}
	})
	t.Run("fortune teller red herring", func(t *testing.T) {
		s := fixture(t, "fortuneteller", "chef", "soldier", "poisoner", "imp")
		nightAt(s, "0", "fortuneteller")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0", "1"}})
		if !*s.Information["0"][0].Yes {
			t.Fatal("red herring missed")
		}
	})
	t.Run("undertaker dead executed role", func(t *testing.T) {
		s := fixture(t, "undertaker", "chef", "soldier", "spy", "imp")
		s.ExecutedID = "3"
		s.ExecutedDiedID = "3"
		s.player("3").Alive = false
		nightAt(s, "0", "undertaker")
		applyOK(t, s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"3": "drunk"}})
		if s.Information["0"][0].LearnedRole != "drunk" {
			t.Fatal("dead spy registration missing")
		}
	})
}
func TestPoisonDrunkSoldierMonk(t *testing.T) {
	s := fixture(t, "monk", "soldier", "chef", "poisoner", "imp")
	nightAt(s, "3", "poisoner")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("1").Alive || !s.player("1").PublicAlive {
		t.Fatal("poisoned soldier must die secretly")
	}
	s = fixture(t, "monk", "soldier", "chef", "poisoner", "imp")
	nightAt(s, "0", "monk")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	if !s.player("2").Alive {
		t.Fatal("monk protection failed")
	}
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if !s.player("1").Alive {
		t.Fatal("soldier immunity failed")
	}
	s = fixture(t, "drunk", "saint", "chef", "baron", "imp")
	nightAt(s, "0", "empath")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Number: 2})
	if *s.Information["0"][0].Number != 2 {
		t.Fatal("drunk false info rejected")
	}
}
func TestRavenkeeperSpyAndButler(t *testing.T) {
	s := fixture(t, "ravenkeeper", "chef", "soldier", "spy", "imp")
	nightAt(s, "4", "imp")
	s.NightQueue = append(s.NightQueue, NightStep{PlayerID: "0", Role: "ravenkeeper"}, NightStep{PlayerID: "3", Role: "spy"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}})
	if s.Information["0"][0].LearnedRole != "imp" {
		t.Fatal("ravenkeeper info missing")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if len(s.Information["3"][0].Grimoire) != 5 {
		t.Fatal("spy grimoire missing")
	}
	s = fixture(t, "butler", "chef", "soldier", "empath", "virgin", "mayor", "poisoner", "imp")
	nightAt(s, "0", "butler")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1"}})
	if s.player("0").MasterID != "1" {
		t.Fatal("missing master")
	}
	s.Phase = "voting"
	s.Ballot = &Ballot{Order: []string{"0", "1", "2", "3", "4", "5", "6"}, Hands: map[string]bool{}, Counted: map[string]bool{}, Threshold: 4}
	applyOK(t, s, "0", false, Command{Kind: "vote", Yes: true})
	applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	if s.Ballot.Votes != 1 {
		t.Fatal("illegal Butler vote must still count to avoid revealing role")
	}
}
func TestNominationsVotingGhostAndTies(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.Phase = "nominations"
	s.Day = 1
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	if Apply(s, "0", false, Command{Kind: "nominate", TargetID: "4"}) == nil {
		t.Fatal("dead nominated")
	}
	applyOK(t, s, "1", false, Command{Kind: "nominate", TargetID: "4"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	if s.Ballot.Threshold != 2 || s.Ballot.Order[0] != "0" || s.Ballot.Order[4] != "4" {
		t.Fatalf("wrong circle or threshold: %+v", s.Ballot)
	}
	for _, id := range []string{"0", "1"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for range 5 {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	if s.BlockID != "4" || s.player("0").GhostVote {
		t.Fatal("block/ghost vote wrong")
	}
	if Apply(s, "1", false, Command{Kind: "nominate", TargetID: "3"}) == nil {
		t.Fatal("nominator twice")
	}
	if Apply(s, "2", false, Command{Kind: "nominate", TargetID: "4"}) == nil {
		t.Fatal("nominee twice")
	}
	applyOK(t, s, "2", false, Command{Kind: "nominate", TargetID: "3"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	if Apply(s, "0", false, Command{Kind: "vote", Yes: true}) == nil {
		t.Fatal("spent ghost voted")
	}
	for _, id := range []string{"1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for range 5 {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	if !s.Tied {
		t.Fatal("equal vote should tie")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if !s.player("4").Alive {
		t.Fatal("tied nominee executed")
	}
}
func TestVirginSlayerAndBluffs(t *testing.T) {
	s := fixture(t, "virgin", "chef", "soldier", "spy", "imp")
	s.Phase = "nominations"
	applyOK(t, s, "3", false, Command{Kind: "nominate", TargetID: "0"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination", Registration: map[string]string{"3": "chef"}})
	if s.player("3").Alive || !s.player("0").VirginUsed || s.Phase != "dusk" {
		t.Fatal("spy→virgin immediate execution failed")
	}
	s = fixture(t, "virgin", "chef", "soldier", "poisoner", "imp")
	s.Phase = "nominations"
	s.player("0").Poisoned = true
	applyOK(t, s, "1", false, Command{Kind: "nominate", TargetID: "0"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	if !s.player("0").VirginUsed || !s.player("1").Alive {
		t.Fatal("poisoned virgin should spend ability without kill")
	}
	for _, role := range []string{"slayer", "chef"} {
		s = fixture(t, role, "empath", "soldier", "poisoner", "imp")
		s.Phase = "day"
		applyOK(t, s, "0", false, Command{Kind: "slayer", TargetID: "4"})
		applyOK(t, s, "st", true, Command{Kind: "resolve_slayer"})
		if (s.Winner == "good") != (role == "slayer") {
			t.Fatal("slayer/bluff result wrong")
		}
	}
	s = fixture(t, "slayer", "empath", "soldier", "poisoner", "imp")
	s.Phase = "day"
	s.player("0").Poisoned = true
	applyOK(t, s, "0", false, Command{Kind: "slayer", TargetID: "4"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_slayer"})
	s.player("0").Poisoned = false
	applyOK(t, s, "0", false, Command{Kind: "slayer", TargetID: "4"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_slayer"})
	if !s.player("4").Alive {
		t.Fatal("poisoned slayer regained used shot")
	}
}
func TestImpScarletWomanAndVictory(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "scarletwoman", "imp")
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}})
	if s.player("3").Role != "imp" || s.Winner != "" {
		t.Fatal("scarlet replacement failed")
	}
	s = fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}, TargetID: "3"})
	if s.player("3").Role != "imp" || s.Winner != "" {
		t.Fatal("star pass failed")
	}
	s = fixture(t, "chef", "empath", "soldier", "scarletwoman", "imp")
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	s.Phase = "execution"
	s.BlockID = "4"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "good" {
		t.Fatal("Scarlet at four incorrectly caught")
	}
	s = fixture(t, "saint", "chef", "soldier", "empath", "virgin", "mayor", "poisoner", "imp")
	s.Phase = "execution"
	s.BlockID = "0"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "evil" {
		t.Fatal("Saint execution should lose")
	}
}
func TestMayorRedirectionAndWin(t *testing.T) {
	s := fixture(t, "mayor", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, TargetID: "2"})
	if !s.player("0").Alive || !s.player("2").Alive {
		t.Fatal("Mayor bounce to Soldier should not kill either")
	}
	s.player("1").Alive = false
	s.player("3").Alive = false
	s.Phase = "dusk"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "good" {
		t.Fatal("Mayor peaceful win missing")
	}
}
func TestCommandsPermissionsAndOwnNightAbility(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	for _, kind := range []string{"advance", "configure", "night_resolve", "resolve_nomination", "resolve_slayer", "count_vote"} {
		if !errors.Is(Apply(s, "0", false, Command{Kind: kind}), ErrDenied) {
			t.Fatalf("player used %s", kind)
		}
	}
	nightAt(s, "3", "poisoner")
	choice := Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"0"}}
	if !errors.Is(Apply(s, "4", false, choice), ErrInvalid) {
		t.Fatal("Принят выбор вне своего хода")
	}
	if !errors.Is(Apply(s, "3", false, Command{Kind: "night_choice", Ability: "monk", Targets: choice.Targets}), ErrDenied) {
		t.Fatal("Принята чужая способность")
	}
	applyOK(t, s, "3", false, choice)
	if !s.player("0").Poisoned || s.NightIndex != 1 {
		t.Fatal("Отравление не применилось сразу")
	}
	if !errors.Is(Apply(s, "outsider", false, Command{Kind: "claim", Text: "hi"}), ErrDenied) {
		t.Fatal("outsider authorized")
	}
}

func TestPersistentEffectsExpireAndUndertakerDoesNotRepeat(t *testing.T) {
	s := fixture(t, "mayor", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "3", "poisoner")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	if s.player("0").Poisoned {
		t.Fatal("Poisoner death did not cancel poison")
	}
	s = fixture(t, "mayor", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "3", "poisoner")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}, TargetID: "3"})
	if s.player("0").Poisoned {
		t.Fatal("Poisoner becoming Imp did not cancel poison")
	}
	s = fixture(t, "monk", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "0", "monk")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.player("2").Protected {
		t.Fatal("Monk protection must expire at dawn")
	}
	s = fixture(t, "undertaker", "chef", "soldier", "poisoner", "imp")
	s.ExecutedID = "1"
	s.ExecutedDiedID = "1"
	s.player("1").Alive = false
	s.player("1").PublicAlive = false
	nightAt(s, "0", "undertaker")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	for _, phase := range []string{"dawn", "day", "nominations", "execution", "dusk", "night"} {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		if s.Phase != phase {
			t.Fatalf("want %s got %s", phase, s.Phase)
		}
	}
	for _, step := range s.NightQueue {
		if step.Role == "undertaker" {
			t.Fatal("Undertaker repeated yesterday's execution")
		}
	}
}
func TestDelayedScarletNotificationAndInitialEvilInfo(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "scarletwoman", "imp")
	s.Phase = "execution"
	s.BlockID = "4"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.player("3").Role != "imp" || Project(s, "3", false).Self.Role != "scarletwoman" {
		t.Fatal("Scarlet must become real Demon immediately but learn next night")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if Project(s, "3", false).Self.Role != "imp" {
		t.Fatal("new Imp not notified at night")
	}
	s = fixture(t, "chef", "empath", "soldier", "washerwoman", "virgin", "poisoner", "imp")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.NightQueue[0].Role != "minioninfo" || s.NightQueue[1].Role != "demoninfo" {
		t.Fatal("evil initial info missing")
	}
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if len(s.Information["6"][0].Bluffs) != 3 || len(s.Information["5"][0].Targets) != 1 {
		t.Fatal("evil info incomplete")
	}
}
func TestRecluseSlayerAndSaintPoison(t *testing.T) {
	s := fixture(t, "slayer", "chef", "soldier", "empath", "virgin", "recluse", "poisoner", "imp")
	s.Phase = "day"
	applyOK(t, s, "0", false, Command{Kind: "slayer", TargetID: "5"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_slayer", Registration: map[string]string{"5": "imp"}})
	if s.player("5").Alive || s.Winner != "" {
		t.Fatal("Recluse should die without good victory")
	}
	s = fixture(t, "saint", "chef", "soldier", "empath", "virgin", "mayor", "poisoner", "imp")
	s.Phase = "execution"
	s.BlockID = "0"
	s.player("0").Poisoned = true
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "" {
		t.Fatal("poisoned Saint caused loss")
	}
}
func TestEvilWinPoisonedDemonAndNoHiddenChoiceErrors(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	nightAt(s, "4", "imp")
	s.player("4").Poisoned = true
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}})
	if !s.player("0").Alive {
		t.Fatal("poisoned Demon killed")
	}
	s = fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.player("0").Alive = false
	s.player("1").Alive = false
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	if s.Winner != "evil" {
		t.Fatal("two survivors must win for evil")
	}

}
func TestMayorBounceToImpSupportsExplicitSuccessor(t *testing.T) {
	s := fixture(t, "mayor", "chef", "empath", "soldier", "monk", "ravenkeeper", "virgin", "poisoner", "spy", "imp")
	nightAt(s, "9", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"0"}, TargetID: "9", SuccessorID: "8"})
	if s.player("9").Alive || s.player("8").Role != "imp" || s.Winner != "" {
		t.Fatal("Mayor bounce to Imp should allow a specific new Imp")
	}
}
func TestCompleteManualGame(t *testing.T) {
	s := fixture(t, "chef", "empath", "undertaker", "slayer", "soldier", "poisoner", "imp")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	for s.NightIndex < len(s.NightQueue) {
		step := s.NightQueue[s.NightIndex]
		c := Command{Kind: "night_resolve"}
		if step.Role == "poisoner" {
			c.Targets = []string{"4"}
		}
		applyOK(t, s, "st", true, c)
	}
	for range 3 {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "5"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	for _, id := range []string{"0", "1", "2", "3"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for range 7 {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	for range 3 {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	if s.Phase != "night" || s.Day != 2 || s.player("5").Alive {
		t.Fatal("day one execution not persisted")
	}
	applyOK(t, s, "6", false, Command{Kind: "night_choice", Role: "imp", Targets: []string{"4"}})
	for s.NightIndex < len(s.NightQueue) {
		applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	}
	if !s.player("4").Alive {
		t.Fatal("Soldier must survive the second night")
	}
	infos := s.Information["2"]
	if len(infos) != 1 || infos[0].LearnedRole != "poisoner" {
		t.Fatal("Undertaker did not see executed Minion")
	}
	for range 3 {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "6"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	for _, id := range []string{"0", "1", "2"} {
		applyOK(t, s, id, false, Command{Kind: "vote", Yes: true})
	}
	for range 7 {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	for range 2 {
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	if s.Winner != "good" || s.Phase != "finished" {
		t.Fatal("manual game did not finish with good victory")
	}
	for _, p := range s.Players {
		view := Project(s, p.ID, false)
		if view.Grimoire != nil {
			t.Fatal("player received Grimoire after finish")
		}
		for _, info := range view.Self.Information {
			if info.Role == "spy" {
				t.Fatal("foreign private information exposed")
			}
		}
	}
}
func TestSetupPlayerCountTableAndDrunkDraw(t *testing.T) {
	for n := 5; n <= 15; n++ {
		t.Run(fmt.Sprint(n), func(t *testing.T) {
			minions := 1
			if n >= 10 {
				minions = 2
			}
			if n >= 13 {
				minions = 3
			}
			outsiders := []int{0, 1, 0, 1, 2, 0, 1, 2, 0, 1, 2}[n-5] + 2
			townsfolk := n - minions - outsiders - 1
			roles := append([]string{}, []string{"chef", "empath", "monk", "soldier", "mayor", "slayer", "virgin", "ravenkeeper", "undertaker", "washerwoman", "librarian", "investigator", "fortuneteller"}[:townsfolk]...)
			roles = append(roles, []string{"drunk", "saint", "butler", "recluse"}[:outsiders]...)
			roles = append(roles, []string{"baron", "poisoner", "spy"}[:minions]...)
			roles = append(roles, "imp")
			players := []Player{}
			assignments := []Assignment{}
			used := map[string]bool{}
			for _, r := range roles {
				used[r] = true
			}
			shown := ""
			for _, r := range []string{"washerwoman", "librarian", "investigator", "fortuneteller", "undertaker", "ravenkeeper", "virgin", "slayer", "mayor", "soldier", "monk", "empath", "chef"} {
				if !used[r] {
					shown = r
					break
				}
			}
			used[shown] = true
			for i, r := range roles {
				id := fmt.Sprint(i)
				players = append(players, Player{ID: id, Seat: i})
				a := Assignment{PlayerID: id, Role: r}
				if r == "drunk" {
					a.ShownRole = shown
				}
				assignments = append(assignments, a)
			}
			bluffs := []string{}
			for _, r := range []string{"washerwoman", "librarian", "investigator", "fortuneteller", "undertaker", "ravenkeeper", "virgin", "slayer", "mayor", "soldier", "monk", "empath", "chef"} {
				if !used[r] && len(bluffs) < 3 {
					bluffs = append(bluffs, r)
				}
			}
			if _, err := New(players, assignments, bluffs, ""); err != nil {
				t.Fatalf("%d-player table rejected: %v", n, err)
			}
		})
	}
}
func TestNightFalseInformationOnlyWhenImpaired(t *testing.T) {
	s := fixture(t, "washerwoman", "chef", "soldier", "poisoner", "imp")
	nightAt(s, "0", "washerwoman")
	before, _ := json.Marshal(s)
	if Apply(s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1", "2"}, Role: "mayor"}) == nil {
		t.Fatal("healthy Washerwoman received false pair")
	}
	after, _ := json.Marshal(s)
	if string(before) != string(after) {
		t.Fatal("failed resolution changed state")
	}
	s.player("0").Poisoned = true
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"1", "2"}, Role: "mayor"})
	s = fixture(t, "chef", "empath", "soldier", "spy", "imp")
	nightAt(s, "0", "chef")
	if Apply(s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"1": "imp"}}) == nil {
		t.Fatal("ordinary Townsfolk misregistered")
	}
	s.player("3").Poisoned = true
	if Apply(s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"3": "good"}}) == nil {
		t.Fatal("poisoned Spy misregistered")
	}
}

func TestExecutingDeadPlayerDoesNotWakeUndertakerOrWinMayor(t *testing.T) {
	s := fixture(t, "mayor", "undertaker", "chef", "poisoner", "imp")
	s.player("2").Alive = false
	s.player("2").PublicAlive = false
	s.player("3").Alive = false
	s.player("3").PublicAlive = false
	s.Phase = "execution"
	s.BlockID = "2"
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.ExecutedID != "2" || s.ExecutedDiedID != "" {
		t.Fatal("execution must be separate from execution death")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Winner != "" {
		t.Fatal("Mayor won despite an execution")
	}
	for _, step := range s.NightQueue {
		if step.Role == "undertaker" {
			t.Fatal("Undertaker woke for a player who was already dead")
		}
	}
}
func TestTerminalNightPublishesDeathBeforeVictory(t *testing.T) {
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	s.player("1").Alive = false
	s.player("1").PublicAlive = false
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"3"}})
	view := Project(s, "2", false)
	if view.Winner != "evil" || view.Players[3].Alive {
		t.Fatal("terminal night victim remained publicly alive")
	}
	if len(view.History) < 2 || view.History[len(view.History)-2].Kind != "death" || view.History[len(view.History)-1].Kind != "victory" {
		t.Fatal("death must precede victory")
	}
	s = fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.player("3").Alive = false
	s.player("3").PublicAlive = false
	nightAt(s, "4", "imp")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"4"}})
	if s.Winner != "good" || s.player("4").PublicAlive {
		t.Fatal("terminal Imp suicide was not announced")
	}
}
func TestChefRegistersReclusePerPair(t *testing.T) {
	// Official Chef example: Imp–Recluse–Poisoner can give 1, with the Recluse
	// evil for the first pair but good for the second pair (oldid=3193).
	s := fixture(t, "chef", "empath", "soldier", "mayor", "virgin", "imp", "recluse", "poisoner")
	nightAt(s, "0", "chef")
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"6|5": "evil", "6|7": "recluse"}})
	if *s.Information["0"][0].Number != 1 {
		t.Fatal("Recluse must register independently per adjacent pair")
	}
	s = fixture(t, "chef", "empath", "soldier", "mayor", "virgin", "imp", "recluse", "poisoner")
	nightAt(s, "0", "chef")
	if Apply(s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"6|0": "evil"}}) == nil {
		t.Fatal("non-neighbour pair accepted")
	}
	s.player("6").Poisoned = true
	if Apply(s, "st", true, Command{Kind: "night_resolve", Registration: map[string]string{"6|5": "evil"}}) == nil {
		t.Fatal("poisoned Recluse misregistered to pair")
	}
}
