package game

import "encoding/json"

// programDecision supplies only Storyteller discretion. Mandatory player
// targets are read from saved orders, including an explicit empty/pass order.
func (s *State) programDecision(step NightStep, key string) (Command, bool) {
	p := s.player(step.PlayerID)
	role := step.Role
	rng := s.rng(key)
	c := Command{Kind: "night_resolve"}
	choiceRole := role
	needsChoice := false
	switch role {
	case "poisoner", "monk", "butler", "imp", "fortuneteller", "ravenkeeper", "sailor", "innkeeper", "courtier", "exorcist", "devilsadvocate", "gambler", "professor", "assassin", "chambermaid", "zombuul", "pukka", "shabaloth", "po", "dreamer", "snakecharmer", "seamstress", "philosopher", "witch", "cerenovus", "pithag", "fanggu", "nodashii", "vigormortis", "vortox", "bureaucrat", "thief", "bonecollector", "harlot":
		needsChoice = true
	case "godfather":
		needsChoice = s.Phase != "first_night" && s.bmr().PreviousOutsiderDeath
	case "lunatic":
		needsChoice = s.Phase != "first_night"
		choiceRole = p.ShownRole
	case "barber":
		needsChoice = true
	}
	if needsChoice {
		owner := p.ID
		if role == "barber" {
			for _, q := range s.Players {
				if q.Alive && RoleType(q.Role) == "demon" {
					owner = q.ID
					break
				}
			}
		}
		found := false
		// Multiple orders let Barista and gained abilities choose separately.
		occurrence := 0
		for i := 0; i < s.NightIndex; i++ {
			if s.NightQueue[i] == step {
				occurrence++
			}
		}
		for _, order := range s.Program.Orders[owner] {
			if order.Ability == choiceRole {
				if occurrence > 0 {
					occurrence--
					continue
				}
				c.Targets = append([]string{}, order.Targets...)
				c.Role = order.Role
				c.Yes = order.Yes
				c.Text = order.Text
				if role == "barber" {
					c.TargetID = owner
				}
				found = true
				break
			}
		}
		if !found {
			if s.Program.Timing != nil {
				switch role {
				case "courtier", "professor", "assassin", "seamstress", "philosopher", "bonecollector":
					return c, true
				}
			}
			return c, false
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
		if !needsChoice {
			candidate.Yes = rng.IntN(2) == 1
		}
		switch role {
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
				if RoleType(q.Role) == team {
					matching = append(matching, q)
				}
			}
			if role == "librarian" && len(matching) == 0 {
				candidate.Targets = nil
				break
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
				if q.ID != p.ID && q.Alignment == "good" {
					candidate.Targets = []string{q.ID}
					candidate.Role = q.Role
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
			minions := []string{}
			for _, q := range players {
				if q.Alive && RoleType(q.Role) == "minion" {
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
			q := s.player(c.Targets[0])
			evil := append(s.pool("minion"), s.pool("demon")...)
			candidate.Bluffs = []string{good[rng.IntN(len(good))], evil[rng.IntN(len(evil))]}
			if !s.snvFalseInfo(p) {
				if q.Alignment == "good" {
					candidate.Bluffs[0] = q.Role
				} else {
					candidate.Bluffs[1] = q.Role
				}
			}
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
			candidate.Targets = []string{players[rng.IntN(len(players))].ID}
		case "lunatic":
			if s.Phase == "first_night" {
				candidate.Bluffs = append([]string{}, s.Bluffs...)
				candidate.Text = "Вам показаны роли для блефа."
			}
		}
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
