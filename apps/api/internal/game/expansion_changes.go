package game

import "slices"

func (s *State) expansionChangeOptions(team string) []string {
	var options []string
	for _, role := range s.pool(team) {
		switch role {
		case "summoner", "marionette", "lilmonsta":
			continue
		}
		options = append(options, role)
	}
	return options
}

func (s *State) expansionValidRoleChoices(choices []string, expected int) bool {
	if len(choices) == 0 || len(choices) > expected {
		return false
	}
	team := RoleType(choices[0])
	if team != "minion" && (team != "demon" || len(choices) != 1) {
		return false
	}
	options := s.expansionChangeOptions(team)
	for i, r := range choices {
		if !slices.Contains(options, r) || slices.Contains(choices[:i], r) {
			return false
		}
	}
	return true
}

func (s *State) expansionEngineerNight(p *Player, c Command) error {
	if len(c.RoleChoices) == 0 {
		return nil
	}
	expected := startingMinions(len(s.Players) - s.expansionTravellerCount())
	if !s.expansionValidRoleChoices(c.RoleChoices, expected) {
		return invalid("Выберите одного Демона или допустимый список Приспешников.")
	}
	x := s.expansionState()
	key := "engineer|" + p.ID
	if !s.extraOnceAvailable(p, "engineer", x.Used[key]) {
		return ErrInvalid
	}
	x.Used[key] = true
	s.extraAfterOnceUse(p, "engineer")
	if !s.active(p) {
		return nil
	}
	team := RoleType(c.RoleChoices[0])
	var targets []*Player
	for i := range s.Players {
		q := &s.Players[i]
		if RoleType(q.Role) == team && q.Role != "summoner" && q.Role != "marionette" && !q.Exiled && !slices.Contains(c.RoleChoices, q.Role) {
			targets = append(targets, q)
		}
	}
	for _, r := range c.RoleChoices {
		if len(targets) == 0 {
			break
		}
		if !slices.ContainsFunc(s.Players, func(q Player) bool { return q.Role == r && !q.Exiled }) {
			s.snvChangeRole(targets[0], r, false)
			s.expansionQueueChangedRole(targets[0], r)
			targets = targets[1:]
		}
	}
	return nil
}

func (s *State) expansionTravellerCount() int {
	n := 0
	for _, p := range s.Players {
		if RoleType(p.Role) == "traveller" {
			n++
		}
	}
	return n
}

func (s *State) expansionQueueChangedRole(p *Player, role string) {
	if !p.Alive {
		return
	}
	metadata := roleCatalog[role]
	if s.Phase == "first_night" && metadata.Night.First != nil ||
		s.Phase == "night" && (metadata.Night.First != nil || metadata.Night.Other != nil) {
		s.snvInsertStep(p.ID, role)
	}
}

func (s *State) expansionHatterDeath(p *Player, healthy bool) {
	if !healthy || !s.hasAbility(p, "hatter") {
		return
	}
	x := s.expansionState()
	if s.isNight() {
		x.Days["hatter"] = s.Day
		s.expansionHatterSchedule(true)
	} else {
		x.Days["hatter"] = s.Day + 1
	}
}

func (s *State) expansionHatterSchedule(immediate bool) {
	if s.Expansion == nil || s.Expansion.Days["hatter"] != s.Day {
		return
	}
	if s.Expansion.Days["hatter-scheduled"] == s.Day {
		return
	}
	s.Expansion.Days["hatter-scheduled"] = s.Day
	var wake []NightStep
	for i := range s.Players {
		p := &s.Players[i]
		if !p.Exiled && p.Alive && (RoleType(p.Role) == "demon" || RoleType(p.Role) == "minion") && p.Role != "marionette" && p.Role != "summoner" {
			wake = append(wake, NightStep{p.ID, "hatter"})
			s.Expansion.Days["hatter-member|"+p.ID] = s.Day
			s.info(p.ID, Information{Role: "hatter", Text: "Вы можете выбрать новую роль того же типа."})
		}
	}
	if immediate {
		s.NightQueue = slices.Insert(s.NightQueue, min(s.NightIndex+1, len(s.NightQueue)), wake...)
	} else {
		s.NightQueue = append(s.NightQueue, wake...)
	}
}

func (s *State) expansionHatterMember(p *Player) bool {
	return p != nil && p.Alive && !p.Exiled && s.Expansion != nil && s.Expansion.Days["hatter"] == s.Day && s.Expansion.Days["hatter-member|"+p.ID] == s.Day
}

func (s *State) expansionHatterNight(p *Player, c Command) error {
	if !s.expansionHatterMember(p) {
		return ErrInvalid
	}
	x := s.Expansion
	choice := c.Role
	if choice == "" {
		choice = p.Role
	} else if !slices.Contains(s.expansionChangeOptions(RoleType(p.Role)), choice) {
		return ErrInvalid
	}
	for _, q := range s.Players {
		if q.ID == p.ID || q.Exiled {
			continue
		}
		reserved := q.Role
		if s.expansionHatterMember(&q) && x.Days["hatter-ready|"+q.ID] == s.Day {
			reserved = x.Targets["hatter-choice|"+q.ID]
		}
		if reserved == choice {
			return invalid("Эту роль уже занимает другой участник.")
		}
	}
	x.Targets["hatter-choice|"+p.ID] = choice
	x.Days["hatter-ready|"+p.ID] = s.Day
	for i := range s.Players {
		q := &s.Players[i]
		if s.expansionHatterMember(q) && x.Days["hatter-ready|"+q.ID] != s.Day {
			return nil
		}
	}
	for i := range s.Players {
		q := &s.Players[i]
		if !s.expansionHatterMember(q) {
			continue
		}
		learned := x.Targets["hatter-choice|"+q.ID]
		if learned != q.Role {
			s.snvChangeRole(q, learned, false)
			s.expansionQueueChangedRole(q, learned)
		}
	}
	delete(x.Days, "hatter")
	return nil
}
