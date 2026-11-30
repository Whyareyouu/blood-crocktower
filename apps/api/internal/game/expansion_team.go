package game

func (s *State) expansionNeighborsDemon(index int) bool {
	n := len(s.Players)
	return RoleType(s.Players[(index+n-1)%n].Role) == "demon" || RoleType(s.Players[(index+1)%n].Role) == "demon"
}

func (s *State) expansionMarionetteInfo(demon *Player) {
	if s.expansionPoppyBlocks() || s.hasActiveRole("magician") {
		return
	}
	for _, p := range s.Players {
		if p.Role == "marionette" && p.Alive && !p.Exiled {
			key := "marionette-intro|" + demon.ID
			x := s.expansionState()
			if !x.Used[key] {
				x.Used[key] = true
				s.info(demon.ID, Information{Role: p.Role, Targets: []string{p.ID}, Text: "Вы узнали свою Марионетку."})
			}
			return
		}
	}
}

func (s *State) expansionPoppyBlocks() bool {
	for i := range s.Players {
		p := &s.Players[i]
		if s.ability(p) == "poppygrower" && s.active(p) {
			return true
		}
	}
	return false
}

func (s *State) expansionEvilInformationDeath(p *Player, wasHealthy bool) {
	if s.ability(p) != "poppygrower" || !wasHealthy {
		return
	}
	x := s.expansionState()
	if s.isNight() {
		s.expansionAppendEvilInformation()
	} else {
		x.Days["poppygrower-intro"] = s.Day + 1
	}
}

func (s *State) expansionAppendEvilInformation() {
	x := s.expansionState()
	if x.Used["poppygrower-intro"] {
		return
	}
	x.Used["poppygrower-intro"] = true
	for _, p := range s.Players {
		if !p.Alive || p.Exiled {
			continue
		}
		switch RoleType(p.Role) {
		case "minion":
			s.NightQueue = append(s.NightQueue, NightStep{p.ID, "minioninfo"})
		case "demon":
			s.NightQueue = append(s.NightQueue, NightStep{p.ID, "demoninfo"})
		}
	}
}

func (s *State) expansionBountySetup() {
	if s.Script != "experimental" {
		return
	}
	var hunter *Player
	for i := range s.Players {
		if s.Players[i].Role == "bountyhunter" {
			hunter = &s.Players[i]
			break
		}
	}
	if hunter == nil {
		return
	}
	var candidates []*Player
	for i := range s.Players {
		p := &s.Players[i]
		if p.ID != s.RedHerring && p.ID != hunter.ID && RoleType(p.Role) == "townsfolk" && p.Alignment == "good" {
			candidates = append(candidates, p)
		}
	}
	if len(candidates) == 0 {
		return
	}
	chosen := candidates[0]
	if s.Program != nil {
		chosen = candidates[s.rng("bountyhunter/setup").IntN(len(candidates))]
	}
	chosen.Alignment = "evil"
	s.info(chosen.ID, Information{Role: "alignment_change", Text: "Ваша сторона: зло."})
}

func (s *State) expansionBountyNeedsTarget(p *Player) bool {
	if s.Expansion != nil {
		if last := s.player(s.Expansion.Targets["bountyhunter|"+p.ID]); last != nil && last.Alive && !last.Exiled {
			return false
		}
	}
	return true
}

func (s *State) expansionTeamNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "marionette":
		for i := range s.Players {
			q := &s.Players[i]
			if RoleType(q.Role) == "demon" && q.Alive && !q.Exiled {
				s.expansionMarionetteInfo(q)
			}
		}
		return true, nil
	case "magician", "poppygrower":
		return true, nil
	case "bountyhunter":
		if !s.expansionBountyNeedsTarget(p) {
			return true, nil
		}
		if len(c.Targets) == 0 {
			for _, q := range s.Players {
				if q.ID != p.ID && q.Alive && !q.Exiled {
					_, side, _ := s.registered(&q, c)
					if (side == "evil") != s.snvFalseInfo(p) {
						return true, invalid("Укажите игрока для подсказки Охотника за головами.")
					}
				}
			}
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		_, side, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		if q.Exiled || !q.Alive || s.active(p) && ((side == "evil") == s.snvFalseInfo(p)) {
			return true, invalid("Укажите живого игрока с допустимой для подсказки стороной.")
		}
		s.expansionState().Targets["bountyhunter|"+p.ID] = q.ID
		s.info(p.ID, Information{Role: role, Targets: c.Targets})
		return true, nil
	}
	return false, nil
}

func (s *State) expansionTeamDecision(p *Player, role, key string, c Command) Command {
	if role != "bountyhunter" || !s.expansionBountyNeedsTarget(p) {
		return c
	}
	var candidates []string
	for _, q := range s.Players {
		if q.ID != p.ID && q.Alive && !q.Exiled {
			_, side, _ := s.registered(&q, c)
			if !s.active(p) || (side == "evil") != s.snvFalseInfo(p) {
				candidates = append(candidates, q.ID)
			}
		}
	}
	if len(candidates) != 0 {
		c.Targets = []string{candidates[s.rng("bountyhunter/"+key).IntN(len(candidates))]}
	}
	return c
}
