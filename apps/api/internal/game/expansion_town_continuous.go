package game

import "slices"

func (s *State) expansionTownRecurringNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "cultleader":
		return true, s.expansionCultLeaderNight(p, c)
	case "huntsman", "lycanthrope":
		return true, s.expansionHunt(p, role, c)
	case "highpriestess":
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		if q := s.player(c.Targets[0]); !q.Alive || q.Exiled {
			return true, ErrInvalid
		}
		s.info(p.ID, Information{Role: role, Targets: c.Targets})
	case "king":
		if s.active(p) && !s.expansionState().Used["king-intro|"+p.ID] {
			for _, demon := range s.Players {
				if RoleType(demon.Role) == "demon" && demon.Alive && !demon.Exiled {
					s.info(demon.ID, Information{Role: role, Targets: []string{p.ID}, Text: "Вы узнали Короля."})
				}
			}
			s.Expansion.Used["king-intro|"+p.ID] = true
		}
		if !s.expansionKingLearns() {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if !q.Alive || q.Exiled {
			return true, ErrInvalid
		}
		learned, _, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		if (!s.healthy(p) || s.snvFalseInfo(p)) && RoleType(c.Role) != "" {
			learned = c.Role
		}
		if s.snvFalseInfo(p) && learned == q.Role {
			return true, ErrInvalid
		}
		s.info(p.ID, Information{Role: role, LearnedRole: learned})
	case "balloonist":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		learned, _, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		key := "balloonist|" + p.ID
		x := s.expansionState()
		team := RoleType(learned)
		if q.Exiled || s.active(p) && ((x.Targets[key] == team) != s.snvFalseInfo(p)) {
			return true, invalid("Выберите игрока с допустимым для подсказки типом роли.")
		}
		x.Targets[key] = team
		s.info(p.ID, Information{Role: role, Targets: c.Targets})
	case "choirboy", "farmer":
		if s.Expansion == nil || s.Expansion.Days[role+"-reaction|"+p.ID] != s.Day {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		key := role + "-reaction|" + p.ID
		if role == "choirboy" {
			if q.Exiled || s.healthy(p) && (s.expansionIsDemon(q) == s.snvFalseInfo(p)) {
				return true, ErrInvalid
			}
			s.info(p.ID, Information{Role: role, Targets: c.Targets})
		} else {
			if !q.Alive || q.Exiled || q.Alignment != "good" {
				return true, ErrInvalid
			}
			s.snvChangeRole(q, role, false)
		}
		delete(s.Expansion.Days, key)
	default:
		return false, nil
	}
	return true, nil
}

func (s *State) expansionKingLearns() bool {
	alive, dead := 0, 0
	for _, p := range s.Players {
		if !p.Exiled {
			if p.Alive {
				alive++
			} else {
				dead++
			}
		}
	}
	return dead >= alive
}

func (s *State) expansionTownRecurringDecision(p *Player, role, key string, c Command) Command {
	if role == "cultleader" {
		neighbors := s.bmrNeighbors(p)
		if len(neighbors) > 0 {
			c.TargetID = neighbors[s.rng("cultleader/"+key).IntN(len(neighbors))].ID
		}
		return c
	}
	if role == "huntsman" {
		options := s.expansionHuntsmanRoles()
		if len(options) > 0 {
			c.Text = options[s.rng("huntsman/"+key).IntN(len(options))]
		}
		return c
	}
	switch role {
	case "king", "balloonist", "farmer", "choirboy":
	default:
		return c
	}
	var options []string
	for _, q := range s.Players {
		if q.Exiled {
			continue
		}
		switch role {
		case "king":
			if q.Alive {
				options = append(options, q.ID)
			}
		case "farmer":
			if q.Alive && q.Alignment == "good" {
				options = append(options, q.ID)
			}
		case "choirboy":
			if s.expansionIsDemon(&q) != s.snvFalseInfo(p) {
				options = append(options, q.ID)
			}
		case "balloonist":
			registered, _, _ := s.registered(&q, c)
			previous := ""
			if s.Expansion != nil {
				previous = s.Expansion.Targets["balloonist|"+p.ID]
			}
			if (RoleType(registered) != previous) != s.snvFalseInfo(p) {
				options = append(options, q.ID)
			}
		}
	}
	if len(options) > 0 {
		c.Targets = []string{options[s.rng("recurring/"+key).IntN(len(options))]}
	}
	return c
}

