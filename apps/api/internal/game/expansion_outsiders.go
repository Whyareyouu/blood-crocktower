package game

import "slices"

func (s *State) expansionOutsiderNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "ogre":
		if err := s.targets(c.Targets, 1, true, p.ID); err != nil {
			return true, err
		}
		friend := s.player(c.Targets[0])
		if friend.Exiled {
			return true, ErrInvalid
		}
		if s.hasAbility(p, role) {
			x := s.expansionState()
			key := role + "|" + p.ID
			if x.Targets[key] != "" {
				return true, invalid("Огр уже выбрал друга.")
			}
			x.Targets[key] = friend.ID
			if friend.Alignment != "evil" || s.allowEvilChange(p) {
				p.Alignment = friend.Alignment
			}
		}
	case "snitch":
		if s.hasAbility(p, role) && s.active(p) {
			if len(c.Bluffs) == 0 {
				c.Bluffs = s.Bluffs
			}
			if len(c.Bluffs) != 3 {
				return true, invalid("Болтун даёт Приспешникам три роли для блефа.")
			}
			seen := map[string]bool{}
			for _, q := range s.Players {
				seen[q.Role], seen[q.ShownRole] = true, true
			}
			for _, bluff := range c.Bluffs {
				if !s.roleOnScript(bluff) || (RoleType(bluff) != "townsfolk" && RoleType(bluff) != "outsider") || seen[bluff] {
					return true, invalid("Блефом должна быть отдельная отсутствующая добрая роль.")
				}
				seen[bluff] = true
			}
			for i := range s.Players {
				q := &s.Players[i]
				if RoleType(q.Role) == "minion" && q.Alive && !q.Exiled {
					s.info(q.ID, Information{Role: role, Bluffs: slices.Clone(c.Bluffs), Text: "Три роли для блефа."})
				}
			}
		}
	case "damsel":
		if s.hasAbility(p, role) && s.active(p) {
			x := s.expansionState()
			for _, q := range s.Players {
				key := "damsel-notice|" + p.ID + "|" + q.ID
				if q.Alive && !q.Exiled && RoleType(q.Role) == "minion" && !x.Used[key] {
					x.Used[key] = true
					s.info(q.ID, Information{Role: role, Text: "В партии есть Дамочка."})
				}
			}
		}
	case "puzzlemaster":
		if err := s.targets(c.Targets, 1, true, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if q.Exiled {
			return true, ErrInvalid
		}
		if s.hasAbility(p, role) {
			x := s.expansionState()
			key := "puzzlemaster-drunk|" + p.ID
			if x.Targets[key] == "" {
				x.Targets[key] = q.ID
			}
		}
	default:
		return false, nil
	}
	return true, nil
}

func (s *State) expansionOutsiderDecision(p *Player, role, key string, c Command) Command {
	switch role {
	case "snitch":
		seen := map[string]bool{}
		for _, q := range s.Players {
			seen[q.Role], seen[q.ShownRole] = true, true
		}
		roles := append(s.pool("townsfolk"), s.pool("outsider")...)
		roles = slices.DeleteFunc(roles, func(role string) bool { return seen[role] })
		rng := s.rng("snitch/" + key)
		rng.Shuffle(len(roles), func(i, j int) { roles[i], roles[j] = roles[j], roles[i] })
		c.Bluffs = roles[:min(3, len(roles))]
	case "puzzlemaster":
		var townsfolk, others []string
		for _, q := range s.Players {
			if !q.Alive || q.Exiled || q.ID == p.ID {
				continue
			}
			if RoleType(q.Role) == "townsfolk" {
				townsfolk = append(townsfolk, q.ID)
			} else {
				others = append(others, q.ID)
			}
		}
		if len(townsfolk) == 0 {
			townsfolk = others
		}
		if len(townsfolk) != 0 {
			c.Targets = []string{townsfolk[s.rng("puzzlemaster/"+key).IntN(len(townsfolk))]}
		}
	}
	return c
}

func (s *State) expansionOutsiderNominationAllowed(p *Player) bool {
	return s.Expansion == nil || !s.hasAbility(p, "golem") || !s.Expansion.Used["golem|"+p.ID]
}

func (s *State) expansionOutsiderNomination(actor, target *Player, c Command) error {
	if !s.hasAbility(actor, "golem") {
		return nil
	}
	x := s.expansionState()
	key := "golem|" + actor.ID
	if x.Used[key] {
		return invalid("Лимит номинаций исчерпан.")
	}
	x.Used[key] = true
	if !s.active(actor) {
		return nil
	}
	role, _, err := s.registered(target, c)
	if err != nil || RoleType(role) == "demon" {
		return err
	}
	return s.kill(target, "golem", false, "")
}

func (s *State) expansionOutsiderRequiresVote(p *Player) bool {
	if !s.hasAbility(p, "zealot") || !p.PublicAlive || p.Exiled || s.livingVoters() < 5 || s.voudonActive() {
		return false
	}
	return !s.hasAbility(p, "butler") || s.Ballot != nil && s.Ballot.Hands[p.MasterID]
}

