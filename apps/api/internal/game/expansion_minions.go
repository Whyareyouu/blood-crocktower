package game

import (
	"slices"
	"time"
)

func (s *State) expansionMinionSetup() {
	outsiders := 0
	hasXaan := false
	for _, p := range s.Players {
		if RoleType(p.Role) == "outsider" {
			outsiders++
		}
		hasXaan = hasXaan || p.Role == "xaan"
	}
	if hasXaan {
		s.expansionState().Days["xaan"] = outsiders
	}
}

func (s *State) expansionMinionNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "organgrinder":
		if c.Yes && s.active(p) {
			s.bmrEffect(p, p.ID, "drunk", s.Day)
		}
		return true, nil
	case "widow":
		return true, s.expansionWidowNight(p, c)
	case "xaan":
		if s.Expansion != nil && s.Expansion.Days["xaan"] == s.Day && s.active(p) {
			for _, q := range s.Players {
				if RoleType(q.Role) == "townsfolk" && !q.Exiled {
					s.bmrEffect(p, q.ID, "poison", s.Day)
				}
			}
		}
		return true, nil
	case "fearmonger":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if q.Exiled {
			return true, ErrInvalid
		}
		s.bmrChoose(p, q)
		if s.active(p) {
			x := s.expansionState()
			key := "fearmonger|" + p.ID
			if x.Targets[key] != q.ID {
				x.Targets[key] = q.ID
				x.Days[key] = s.Day
			}
		}
		return true, nil
	case "wraith":
		return true, nil
	case "vizier":
		s.expansionState().Days["vizier|"+p.ID] = s.Day
		return true, nil
	}
	return false, nil
}

func (s *State) expansionMinionDecision(p *Player, role, key string, c Command) Command {
	if role != "widow" {
		return c
	}
	var good []string
	for _, q := range s.Players {
		if q.ID != p.ID && q.Alignment == "good" && q.Alive && !q.Exiled {
			good = append(good, q.ID)
		}
	}
	if len(good) > 0 {
		c.TargetID = good[s.rng("widow/"+key).IntN(len(good))]
	}
	return c
}

func (s *State) expansionWidowSnapshot() Information {
	return Information{Day: s.Day, Role: "widow", Grimoire: s.grimoirePlayerSnapshot(), RedHerring: s.RedHerring, Bluffs: slices.Clone(s.Bluffs)}
}

func (s *State) expansionWidowPreview(p *Player, now time.Time) []Information {
	if p.Role != "widow" {
		return nil
	}
	action := s.availableNightAction(p.ID, now)
	if action == nil || action.Ability != "widow" {
		return nil
	}
	return []Information{s.expansionWidowSnapshot()}
}

func (s *State) expansionWidowNight(p *Player, c Command) error {
	if err := s.targets(c.Targets, 1, false, ""); err != nil {
		return err
	}
	target := s.player(c.Targets[0])
	if target.Exiled {
		return ErrInvalid
	}
	recipient := s.player(c.TargetID)
	if c.TargetID != "" && (recipient == nil || recipient.Alignment != "good" || !recipient.Alive || recipient.Exiled) {
		return invalid("О Вдове узнаёт живой добрый игрок.")
	}
	if recipient == nil {
		for i := range s.Players {
			q := &s.Players[i]
			if q.Alignment == "good" && q.Alive && !q.Exiled {
				recipient = q
				break
			}
		}
	}
	s.info(p.ID, s.expansionWidowSnapshot())
	s.bmrChoose(p, target)
	if s.active(p) {
		s.bmrEffect(p, target.ID, "poison", -1)
		if recipient != nil && s.active(p) {
			s.info(recipient.ID, Information{Role: "widow", Text: "В партии есть Вдова."})
		}
	}
	return nil
}

func (s *State) expansionMinionRecordWake(p *Player, role string) {
	if p == nil || p.Alignment != "evil" || s.bmrHas(p, "exorcised") {
		return
	}
	switch role {
	case "wraith", "vizier", "xaan", "gossip", "tinker", "moonchild":
		return
	}
	for i := range s.Players {
		q := &s.Players[i]
		if q.ID != p.ID && s.ability(q) == "wraith" && s.active(q) {
			s.info(q.ID, Information{Role: "wraith", Targets: []string{p.ID}, Text: "Этой ночью проснулся игрок."})
			s.bmr().Woke[q.ID] = true
		}
	}
}

func (s *State) expansionMinionDawn() {
	if s.Expansion == nil {
		return
	}
	for _, p := range s.Players {
		if s.Expansion.Days["fearmonger|"+p.ID] == s.Day {
			s.event("announcement", "", "", "Страшила выбрал нового игрока.")
		}
		if p.Role == "vizier" && s.Expansion.Days["vizier|"+p.ID] == s.Day {
			s.event("announcement", p.ID, "", p.Name+" — Визирь.")
		}
	}
}

