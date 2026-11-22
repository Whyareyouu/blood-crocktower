package game

import "sort"

func startingMinions(players int) int { return max(1, 1+(players-7)/3) }

// ExpansionState stores role-specific reminders in the authoritative save.
type ExpansionState struct {
	Used    map[string]bool   `json:"used"`
	Targets map[string]string `json:"targets"`
	Days    map[string]int    `json:"days"`
}

func (s *State) expansionState() *ExpansionState {
	if s.Expansion == nil {
		s.Expansion = &ExpansionState{}
	}
	x := s.Expansion
	if x.Used == nil {
		x.Used = map[string]bool{}
	}
	if x.Targets == nil {
		x.Targets = map[string]string{}
	}
	if x.Days == nil {
		x.Days = map[string]int{}
	}
	return x
}

// Only roles with registered handlers enter the engine's assignment pool.
func expansionRoleImplemented(role string) bool {
	switch role {
	case "ojo", "princess", "alsaahir", "fisherman",
		"balloonist", "highpriestess", "king", "choirboy", "farmer",
		"kazali", "summoner",
		"bountyhunter", "magician", "poppygrower",
		"yaggababble", "mezepheles", "harpy", "pixie",
		"lycanthrope", "huntsman",
		"banshee",
		"organgrinder",
		"cultleader", "wizard",
		"alchemist", "cannibal", "boffin", "plaguedoctor",
		"marionette",
		"engineer",
		"hatter",
		"amnesiac", "atheist",
		"psychopath", "boomdandy", "politician",
		"lilmonsta",
		"hermit",
		"steward", "knight", "noble", "shugenja", "general", "villageidiot", "nightwatchman", "preacher", "acrobat",
		"ogre", "golem", "heretic", "snitch", "zealot", "damsel", "puzzlemaster",
		"widow", "xaan", "wraith", "fearmonger", "goblin", "vizier":
		return true
	default:
		return false
	}
}

func (s *State) expansionOjoTarget(role, choice string) (*Player, error) {
	if !s.roleOnScript(role) || RoleType(role) == "traveller" || RoleType(role) == "fabled" {
		return nil, invalid("Охо выбирает обычного персонажа из сценария.")
	}
	var matches []*Player
	for i := range s.Players {
		q := &s.Players[i]
		if q.Role == role && !q.Exiled {
			matches = append(matches, q)
		}
	}
	if len(matches) > 0 {
		if choice != "" {
			for _, q := range matches {
				if q.ID == choice {
					return q, nil
				}
			}
		}
		return matches[0], nil
	}
	q := s.player(choice)
	if q == nil || !q.Alive || q.Exiled {
		return nil, invalid("Если персонажа нет, Рассказчик выбирает живого игрока.")
	}
	return q, nil
}

func (s *State) expansionOjoDecision(p *Player, key string, c Command) Command {
	var matching, living []string
	for _, q := range s.Players {
		if q.Exiled {
			continue
		}
		if q.Role == c.Role {
			matching = append(matching, q.ID)
		}
		if q.Alive && q.ID != p.ID {
			living = append(living, q.ID)
		}
	}
	if len(matching) > 0 {
		c.TargetID = matching[s.rng("ojo/"+key).IntN(len(matching))]
	} else if len(living) > 0 {
		c.TargetID = living[s.rng("ojo/"+key).IntN(len(living))]
	}
	return c
}

func (s *State) expansionDemonNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "lilmonsta":
		return true, s.expansionBabyNight(p, c)
	case "summoner":
		return true, s.expansionSummonerNight(p, c)
	case "kazali":
		if s.Phase == "first_night" {
			return true, s.expansionKazaliSetup(p, c.Assignments)
		}
		if !s.active(p) || s.bmrHas(p, "exorcised") {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		s.bmrChoose(p, q)
		if q.Exiled || !s.active(p) {
			return true, nil
		}
		return true, s.expansionDemonKill(q, c.TargetID)
	case "ojo":
	default:
		return false, nil
	}
	if s.bmrHas(p, "exorcised") || !s.active(p) {
		return true, nil
	}
	target, err := s.expansionOjoTarget(c.Role, c.TargetID)
	if err != nil {
		return true, err
	}
	return true, s.expansionDemonKill(target, c.SuccessorID)
}

func (s *State) expansionDemonKill(target *Player, redirect string) error {
	if s.mayorCanRedirect(target) {
		if s.Program != nil {
			redirect = s.programMayorTarget(target, s.decisionKey())
		}
		if redirect != "" {
			target = s.player(redirect)
			if target == nil || target.Exiled {
				return ErrInvalid
			}
		}
	}
	if !target.Alive || s.protectedFromDemon(target) || (s.ability(target) == "soldier" && s.active(target)) {
		return nil
	}
	return s.kill(target, "demon", false, "")
}