func (s *State) expansionOutsiderWinner(winner string) string {
	for i := range s.Players {
		p := &s.Players[i]
		if s.hasAbility(p, "heretic") && s.healthy(p) {
			if winner == "good" {
				winner = "evil"
			} else {
				winner = "good"
			}
		}
	}
	return winner
}

func (s *State) expansionOutsiderBuildNight(first bool) {
	if first {
		for _, p := range s.Players {
			if p.Alive && !p.Exiled && s.hasAbility(&p, "puzzlemaster") {
				s.NightQueue = append([]NightStep{{p.ID, "puzzlemaster"}}, s.NightQueue...)
			}
		}
	}
}

func (s *State) expansionOutsiderImpaired(p *Player, path map[string]bool) bool {
	if p == nil || s.Expansion == nil {
		return false
	}
	for i := range s.Players {
		q := &s.Players[i]
		if s.Expansion.Targets["puzzlemaster-drunk|"+q.ID] == p.ID && !q.Exiled && s.hasAbility(q, "puzzlemaster") && healthy(q) && !s.bmrImpairedSeen(q, path) && !s.snvImpairedWithBMRPath(q, path) {
			return true
		}
	}
	return false
}

func (s *State) expansionOutsiderDayAbility(p *Player, role string) string {
	if (role == "puzzlemaster" || s.hasAbility(p, "puzzlemaster")) && (s.Expansion == nil || !s.Expansion.Used["puzzlemaster-guess|"+p.ID]) {
		return "puzzlemaster"
	}
	if RoleType(role) == "minion" {
		for _, info := range s.Information[p.ID] {
			if info.Role == "damsel" {
				return "damsel"
			}
		}
	}
	return ""
}

func (s *State) expansionOutsiderCommand(actor *Player, storyteller bool, c Command) (bool, error) {
	if c.Ability != "damsel" && c.Ability != "puzzlemaster" {
		return false, nil
	}
	switch c.Kind {
	case "expansion_ability":
		target := s.player(c.TargetID)
		if actor == nil || !s.isDay() || !actor.PublicAlive || target == nil || target.Exiled {
			return true, ErrInvalid
		}
		if c.Ability == "damsel" {
			s.event("damsel_guess", actor.ID, target.ID, "Публично объявлена догадка о Дамочке.")
			if RoleType(actor.Role) != "minion" || s.Expansion != nil && s.Expansion.Used["damsel-guess"] {
				return true, nil
			}
			for i := range s.Players {
				p := &s.Players[i]
				if !s.hasAbility(p, "damsel") || !s.active(p) {
					continue
				}
				s.expansionState().Used["damsel-guess"] = true
				if p.ID == target.ID {
					winner := "evil"
					if target.Alignment == "evil" {
						winner = "good"
					}
					s.finish(winner, "Приспешник угадал, кто был Дамочкой.")
				}
			}
			return true, nil
		}
		if s.shownAbility(actor) != "puzzlemaster" && !s.hasAbility(actor, "puzzlemaster") {
			return true, ErrDenied
		}
		if !s.hasAbility(actor, "puzzlemaster") {
			return true, nil
		}
		x := s.expansionState()
		key := "puzzlemaster-guess|" + actor.ID
		if x.Used[key] {
			return true, ErrInvalid
		}
		x.Used[key], x.Targets[key] = true, target.ID
		if s.Program != nil {
			correct := s.expansionPuzzlemasterGuessed(actor, target.ID)
			var options []string
			for _, q := range s.Players {
				if !q.Exiled && (RoleType(q.Role) == "demon") == correct {
					options = append(options, q.ID)
				}
			}
			if len(options) != 0 {
				s.expansionPuzzlemasterAnswer(actor, options[s.rng(key).IntN(len(options))])
			}
		}
		return true, nil
	case "expansion_resolve":
		if c.Ability != "puzzlemaster" || !storyteller {
			return true, ErrDenied
		}
		p, target := s.player(c.PlayerID), s.player(c.TargetID)
		if p == nil || target == nil || target.Exiled || !s.isDay() || s.Expansion == nil {
			return true, ErrInvalid
		}
		guess := s.Expansion.Targets["puzzlemaster-guess|"+p.ID]
		if guess == "" || (RoleType(target.Role) == "demon") != s.expansionPuzzlemasterGuessed(p, guess) {
			return true, invalid("Подсказка должна учитывать догадку Головоломщика.")
		}
		s.expansionPuzzlemasterAnswer(p, target.ID)
		return true, nil
	default:
		return false, nil
	}
}

func (s *State) expansionPuzzlemasterGuessed(p *Player, id string) bool {
	return s.Expansion.Targets["puzzlemaster-drunk|"+p.ID] == id && s.active(p)
}

func (s *State) expansionPuzzlemasterAnswer(p *Player, id string) {
	delete(s.Expansion.Targets, "puzzlemaster-guess|"+p.ID)
	s.info(p.ID, Information{Role: "puzzlemaster", Targets: []string{id}, Text: "Вы узнали, что этот игрок — Демон."})
}
