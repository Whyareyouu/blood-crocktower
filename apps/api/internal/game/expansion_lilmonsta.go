package game

import "math/rand/v2"

func (s *State) expansionBabyConfigured() bool {
	return s.Expansion != nil && s.Expansion.Used["lilmonsta-setup"]
}

func (s *State) expansionBabyHolder(p *Player) bool {
	return p != nil && s.expansionBabyConfigured() && s.Expansion.Targets["lilmonsta-holder"] == p.ID
}

func (s *State) expansionIsDemon(p *Player) bool {
	return p != nil && (RoleType(p.Role) == "demon" || s.expansionBabyHolder(p))
}

func (s *State) expansionConfigureBaby(roles map[string]bool) error {
	if !roles["lilmonsta"] {
		if s.Expansion != nil {
			delete(s.Expansion.Used, "lilmonsta-setup")
		}
		return nil
	}
	if roles["summoner"] || roles["marionette"] {
		return invalid("Монстрёнок начинает партию с Приспешником, способным участвовать в его выборе.")
	}
	x := s.expansionState()
	for i := range s.Players {
		p := &s.Players[i]
		if p.Role != "lilmonsta" {
			continue
		}
		var free []string
		for _, role := range s.expansionChangeOptions("minion") {
			if !roles[role] {
				free = append(free, role)
			}
		}
		if len(free) == 0 {
			return invalid("Для Монстрёнка нужен свободный Приспешник.")
		}
		index := 0
		if s.Program != nil {
			index = s.rng("lilmonsta/setup").IntN(len(free))
		}
		p.Role, p.ShownRole = free[index], free[index]
		x.Used["lilmonsta-setup"] = true
		x.Targets["lilmonsta-setup-seat"] = p.ID
		return nil
	}
	return nil
}

func (s *State) expansionBabyEligible(p *Player) bool {
	return s.expansionBabyConfigured() && p != nil && p.Alive && !p.Exiled && p.Role != "marionette" && RoleType(p.Role) == "minion"
}

func (s *State) expansionBabyNightQueue() {
	if !s.expansionBabyConfigured() {
		return
	}
	for i := range s.Players {
		p := &s.Players[i]
		if s.expansionBabyEligible(p) {
			s.NightQueue = append(s.NightQueue, NightStep{p.ID, "lilmonsta"})
		}
	}
}

func (s *State) expansionBabyNight(p *Player, c Command) error {
	if !s.expansionBabyEligible(p) {
		return ErrDenied
	}
	x := s.expansionState()
	if len(c.Targets) == 0 {
		target := s.player(x.Targets["lilmonsta-holder"])
		if target == nil || !target.Alive || target.Exiled {
			target = p
		}
		c.Targets = []string{target.ID}
	}
	if err := s.targets(c.Targets, 1, false, ""); err != nil {
		return err
	}
	q := s.player(c.Targets[0])
	if !q.Alive || q.Exiled || RoleType(q.Role) == "traveller" {
		return ErrInvalid
	}
	x.Days["lilmonsta-voted|"+p.ID] = s.Day
	x.Targets["lilmonsta-vote|"+p.ID] = q.ID
	counts := map[string]int{}
	for i := range s.Players {
		minion := &s.Players[i]
		if s.expansionBabyEligible(minion) {
			if x.Days["lilmonsta-voted|"+minion.ID] != s.Day {
				return nil
			}
			counts[x.Targets["lilmonsta-vote|"+minion.ID]]++
		}
	}
	most := 0
	var choices []string
	for _, player := range s.Players {
		if votes := counts[player.ID]; votes > most {
			choices, most = []string{player.ID}, votes
		} else if votes > 0 && votes == most {
			choices = append(choices, player.ID)
		}
	}
	if len(choices) == 0 {
		return nil
	}
	index := 0
	if s.Program != nil {
		index = s.rng("lilmonsta-holder/" + s.decisionKey()).IntN(len(choices))
	}
	holder := choices[index]
	x.Targets["lilmonsta-holder"] = holder
	s.info(holder, Information{Role: "lilmonsta", Text: "Вы нянчите Монстрёнка. Пока он у вас, вы определяетесь Демоном."})
	for i := range s.Players {
		minion := &s.Players[i]
		if minion.ID != holder && s.expansionBabyEligible(minion) {
			s.info(minion.ID, Information{Role: "lilmonsta", Targets: []string{holder}, Text: "Этот игрок нянчит Монстрёнка."})
		}
	}
	return s.expansionBabyAttack()
}

func (s *State) expansionBabyAttack() error {
	if !s.expansionBabyConfigured() || s.Day == 1 || s.Winner != "" || s.Contest != nil {
		return nil
	}
	x := s.expansionState()
	if x.Days["lilmonsta-attack"] == s.Day {
		return nil
	}
	x.Days["lilmonsta-attack"] = s.Day
	var victims []*Player
	for i := range s.Players {
		p := &s.Players[i]
		if p.Alive && !p.Exiled && !s.expansionBabyHolder(p) {
			victims = append(victims, p)
		}
	}
	if len(victims) == 0 {
		return nil
	}
	pick := rand.IntN
	if s.Program != nil {
		pick = s.rng("lilmonsta-attack/" + s.decisionKey()).IntN
	}
	return s.expansionDemonKill(victims[pick(len(victims))], "")
}

func (s *State) expansionBabySuccessor(p *Player, aliveBefore int) {
	if !s.expansionBabyHolder(p) || aliveBefore < 5 {
		return
	}
	for i := range s.Players {
		q := &s.Players[i]
		if q.ID != p.ID && q.Role == "scarletwoman" && s.active(q) {
			s.Expansion.Targets["lilmonsta-holder"] = q.ID
			s.info(q.ID, Information{Role: "lilmonsta", Text: "Теперь вы нянчите Монстрёнка."})
			return
		}
	}
}
