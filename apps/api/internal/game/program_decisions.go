package game

import "encoding/json"

// programDecision supplies only Storyteller discretion. Mandatory player
// targets are read from saved orders, including an explicit empty/pass order.
func (s *State) programDecision(step NightStep, key string) (Command, bool) {
	return s.programDecisionWithChoice(step, key, nil)
}

func (s *State) programDecisionWithChoice(step NightStep, key string, choice *Command) (Command, bool) {
	p := s.player(step.PlayerID)
	role := step.Role
	rng := s.rng(key)
	c := Command{Kind: "night_resolve"}
	owner, action := s.nightAction(step)
	needsChoice := owner != ""
	if needsChoice {
		if choice == nil {
			order, found := s.programNightOrder(step, owner, action.Ability)
			if !found {
				return c, false
			}
			choice = &order
		}
		c.Targets, c.Role, c.Yes, c.Text = choice.Targets, choice.Role, choice.Yes, choice.Text
		c.Assignments = choice.Assignments
		c.RoleChoices = choice.RoleChoices
		if role == "barber" {
			c.TargetID = owner
			return c, true
		}
	}
	players := append([]Player{}, s.Players...)
	rng.Shuffle(len(players), func(i, j int) { players[i], players[j] = players[j], players[i] })
	good := []string{}
	for _, r := range append(s.pool("townsfolk"), s.pool("outsider")...) {
		good = append(good, r)
	}
	for attempt := 0; attempt < 100; attempt++ {
		candidate := c
		candidate.Number = rng.IntN(len(s.Players) + 1)
		candidate.Yes = c.Yes
		if !needsChoice || role == "fortuneteller" || (role == "seamstress" && len(c.Targets) != 0) {
			candidate.Yes = rng.IntN(2) == 1
		}
		switch role {
		case "ojo":
			candidate = s.expansionOjoDecision(p, key, candidate)
		case "harlot":
			if len(c.Targets) != 1 {
				return c, false
			}
			candidate.Yes = s.Program.Consents[c.Targets[0]+"|"+p.ID]
			candidate.Number = 1 + rng.IntN(2)
		case "washerwoman", "librarian", "investigator":
			team := map[string]string{"washerwoman": "townsfolk", "librarian": "outsider", "investigator": "minion"}[role]
			matching := []Player{}
			for _, q := range players {
				role, _, _ := s.registered(&q, c)
				if RoleType(role) == team {
					q.Role = role
					matching = append(matching, q)
				}
			}
			if role == "librarian" && len(matching) == 0 {
				candidate.Targets = nil
				break
			}
			if len(matching) == 0 {
				// Keep an eligible witness when optional registration hid every match.
				for _, q := range players {
					if RoleType(q.Role) == team {
						matching = append(matching, q)
						candidate.Registration = map[string]string{q.ID: q.Role}
						break
					}
				}
			}
			q := players[rng.IntN(len(players))]
			if len(matching) > 0 {
				q = matching[rng.IntN(len(matching))]
			}
			other := players[rng.IntN(len(players))]
			if q.ID == other.ID {
				continue
			}
			candidate.Targets = []string{q.ID, other.ID}
			candidate.Role = q.Role
			if RoleType(candidate.Role) != team {
				candidate.Role = s.pool(team)[0]
			}
		case "grandmother":
			for _, q := range players {
				role, side, _ := s.registered(&q, c)
				if q.ID != p.ID && side == "good" {
					candidate.Targets = []string{q.ID}
					candidate.Role = role
					break
				}
			}
		case "eviltwin":
			for _, q := range players {
				if q.Alignment != p.Alignment {
					candidate.Targets = []string{q.ID}
					break
				}
			}
		case "apprentice":
			team := "townsfolk"
			if p.Alignment == "evil" {
				team = "minion"
			}
			roles := s.pool(team)
			candidate.Role = roles[rng.IntN(len(roles))]
		case "barista":
			candidate.Targets = []string{players[rng.IntN(len(players))].ID}
			candidate.Number = 1 + rng.IntN(2)
		case "sailor", "innkeeper":
			if len(c.Targets) == 0 {
				return c, false
			}
			options := append([]string{}, c.Targets...)
			if role == "sailor" {
				options = append(options, p.ID)
			}
			candidate.TargetID = options[rng.IntN(len(options))]
		case "imp":
			if len(c.Targets) == 1 && s.healthy(p) {
				candidate.TargetID = s.programMayorTarget(s.player(c.Targets[0]), key)
			}
			minions := []string{}
			for _, q := range players {
				if q.Alive && !q.Exiled && RoleType(q.Role) == "minion" {
					minions = append(minions, q.ID)
				}
			}
			if len(minions) > 0 {
				candidate.SuccessorID = minions[rng.IntN(len(minions))]
			}
		case "vigormortis":
			if len(c.Targets) > 0 {
				neighbors := s.snvTownsfolkNeighbors(s.player(c.Targets[0]))
				if len(neighbors) > 0 {
					candidate.TargetID = neighbors[rng.IntN(len(neighbors))].ID
				}
			}
		case "dreamer":
			if len(c.Targets) != 1 {
				return c, false
			}
			role, _, _ := s.registered(s.player(c.Targets[0]), c)
			evil := append(s.pool("minion"), s.pool("demon")...)
			candidate.Bluffs = []string{good[rng.IntN(len(good))], evil[rng.IntN(len(evil))]}
			if s.snvActive(p) && !s.snvFalseInfo(p) {
				if alignment(role) == "good" {
					candidate.Bluffs[0] = role
				} else {
					candidate.Bluffs[1] = role
				}
			}
		case "tinker":
			candidate.Yes = s.rng("tinker/"+key).IntN(4) == 0
		case "sage":
			options := []Player{}
			for _, q := range players {
				if !s.snvFalseInfo(p) || RoleType(q.Role) != "demon" {
					options = append(options, q)
				}
			}
			if len(options) < 2 {
				return c, false
			}
			first := options[rng.IntN(len(options))]
			if !s.snvFalseInfo(p) {
				for _, q := range players {
					if RoleType(q.Role) == "demon" {
						first = q
						break
					}
				}
			}
			second := options[rng.IntN(len(options))]
			if first.ID == second.ID {
				continue
			}
			candidate.Targets = []string{first.ID, second.ID}
		case "sweetheart":
			candidate.Targets = []string{players[rng.IntN(len(players))].ID}
		case "gossip":
			candidate.Yes = s.Program.Gossip[p.ID]
			for _, q := range players {
				if q.Alive && !q.Exiled {
					candidate.Targets = []string{q.ID}
					break
				}
			}
		}
		candidate = s.expansionTownDecision(p, role, key, candidate)
		candidate = s.expansionTownRecurringDecision(p, role, key, candidate)
		candidate = s.expansionTeamDecision(p, role, key, candidate)
		candidate = s.expansionOutsiderDecision(p, role, key, candidate)
		candidate = s.expansionMinionDecision(p, role, key, candidate)
		// The existing role resolver is the source of legality and truth. Trying
		// a detached state also handles Vortox's mandatory false information.
		data, _ := json.Marshal(s)
		var probe State
		_ = json.Unmarshal(data, &probe)
		if err := probe.resolveStep(probe.player(p.ID), role, candidate); err == nil {
			return candidate, true
		}
	}
	return c, false
}

func (s *State) programNightOrder(step NightStep, owner, ability string) (Command, bool) {
	// Older saved games contain a sequence of choices for repeated wakes.
	occurrence := 0
	for i := 0; i < s.NightIndex; i++ {
		if s.NightQueue[i] == step {
			occurrence++
		}
	}
	for _, order := range s.Program.Orders[owner] {
		if order.Ability == ability {
			if occurrence == 0 {
				return order, true
			}
			occurrence--
		}
	}
	return Command{}, false
}
