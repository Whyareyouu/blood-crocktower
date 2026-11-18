package game

import (
	"encoding/json"
	"fmt"
	"testing"

	"blood/apps/api/internal/contracts"
)

func TestStage5TwentySeatsWithInitialTravelers(t *testing.T) {
	roles := []string{"chef", "empath", "fortuneteller", "investigator", "librarian", "mayor", "monk", "ravenkeeper", "slayer", "butler", "saint", "poisoner", "spy", "scarletwoman", "imp", "beggar", "bureaucrat", "gunslinger", "scapegoat", "thief"}
	players := []Player{}
	assignments := []Assignment{}
	for i, role := range roles {
		id := fmt.Sprint(i)
		players = append(players, Player{ID: id, Seat: i})
		a := Assignment{PlayerID: id, Role: role}
		if i == 16 {
			a.Alignment = "evil"
		}
		assignments = append(assignments, a)
	}
	s, err := NewForScript("trouble_brewing", players, assignments, []string{"soldier", "undertaker", "virgin"}, "0")
	if err != nil {
		t.Fatal(err)
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if len(s.Players) != 20 || s.player("16").Alignment != "evil" || s.aliveCount() != 15 {
		t.Fatal("Состав или сторона Странника изменены")
	}
	seen := map[int]bool{}
	for _, p := range s.Players {
		if seen[p.Seat] {
			t.Fatal("Повтор места")
		}
		seen[p.Seat] = true
	}
	if info := s.Information["16"]; len(info) != 1 || len(info[0].Targets) != 1 || info[0].Targets[0] != "14" {
		t.Fatal("Страннику не выданы отдельные сведения о Демоне")
	}
	wireView(t, s)
}

func wireView(t *testing.T, s *State) {
	t.Helper()
	for _, st := range []bool{false, true} {
		view := Project(s, "0", st)
		data, err := json.Marshal(view)
		if err != nil {
			t.Fatal(err)
		}
		if err = contracts.Validate("GameView", data); err != nil {
			t.Fatalf("Проекция Рассказчик=%t не соответствует контракту: %v", st, err)
		}
	}
}

func TestStage5PrivateRemindersWireContract(t *testing.T) {
	s := withTraveler(t, "barista", false)
	s.bmrEffect(s.player("3"), "0", "drunk", 2)
	s.snvState().Reactions["0"] = "sweetheart"
	s.extras().Fabled = []string{"fibbin", "duchess", "revolutionary"}
	s.fabledState().FibbinTarget = "0"
	n := 7
	s.fabledState().FibbinAnswer = &Information{Number: &n}
	s.fabledState().FibbinKind = "number"
	s.fabledState().FiddlerVotes = map[string]map[string]bool{"0": {"1": true}}
	wireView(t, s)
	data, _ := json.Marshal(Project(s, "1", false))
	var raw map[string]any
	_ = json.Unmarshal(data, &raw)
	if raw["grimoire"] != nil || raw["bmr"] != nil || raw["snv"] != nil || raw["extra"] != nil {
		t.Fatal("Закрытые метки присутствуют в проекции игрока")
	}
}

func TestStage5VoudonRegularBallots(t *testing.T) {
	s := withTraveler(t, "voudon", false)
	s.Phase = "nominations"
	s.player("1").Alive = false
	s.player("1").PublicAlive = false
	s.player("1").GhostVote = false
	applyOK(t, s, "0", false, Command{Kind: "nominate", TargetID: "3"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	if s.Ballot.Threshold != 1 {
		t.Fatal("Сохранён обычный порог")
	}
	if Apply(s, "0", false, Command{Kind: "vote", Yes: true}) == nil {
		t.Fatal("Живой проголосовал при Вудуисте")
	}
	applyOK(t, s, "1", false, Command{Kind: "vote", Yes: true})
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	if s.BlockID != "3" || s.BlockVotes != 1 || s.player("1").GhostVote {
		t.Fatal("Единственный голос мёртвого не определил кандидата")
	}
	wireView(t, s)
}

func TestStage5BishopRequiresOpposingNomination(t *testing.T) {
	s := withTraveler(t, "bishop", false)
	s.Phase = "nominations"
	if Apply(s, "st", true, Command{Kind: "advance"}) == nil {
		t.Fatal("Епископ пропустил обязательную номинацию")
	}
	applyOK(t, s, "st", true, Command{Kind: "traveler_action", PlayerID: "visitor", TargetID: "4"})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
	for s.Ballot != nil {
		applyOK(t, s, "st", true, Command{Kind: "count_vote"})
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Phase != "execution" {
		t.Fatal("Обязательная номинация не зачтена")
	}
}