func (s *State) expansionKazaliChoices(p *Player, choices []Assignment) error {
	if len(choices) != startingMinions(s.aliveCount()) {
		return invalid("Казали выбирает начальный состав Приспешников.")
	}
	players, roles := map[string]bool{}, map[string]bool{}
	for _, c := range choices {
		q := s.player(c.PlayerID)
		if q == nil || p.ID == q.ID || !q.Alive || q.Exiled || RoleType(q.Role) == "traveller" || players[q.ID] || roles[c.Role] || RoleType(c.Role) != "minion" || !s.roleOnScript(c.Role) || !s.roleAllowedInMode(c.Role) || c.Role == "summoner" || c.Role == "marionette" || c.Alignment != "" || c.ShownRole != "" {
			return invalid("Выберите разных обычных игроков и разные роли Приспешников.")
		}
		players[q.ID], roles[c.Role] = true, true
	}
	return nil
}

func (s *State) expansionKazaliSetup(p *Player, choices []Assignment) error {
	x := s.expansionState()
	if x.Used["kazali-setup"] || s.SNV != nil && s.SNV.FirstDay[p.ID] == s.Day {
		return nil
	}
	if err := s.expansionKazaliChoices(p, choices); err != nil {
		return err
	}
	x.Used["kazali-setup"] = true
	position := map[string]int{}
	for i, role := range nightOrder.First {
		position[role] = i
	}
	for _, c := range choices {
		q := s.player(c.PlayerID)
		q.Alignment = "evil"
		s.snvChangeRole(q, c.Role, false)
		if s.aliveCount() >= 7 || s.hasFabled("toymaker") {
			s.NightQueue = append(s.NightQueue, NightStep{q.ID, "minioninfo"})
		}
		if roleCatalog[c.Role].Night.First != nil {
			s.NightQueue = append(s.NightQueue, NightStep{q.ID, c.Role})
		}
		s.info(q.ID, Information{Role: "alignment_change", Text: "Ваша сторона: зло."})
	}
	s.expansionMinionSetup()
	remaining := s.NightQueue[min(s.NightIndex+1, len(s.NightQueue)):]
	sort.SliceStable(remaining, func(i, j int) bool { return position[remaining[i].Role] < position[remaining[j].Role] })
	if s.aliveCount() < 7 && !s.hasFabled("toymaker") {
		team := make([]string, 0, len(choices))
		for _, c := range choices {
			team = append(team, c.PlayerID)
		}
		s.info(p.ID, Information{Role: "demoninfo", Targets: team})
	}
	return nil
}

func (s *State) expansionKazaliTimeout(p *Player) error {
	roles := s.pool("minion")
	var players []string
	for _, q := range s.Players {
		if q.ID != p.ID && q.Alive && !q.Exiled && RoleType(q.Role) != "traveller" {
			players = append(players, q.ID)
		}
	}
	rng := s.rng("kazali/timeout")
	rng.Shuffle(len(roles), func(i, j int) { roles[i], roles[j] = roles[j], roles[i] })
	rng.Shuffle(len(players), func(i, j int) { players[i], players[j] = players[j], players[i] })
	choices := make([]Assignment, 0, startingMinions(s.aliveCount()))
	for _, role := range roles {
		if len(choices) == cap(choices) {
			break
		}
		if role != "summoner" && role != "marionette" {
			choices = append(choices, Assignment{PlayerID: players[len(choices)], Role: role})
		}
	}
	return s.expansionKazaliSetup(p, choices)
}

func (s *State) expansionSummonerNight(p *Player, c Command) error {
	if s.Phase == "first_night" {
		s.info(p.ID, Information{Role: "summoner", Bluffs: append([]string{}, s.Bluffs...)})
		return nil
	}
	if s.Day != 3 || !s.active(p) {
		return nil
	}
	if err := s.targets(c.Targets, 1, false, ""); err != nil {
		return err
	}
	q := s.player(c.Targets[0])
	if !q.Alive || q.Exiled || RoleType(q.Role) == "traveller" || RoleType(c.Role) != "demon" || c.Role == "lilmonsta" || !s.roleOnScript(c.Role) || !s.roleAllowedInMode(c.Role) {
		return invalid("Выберите живого обычного игрока и роль Демона.")
	}
	q.Alignment = "evil"
	s.snvChangeRole(q, c.Role, false)
	s.info(q.ID, Information{Role: "alignment_change", Text: "Ваша сторона: зло."})
	for _, role := range nightOrder.Other {
		if role == c.Role {
			s.NightQueue = append(s.NightQueue, NightStep{q.ID, role})
			break
		}
	}
	return nil
}

func (s *State) expansionAwaitSummoning() bool {
	if s.Script != "experimental" || s.Day > 3 || s.Day == 3 && !s.isNight() || s.Expansion != nil && s.Expansion.Used["summoner-closed"] {
		return false
	}
	for _, p := range s.Players {
		if p.Alive && !p.Exiled && p.Role == "summoner" {
			return true
		}
	}
	return false
}

func (s *State) expansionFailedSummoning() bool {
	if s.Script != "experimental" || s.Day != 3 || s.expansionHasAtheist() {
		return false
	}
	for _, p := range s.Players {
		if p.Alive && !p.Exiled && s.expansionIsDemon(&p) {
			return false
		}
	}
	return true
}