func (s *State) expansionHuntsmanRoles() []string {
	var roles []string
	for _, role := range s.pool("townsfolk") {
		if !slices.ContainsFunc(s.Players, func(p Player) bool { return p.Role == role }) {
			roles = append(roles, role)
		}
	}
	return roles
}

func (s *State) expansionHunt(p *Player, role string, c Command) error {
	if role == "huntsman" && len(c.Targets) == 0 {
		return nil
	}
	usedKey := role + "|" + p.ID
	x := s.expansionState()
	if role == "huntsman" && !s.extraOnceAvailable(p, role, x.Used[usedKey]) {
		return ErrInvalid
	}
	if err := s.targets(c.Targets, 1, false, ""); err != nil {
		return err
	}
	q := s.player(c.Targets[0])
	if !q.Alive || q.Exiled {
		return ErrInvalid
	}
	if role == "huntsman" {
		x.Used[usedKey] = true
		s.extraAfterOnceUse(p, role)
	}
	s.bmrChoose(p, q)
	if !s.active(p) {
		return nil
	}
	if role == "lycanthrope" && q.Alignment == "good" {
		x.Days["lycanthrope-suppress"] = s.Day
		return s.kill(q, role, false, "")
	}
	if role == "huntsman" && q.Role == "damsel" {
		options := s.expansionHuntsmanRoles()
		choice := c.Role
		if s.Program != nil {
			choice = c.Text
		}
		if choice == "" && len(options) > 0 {
			choice = options[0]
		}
		if !slices.Contains(options, choice) {
			return invalid("Дамочке можно дать отсутствующую в партии роль Горожанина.")
		}
		s.snvChange(q, choice)
	}
	return nil
}

func (s *State) expansionLycanthropeSetup() {
	if !s.hasActiveRole("lycanthrope") {
		return
	}
	var good []string
	for _, p := range s.Players {
		if p.Alignment == "good" && RoleType(p.Role) != "traveller" {
			good = append(good, p.ID)
		}
	}
	if len(good) > 0 {
		selected := 0
		if s.Program != nil {
			selected = s.rng("lycanthrope/setup").IntN(len(good))
		}
		s.expansionState().Targets["lycanthrope-register"] = good[selected]
	}
}

func (s *State) expansionTownDeath(p *Player, cause string, wasHealthy bool) {
	if !s.isNight() {
		return
	}
	if s.ability(p) == "banshee" && cause == "demon" && wasHealthy {
		s.expansionState().Used["banshee|"+p.ID] = true
	}
	add := func(q *Player, role string) {
		s.expansionState().Days[role+"-reaction|"+q.ID] = s.Day
		s.NightQueue = slices.Insert(s.NightQueue, min(s.NightIndex+1, len(s.NightQueue)), NightStep{q.ID, role})
	}
	if s.ability(p) == "farmer" && wasHealthy {
		for _, q := range s.Players {
			if q.Alive && !q.Exiled && q.Alignment == "good" {
				add(p, "farmer")
				break
			}
		}
	}
	if s.ability(p) == "king" && cause == "demon" {
		for i := range s.Players {
			q := &s.Players[i]
			if s.ability(q) == "choirboy" && q.Alive && !q.Exiled {
				add(q, "choirboy")
			}
		}
	}
}

func (s *State) expansionBansheeAnnounced(p *Player) bool {
	return p != nil && !p.PublicAlive && !p.Exiled && s.ability(p) == "banshee" && s.Expansion != nil && s.Expansion.Used["banshee-announced|"+p.ID]
}

func (s *State) expansionBansheeVote(p *Player) bool {
	return s.expansionBansheeAnnounced(p) && s.healthy(p)
}

func (s *State) expansionCanNominate(p *Player) bool {
	if s.expansionBansheeVote(p) {
		return s.Extra == nil || s.Extra.Daily["banshee-nomination|"+p.ID] < 2
	}
	return p != nil && p.PublicAlive && !s.Nominators[p.ID]
}

func (s *State) expansionBansheePublish(p *Player) {
	if s.Expansion != nil && s.Expansion.Used["banshee|"+p.ID] && !s.Expansion.Used["banshee-announced|"+p.ID] {
		s.Expansion.Used["banshee-announced|"+p.ID] = true
		s.event("announcement", p.ID, "", "Способность Банши активирована.")
	}
}
