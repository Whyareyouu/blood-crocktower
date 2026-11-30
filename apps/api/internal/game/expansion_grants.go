package game

import "slices"

var alchemistChoices = []string{"poisoner", "fearmonger", "wraith", "goblin", "organgrinder"}
var boffinChoices = []string{"empath", "monk", "butler", "villageidiot", "steward"}

func (s *State) expansionFreeAbility(choices []string, role string) bool {
	return slices.Contains(choices, role) && s.roleOnScript(role) && !slices.ContainsFunc(s.Players, func(p Player) bool {
		return !p.Exiled && p.Role == role
	})
}

func (s *State) expansionChooseGrant(choices []string, key string) string {
	var available []string
	for _, role := range choices {
		if s.expansionFreeAbility(choices, role) {
			available = append(available, role)
		}
	}
	if len(available) > 0 {
		if s.Program != nil {
			return available[s.rng(key).IntN(len(available))]
		}
		return available[0]
	}
	return ""
}

func (s *State) expansionGrantNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "alchemist", "boffin":
	default:
		return false, nil
	}
	x := s.expansionState()
	key := "granted|" + p.ID
	options := alchemistChoices
	if role == "boffin" {
		key = "boffin|" + p.ID
		options = boffinChoices
	}
	if x.Targets[key] != "" {
		return true, nil
	}
	learned := c.Role
	if learned == "" {
		learned = s.expansionChooseGrant(options, key)
	}
	if learned == "" {
		return true, nil
	}
	if !s.expansionFreeAbility(options, learned) {
		return true, invalid("Выберите допустимую способность персонажа вне игры.")
	}
	x.Targets[key] = learned
	s.info(p.ID, Information{Role: role, LearnedRole: learned})
	if role == "alchemist" {
		if roleCatalog[learned].Night.First != nil && s.active(p) {
			s.snvInsertStep(p.ID, learned)
		}
	} else {
		for i := range s.Players {
			q := &s.Players[i]
			if q.Alive && RoleType(q.Role) == "demon" && !q.Exiled && s.active(p) {
				s.info(q.ID, Information{Role: role, LearnedRole: learned, Text: "Вы получили дополнительную способность."})
				if roleCatalog[learned].Night.First != nil {
					s.snvInsertStep(q.ID, learned)
				}
			}
		}
	}
	return true, nil
}

func (s *State) expansionBoffinGift(p *Player) string {
	if p == nil || RoleType(p.Role) != "demon" || s.Expansion == nil {
		return ""
	}
	for i := range s.Players {
		source := &s.Players[i]
		if source.Role == "boffin" && s.active(source) {
			if gift := s.Expansion.Targets["boffin|"+source.ID]; gift != "" {
				return gift
			}
		}
	}
	return ""
}

func (s *State) expansionAfterExecuted(p *Player) {
	if p == nil || p.Alive {
		return
	}
	for i := range s.Players {
		q := &s.Players[i]
		if q.Role != "cannibal" || !q.Alive || q.Exiled {
			continue
		}
		x := s.expansionState()
		key := "granted|" + q.ID
		previous := x.Targets[key]
		delete(x.Used, "cannibal-poison|"+q.ID)
		if p.Alignment == "evil" {
			x.Used["cannibal-poison|"+q.ID] = true
			x.Targets[key] = s.expansionChooseGrant([]string{"empath", "monk", "steward"}, "cannibal/"+s.decisionKey())
		} else {
			x.Targets[key] = s.ability(p)
		}
		delete(s.extras().Used, "first|"+q.ID+"|"+previous)
		delete(s.extras().Used, "first|"+q.ID+"|"+x.Targets[key])
	}
}

func (s *State) expansionGrantImpaired(p *Player) bool {
	if s.Expansion == nil {
		return false
	}
	x := s.Expansion
	return p.Role == "cannibal" && x.Used["cannibal-poison|"+p.ID] || x.Targets["plague-poison"] == p.ID && x.Days["plague-poison"] == s.Day
}

func (s *State) expansionPlagueDeath(p *Player, wasHealthy bool) {
	if wasHealthy && s.hasAbility(p, "plaguedoctor") {
		s.expansionState().Used["plague-agent-poisoner"] = true
	}
}

func (s *State) expansionPlagueNight() {
	if s.Expansion == nil || !s.Expansion.Used["plague-agent-poisoner"] {
		return
	}
	var candidates []string
	for _, p := range s.Players {
		if p.Alive && !p.Exiled {
			candidates = append(candidates, p.ID)
		}
	}
	if len(candidates) == 0 {
		return
	}
	pick := 0
	if s.Program != nil {
		pick = s.rng("plague/" + s.decisionKey()).IntN(len(candidates))
	}
	s.Expansion.Targets["plague-poison"] = candidates[pick]
	s.Expansion.Days["plague-poison"] = s.Day
}