func (s *State) expansionMinionProtects(p *Player, cause string) bool {
	return cause != "assassin" && s.isDay() && !s.expansionBabyHolder(p) && s.ability(p) == "vizier" && s.active(p)
}

func (s *State) expansionMinionExecutionWin(p *Player) bool {
	if p == nil || s.Expansion == nil {
		return false
	}
	if s.ability(p) == "goblin" && s.active(p) && s.Expansion.Days["goblin|"+p.ID] == s.Day {
		s.finish(p.Alignment, "Казнён Гоблин, объявивший свою роль.")
		return true
	}
	for i := len(s.History) - 1; i >= 0; i-- {
		event := s.History[i]
		if event.Day != s.Day {
			break
		}
		if event.Kind != "nomination" || event.TargetID != p.ID {
			continue
		}
		nominator := s.player(event.PlayerID)
		if s.Expansion.Targets["fearmonger|"+event.PlayerID] == p.ID && s.ability(nominator) == "fearmonger" && s.active(nominator) {
			winner := "evil"
			if p.Alignment == "evil" {
				winner = "good"
			}
			s.finish(winner, "Казнён игрок, которого выбрал и номинировал Страшила.")
			return true
		}
		break
	}
	return false
}

func (s *State) expansionGoblinCanClaim(p *Player) bool {
	if s.Script != "experimental" || p == nil || !p.PublicAlive || p.Exiled || !s.isDay() || s.Winner != "" {
		return false
	}
	if s.Expansion != nil && s.Expansion.Days["goblin|"+p.ID] == s.Day {
		return false
	}
	if s.Pending != nil && s.Pending.Kind == "nomination" && s.Pending.TargetID == p.ID {
		return true
	}
	if s.Phase != "day" && s.Phase != "vote_preparation" {
		return false
	}
	for _, nominee := range s.Nominees {
		if nominee.NomineeID == p.ID && !nominee.Completed {
			return true
		}
	}
	return false
}

func (s *State) expansionVizierOpensWindow(targetID string) bool {
	if s.ExecutedID != "" {
		return false
	}
	for _, p := range s.Players {
		if p.Role == "vizier" && p.PublicAlive && !p.Exiled {
			s.expansionState().Targets["vizier-window"] = targetID
			return true
		}
	}
	return false
}

func (s *State) expansionVizierClosesWindow() {
	if s.Expansion != nil {
		delete(s.Expansion.Targets, "vizier-window")
	}
}

func (s *State) expansionVizierTarget() string {
	if s.CandidateVoting {
		if s.Phase == "vote_preparation" && s.Expansion != nil {
			return s.Expansion.Targets["vizier-window"]
		}
		return ""
	}
	if s.Phase == "nominations" && s.Pending == nil {
		for i := len(s.History) - 1; i >= 0; i-- {
			event := s.History[i]
			if event.Day != s.Day || event.Kind == "nomination" {
				break
			}
			if event.Kind == "ballot" {
				return event.TargetID
			}
		}
	}
	return ""
}

func (s *State) expansionVizierCanExecute(p *Player) bool {
	return p != nil && p.Role == "vizier" && p.PublicAlive && !p.Exiled && s.ExecutedID == "" && s.expansionVizierTarget() != ""
}

func (s *State) expansionMinionCommand(actor *Player, storyteller bool, c Command) (bool, error) {
	if c.Kind != "expansion_ability" {
		return false, nil
	}
	switch c.Ability {
	case "goblin":
		if storyteller || !s.expansionGoblinCanClaim(actor) {
			return true, ErrInvalid
		}
		s.expansionState().Days["goblin|"+actor.ID] = s.Day
		s.event("announcement", actor.ID, "", actor.Name+" заявляет, что он Гоблин.")
		return true, nil
	case "vizier":
		if storyteller || !s.expansionVizierCanExecute(actor) {
			return true, ErrInvalid
		}
		targetID := s.expansionVizierTarget()
		s.event("announcement", actor.ID, targetID, "Визирь предлагает немедленно казнить выбранного игрока.")
		if !s.active(actor) {
			return true, nil
		}
		for i := len(s.History) - 1; i >= 0; i-- {
			event := s.History[i]
			if event.Day != s.Day {
				break
			}
			if event.Kind == "vote" && event.TargetID == targetID && event.Yes {
				voter := s.player(event.PlayerID)
				if voter != nil && voter.Alignment == "good" {
					s.expansionVizierClosesWindow()
					s.execute(s.player(targetID))
					if s.Winner == "" {
						s.Phase = "dusk"
					}
					break
				}
			}
		}
		return true, nil
	}
	return false, nil
}
