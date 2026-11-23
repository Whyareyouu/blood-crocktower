package game

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestRoleAuraUsesOnlyShownRoleType(t *testing.T) {
	s := fixture(t, "drunk", "saint", "chef", "baron", "imp")
	for _, tc := range []struct {
		role, shown, alignment, wantSide, wantColor string
	}{
		{"drunk", "empath", "good", "good", "#3f9d65"},
		{"empath", "empath", "good", "good", "#3f9d65"},
		{"empath", "empath", "evil", "evil", "#3f9d65"},
		{"saint", "saint", "good", "good", "#528fc5"},
		{"baron", "baron", "evil", "evil", "#b14767"},
		{"lunatic", "imp", "good", "evil", "#8341b4"},
		{"imp", "imp", "evil", "evil", "#8341b4"},
		{"barista", "barista", "good", "good", "#b98a42"},
		{"barista", "barista", "evil", "evil", "#b98a42"},
		{"empath", "duchess", "good", "good", "#53b6ad"},
		{"empath", "", "good", "good", ""},
		{"empath", "unknown", "good", "good", ""},
	} {
		t.Run(tc.role+"/"+tc.shown+"/"+tc.alignment, func(t *testing.T) {
			p := s.player("0")
			p.Role, p.ShownRole, p.Alignment = tc.role, tc.shown, tc.alignment
			self := Project(s, "0", false).Self
			if self.Role != tc.shown || self.Alignment != tc.wantSide || self.AuraColor != tc.wantColor {
				t.Fatalf("оформление не соответствует показанной карте: %+v", self)
			}
			// Публичная роль Странника видна всем, приватное оформление остаётся у владельца.
			if RoleType(tc.role) == "traveller" {
				if guest := Project(s, "spectator", false); guest.Self != nil {
					t.Fatal("зритель получил чужую карту")
				}
				return
			}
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
