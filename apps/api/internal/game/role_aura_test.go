package game

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestRoleAuraUsesOnlyShownAlignment(t *testing.T) {
	s := fixture(t, "drunk", "saint", "chef", "baron", "imp")
	for _, tc := range []struct {
		role, shown, alignment, wantSide, wantColor string
	}{
		{"drunk", "empath", "good", "good", "#3f9d65"},
		{"lunatic", "imp", "good", "evil", "#8341b4"},
		{"imp", "imp", "evil", "evil", "#8341b4"},
		{"empath", "empath", "evil", "evil", "#8341b4"},
		{"empath", "empath", "", "", ""},
	} {
		t.Run(tc.role+tc.alignment, func(t *testing.T) {
			p := s.player("0")
			p.Role, p.ShownRole, p.Alignment = tc.role, tc.shown, tc.alignment
			self := Project(s, "0", false).Self
			if self.Role != tc.shown || self.Alignment != tc.wantSide || self.AuraColor != tc.wantColor {
				t.Fatalf("оформление раскрыло скрытую сторону: %+v", self)
			}
			// Чужая скрытая роль не должна менять моё приватное оформление.
			before, _ := json.Marshal(Project(s, "1", false))
			p.Role, p.ShownRole, p.Alignment = "soldier", "soldier", "good"
			after, _ := json.Marshal(Project(s, "1", false))
			if string(before) != string(after) {
				t.Fatal("чужая проекция зависит от скрытой роли")
			}
		})
	}
}

func TestRoleAuraIsPrivateAndAbsentBeforeDeal(t *testing.T) {
	s := candidateFixture(t)
	s.EnableRoleDeal()
	for _, id := range []string{"0", "1", "spectator", "moderator"} {
		data, _ := json.Marshal(Project(s, id, false))
		if strings.Contains(string(data), "auraColor") {
			t.Fatal("цвет доступен до получения карты")
		}
	}
	applyOK(t, s, "0", false, Command{Kind: "take_card", Number: 0})
	owner := Project(s, "0", false)
	if owner.Self == nil || owner.Self.AuraColor == "" {
		t.Fatal("владелец не получил цвет назначенной карты")
	}
	for _, id := range []string{"1", "spectator", "moderator"} {
		data, _ := json.Marshal(Project(s, id, false))
		if strings.Contains(string(data), "auraColor") {
			t.Fatal("цвет владельца раскрыт другому участнику")
		}
	}
}
