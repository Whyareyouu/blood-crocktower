package game

import (
	"fmt"
	"math/rand/v2"
)

func (s *State) expansionCultLeaderNight(p *Player, c Command) error {
	if !s.active(p) {
		return nil
	}
	neighbors := s.bmrNeighbors(p)
	if len(neighbors) == 0 {
		return nil
	}
	chosen := neighbors[0]
	if c.TargetID != "" {
		found := false
		for _, q := range neighbors {
			if q.ID == c.TargetID {
				chosen, found = q, true
			}
		}
		if !found {
			return invalid("Лидер культа принимает сторону живого соседа.")
		}
	}
	if chosen.Alignment != p.Alignment && (chosen.Alignment != "evil" || s.allowEvilChange(p)) {
		p.Alignment = chosen.Alignment
		s.info(p.ID, Information{Role: "alignment_change", Text: "Ваша сторона: " + fabledAlignmentRu(p.Alignment) + "."})
	}
	return nil
}

func (s *State) expansionCultOpen() bool {
	return s.Expansion != nil && s.Expansion.Days["cult-day"] == s.Day && s.Expansion.Targets["cult-owner"] != ""
}

func (s *State) expansionCultCommand(p *Player, c Command) (bool, error) {
	if c.Kind != "expansion_ability" || c.Ability != "cultleader" && c.Ability != "cult_join" {
		return false, nil
	}
	if p == nil || p.Exiled || !s.isDay() {
		return true, ErrInvalid
	}
	x := s.expansionState()
	if c.Ability == "cultleader" {
		if !p.Alive || s.shownAbility(p) != "cultleader" || x.Days["cult-day"] == s.Day {
			return true, ErrInvalid
		}
		x.Days["cult-day"], x.Targets["cult-owner"] = s.Day, p.ID
		s.event("announcement", p.ID, "", "Лидер культа приглашает вступить в культ.")
		return true, nil
	}
	if !s.expansionCultOpen() || x.Days["cult-joined|"+p.ID] == s.Day {
		return true, ErrInvalid
	}
	x.Days["cult-joined|"+p.ID] = s.Day
	s.event("announcement", p.ID, "", "Игрок вступил в культ.")
	owner := s.player(x.Targets["cult-owner"])
	if s.ability(owner) == "cultleader" && s.active(owner) {
		for _, q := range s.Players {
			if q.Alignment == "good" && !q.Exiled && x.Days["cult-joined|"+q.ID] != s.Day {
				return true, nil
			}
		}
		s.finish(owner.Alignment, "Все добрые игроки присоединились к культу.")
	}
	return true, nil
}

func (s *State) expansionWizardCommand(p *Player, c Command) (bool, error) {
	if c.Kind != "expansion_ability" || c.Ability != "wizard" {
		return false, nil
	}
	if p == nil || !p.Alive || p.Exiled || !s.isDay() || s.shownAbility(p) != "wizard" {
		return true, ErrInvalid
	}
	q := s.player(c.TargetID)
	switch c.QuestionID {
	case "townsfolk_count":
		if c.TargetID != "" {
			return true, ErrInvalid
		}
	case "night_protection":
		if q == nil || !q.PublicAlive || q.Exiled {
			return true, ErrInvalid
		}
	default:
		return true, ErrInvalid
	}
	x := s.expansionState()
	key := "wizard|" + p.ID
	if x.Used[key] {
		return true, nil
	}
	x.Used[key] = true
	granted := false
	if s.active(p) && s.ability(p) == "wizard" {
		if s.Program != nil {
			granted = s.rng(key).IntN(2) == 0
		} else {
			granted = rand.IntN(2) == 0
		}
	}
	if !granted {
		s.info(p.ID, Information{Role: "wizard", Text: "Желание отклонено."})
		return true, nil
	}
	s.bmrEffect(p, p.ID, "drunk", s.Day+1)
	info := Information{Role: "wizard", Text: "Желание исполнено. Вы пьяны до следующего заката."}
	if c.QuestionID == "night_protection" {
		x.Days["wizard-protection|"+q.ID] = s.Day + 1
		info.Targets = []string{q.ID}
		s.event("announcement", "", "", "Загаданное желание касается ближайшей ночи.")
	} else {
		n := 0
		for _, player := range s.Players {
			if player.Alive && !player.Exiled && RoleType(player.Role) == "townsfolk" {
				n++
			}
		}
		info.Text += fmt.Sprintf(" Живых Горожан: %d.", n)
		s.event("announcement", "", "", "Загаданное желание касается сведений о Горожанах.")
	}
	s.info(p.ID, info)
	return true, nil
}
