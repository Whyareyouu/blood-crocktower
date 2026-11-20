package game

import (
	"encoding/json"
	"testing"
)

func TestRoleDealPrivacyOrderAndRecovery(t *testing.T) {
	s := candidateFixture(t)
	s.Phase = "preparation"
	s.EnableRoleDeal()
	view := Project(s, "0", false)
	if view.Phase != "role_deal" || view.Self != nil || view.Deal.TurnID != "0" {
		t.Fatal("раздача раскрыла роль до выбора")
	}
	for _, c := range []Command{{Kind: "take_card", Number: -1}, {Kind: "take_card", Number: 5}, {Kind: "advance"}} {
		if Apply(s, "0", false, c) == nil {
			t.Fatal("принята недопустимая команда раздачи")
		}
	}
	if Apply(s, "1", false, Command{Kind: "take_card"}) == nil {
		t.Fatal("выбор вне очереди принят")
	}
	applyOK(t, s, "0", false, Command{Kind: "take_card", Number: 4})
	if Project(s, "0", false).Self == nil || Project(s, "1", false).Self != nil {
		t.Fatal("неверная приватность выбранной карты")
	}
	if Apply(s, "1", false, Command{Kind: "take_card", Number: 4}) == nil {
		t.Fatal("занятая карта выбрана дважды")
	}
	data, _ := json.Marshal(s)
	var restored State
	if err := json.Unmarshal(data, &restored); err != nil {
		t.Fatal(err)
	}
	s = &restored
	for i, id := range []string{"1", "2", "3", "4"} {
		applyOK(t, s, id, false, Command{Kind: "take_card", Number: i})
	}
	if Project(s, "0", false).Phase != "preparation" || s.Deal.TurnID != "" {
		t.Fatal("раздача не завершилась")
	}
	if Apply(s, "0", false, Command{Kind: "take_card", Number: 1}) == nil {
		t.Fatal("повторный выбор изменил карту")
	}
	if Project(s, "", false).Self != nil {
		t.Fatal("зрителю раскрыта роль")
	}
}
