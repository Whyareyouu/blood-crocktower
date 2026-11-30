package game

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestResultRevealsOnlyFinalCompositionAfterVictory(t *testing.T) {
	for _, program := range []bool{false, true} {
		s := fixture(t, "drunk", "saint", "chef", "baron", "imp")
		if program {
			attachProgram(s)
		}
		s.Choices["4"] = Command{Role: "imp", Targets: []string{"2"}}
		s.info("4", Information{Role: "imp", Text: "закрытая информация"})
		if Project(s, "0", false).Result != nil {
			t.Fatal("Итог раскрыл роли до завершения")
		}
		// The final composition includes role/alignment changes and exiled Travellers.
		s.Players[2].Role, s.Players[2].ShownRole, s.Players[2].Alignment = "beggar", "beggar", "evil"
		s.Players[2].Exiled = true
		s.finish("good", "За столом не осталось живых Демонов.")
		for _, id := range []string{"0", "2", "4"} {
			view := Project(s, id, false)
			if view.Result == nil || len(view.Result.Players) != len(s.Players) || view.Grimoire != nil ||
				view.Result.Reason != "За столом не осталось живых Демонов." {
				t.Fatal("Участник не получил безопасный итог")
			}
			for i, p := range s.Players {
				r := view.Result.Players[i]
				if r.ID != p.ID || r.Role != p.Role || r.ShownRole != p.ShownRole || r.Alignment != p.Alignment {
					t.Fatal("Итог не соответствует последнему составу")
				}
			}
			data, _ := json.Marshal(view.Result)
			for _, secret := range []string{"закрытая информация", "choices", "information", "poisoned", "seed", "bluffs", "nightQueue"} {
				if strings.Contains(string(data), secret) {
					t.Fatal("Итог раскрыл лишние данные", secret)
				}
			}
			view.Result.Players[0].Role = "imp"
			if s.Players[0].Role != "drunk" {
				t.Fatal("Проекция изменила серверное состояние")
			}
		}
	}
}

func TestResultExplainsDecisiveDemonExecution(t *testing.T) {
	s := fixture(t, "chef", "ravenkeeper", "washerwoman", "spy", "imp")
	s.Script, s.Phase, s.Day = "trouble_brewing", "execution", 2
	s.execute(s.player("4"))
	const reason = "Казнён последний Демон — Бес."
	if view := Project(s, "0", false); view.Winner != "good" || view.Result == nil || view.Result.Reason != reason {
		t.Fatalf("Причина победы после казни: %+v", view.Result)
	}

	s.VictoryReason = ""
	if result := Project(s, "0", false).Result; result.Reason != reason {
		t.Fatalf("Причина победы из старой записи: %+v", result)
	}
}
