package game

import (
	"math/rand/v2"
	"slices"
)

// ExpansionTownState stores private ability reminders.
type ExpansionTownState struct {
	Preached       map[string][]string `json:"preached,omitempty"`
	AcrobatTargets map[string][]string `json:"acrobatTargets,omitempty"`
	AcrobatDay     int                 `json:"acrobatDay,omitempty"`
	VillageDrunkID string              `json:"villageDrunkId,omitempty"`
}

func (s *State) expansionTown() *ExpansionTownState {
	if s.Town == nil {
		s.Town = &ExpansionTownState{}
	}
	return s.Town
}

// The permanent setup drunkenness stays with the same seat when preparation
// is validated again, including when the next phase starts.
func (s *State) expansionTownSetup() {
	var idiots []*Player
	for i := range s.Players {
		p := &s.Players[i]
		if p.Role == "villageidiot" {
			idiots = append(idiots, p)
		}
	}
	if s.Town != nil && s.Town.VillageDrunkID != "" {
		previous := s.player(s.Town.VillageDrunkID)
		if previous != nil {
			if previous.Role == "villageidiot" && len(idiots) > 1 {
				previous.Drunk = true
				return
			}
			previous.Drunk = false
		}
		s.Town.VillageDrunkID = ""
	}
	if len(idiots) < 2 {
		return
	}
	pick := rand.IntN
	if s.Program != nil {
		pick = s.rng("villageidiot/setup").IntN
	}
	drunk := idiots[pick(len(idiots))]
	drunk.Drunk = true
	s.expansionTown().VillageDrunkID = drunk.ID
}

func (s *State) expansionTownDrunkOrPoisoned(p *Player) bool {
	return s.expansionTownDrunkOrPoisonedWithBMRPath(p, nil)
}

func (s *State) expansionTownDrunkOrPoisonedWithBMRPath(p *Player, path map[string]bool) bool {
	return p != nil && !p.Exiled && !s.extraSober(p) &&
		(!healthy(p) || s.bmrImpairedSeen(p, path) || s.snvImpairedWithBMRPath(p, path) || s.extraImpaired(p))
}

// Preacher disables a Minion ability without making its owner drunk or
// poisoned. The effect follows the living Preacher's health.
func (s *State) expansionTownImpaired(p *Player) bool {
	return s.expansionTownImpairedWithBMRPath(p, nil)
}

func (s *State) expansionTownImpairedWithBMRPath(p *Player, path map[string]bool) bool {
	if p == nil || s.Town == nil || RoleType(p.Role) != "minion" {
		return false
	}
	for id, targets := range s.Town.Preached {
		source := s.player(id)
		if source != nil && source.Alive && !source.Exiled && s.ability(source) == "preacher" &&
			slices.Contains(targets, p.ID) && !s.expansionTownDrunkOrPoisonedWithBMRPath(source, path) {
			return true
		}
	}
	return false
}

func (s *State) expansionTownNightSpent(p *Player, role string) bool {
	return role == "nightwatchman" && !s.extraOnceAvailable(p, role, s.extraSpent(p, role))
}

func (s *State) expansionTownAfterNightStep() error {
	if s.Town == nil || len(s.Town.AcrobatTargets) == 0 || s.Town.AcrobatDay != s.Day || !s.isNight() {
		return nil
	}
	for i := range s.Players {
		p := &s.Players[i]
		if !s.active(p) || s.ability(p) != "acrobat" {
			continue
		}
		for _, id := range s.Town.AcrobatTargets[p.ID] {
			if s.expansionTownDrunkOrPoisoned(s.player(id)) {
				delete(s.Town.AcrobatTargets, p.ID)
				if err := s.kill(p, "acrobat", false, ""); err != nil {
					return err
				}
				break
			}
		}
		if s.Winner != "" {
			break
		}
	}
	return nil
}

func (s *State) expansionTownNight(p *Player, role string, c Command) (bool, error) {
	info := Information{Role: role, Targets: c.Targets}
	switch role {
	case "steward", "knight", "noble":
		want, expected := expansionTownClueShape(role)
		if err := s.targets(c.Targets, want, true, ""); err != nil {
			return true, err
		}
		matches := 0
		for _, id := range c.Targets {
			q := s.player(id)
			if q.Exiled {
				return true, invalid("Изгнанный игрок недоступен для подсказки.")
			}
			match, err := s.expansionTownClueMatch(role, q, c)
			if err != nil {
				return true, err
			}
			if match {
				matches++
			}
		}
		truth := matches == expected
		if s.snvFalseInfo(p) && truth || s.healthy(p) && !s.snvFalseInfo(p) && !truth {
			return true, invalid("Подсказка не соответствует состоянию способности.")
		}
		if !truth {
			s.snvAbnormal(p.ID)
		}
		info.Text = map[string]string{
			"steward": "Этот игрок определяется добрым.",
			"knight":  "Ни один из этих игроков не определяется Демоном.",
			"noble":   "Ровно один из этих игроков определяется злым.",
		}[role]
		s.info(p.ID, info)
	case "shugenja":
		clockwise, counterclockwise := len(s.Players), len(s.Players)
		for i := range s.Players {
			q := &s.Players[i]
			if q.ID == p.ID || q.Exiled {
				continue
			}
			_, alignment, err := s.registered(q, c)
			if err != nil {
				return true, err
			}
			if alignment == "evil" {
				forward := (q.Seat - p.Seat + len(s.Players)) % len(s.Players)
				clockwise = min(clockwise, forward)
				counterclockwise = min(counterclockwise, len(s.Players)-forward)
			}
		}
		answer := c.Yes
		if clockwise != counterclockwise {
			actual := clockwise < counterclockwise
			if s.snvFalseInfo(p) {
				answer = !actual
			} else if s.healthy(p) {
				answer = actual
			}
			if answer != actual {
				s.snvAbnormal(p.ID)
			}
		}
		info.Text = "Ближайший злой игрок находится против часовой стрелки."
		if answer {
			info.Text = "Ближайший злой игрок находится по часовой стрелке."
		}
		s.info(p.ID, info)
	case "general":
		rating := c.Number
		if rating < 0 || rating > 2 {
			return true, invalid("Укажите оценку Генерала от 0 до 2.")
		}
		if s.Program != nil {
			actual := s.expansionGeneralRating()
			switch {
			case s.snvFalseInfo(p):
				if rating == actual {
					return true, invalid("Вортокс требует ложной оценки Генерала.")
				}
			case s.healthy(p):
				rating = actual
			}
			if rating != actual {
				s.snvAbnormal(p.ID)
			}
		}
		info.Text = [...]string{"Преимущество у зла.", "Ни у одной стороны нет преимущества.", "Преимущество у добра."}[rating]
		s.info(p.ID, info)
	case "villageidiot", "nightwatchman", "preacher", "acrobat":
		return true, s.expansionTownNightChoice(p, role, c)
	default:
		return false, nil
	}
	return true, nil
}

func (s *State) expansionTownNightChoice(p *Player, role string, c Command) error {
	if role == "nightwatchman" && len(c.Targets) == 0 {
		return nil
	}
	if err := s.targets(c.Targets, 1, true, ""); err != nil {
		return err
	}
	q := s.player(c.Targets[0])
	if q.Exiled {
		return invalid("Изгнанный игрок недоступен для выбора.")
	}
	s.bmrChoose(p, q)
	switch role {
	case "villageidiot":
		_, alignment, err := s.registered(q, c)
		if err != nil {
			return err
		}
		actual := alignment == "good"
		answer := actual
		if s.snvFalseInfo(p) {
			answer = !actual
		} else if !s.healthy(p) {
			answer = c.Yes
		}
		if answer != actual {
			s.snvAbnormal(p.ID)
		}
		s.info(p.ID, Information{Role: role, Targets: c.Targets, Text: "Сторона выбранного игрока: " + map[bool]string{true: "Добро", false: "Зло"}[answer] + "."})
	case "nightwatchman":
		if s.expansionTownNightSpent(p, role) {
			return invalid("Дозорный уже использовал способность.")
		}
		s.snvState().Used[p.ID+"|"+role] = true
		s.extraAfterOnceUse(p, role)
		if s.active(p) {
			revealed := p
			if s.snvFalseInfo(p) {
				revealed = s.player(c.TargetID)
				if revealed == nil || revealed.Exiled || s.ability(revealed) == "nightwatchman" {
					return invalid("Вортокс требует указать ложного Ночного дозорного.")
				}
				s.snvAbnormal(p.ID)
			}
			s.info(q.ID, Information{
				Role: role, Targets: []string{revealed.ID}, LearnedRole: role,
				Text: "Вам показали Ночного дозорного.",
			})
		}
	case "preacher":
		if s.active(p) && RoleType(q.Role) == "minion" {
			town := s.expansionTown()
			if town.Preached == nil {
				town.Preached = map[string][]string{}
			}
			if !slices.Contains(town.Preached[p.ID], q.ID) {
				town.Preached[p.ID] = append(town.Preached[p.ID], q.ID)
			}
			s.info(q.ID, Information{Role: role, Text: "Вас выбрал Проповедник. Ваша способность приостановлена."})
		}
	case "acrobat":
		if s.Phase == "first_night" {
			return invalid("Акробат действует после первой ночи.")
		}
		if s.active(p) {
			town := s.expansionTown()
			if town.AcrobatDay != s.Day || town.AcrobatTargets == nil {
				town.AcrobatDay = s.Day
				town.AcrobatTargets = map[string][]string{}
			}
			town.AcrobatTargets[p.ID] = append(town.AcrobatTargets[p.ID], q.ID)
		}
	}
	return nil
}

func expansionTownClueShape(role string) (targets, matching int) {
	switch role {
	case "steward":
		return 1, 1
	case "knight":
		return 2, 2
	default:
		return 3, 1
	}
}

func (s *State) expansionTownClueMatch(role string, p *Player, c Command) (bool, error) {
	registered, alignment, err := s.registered(p, c)
	switch role {
	case "steward":
		return alignment == "good", err
	case "knight":
		return RoleType(registered) != "demon", err
	default:
		return alignment == "evil", err
	}
}

func (s *State) expansionTownDecision(p *Player, role, key string, c Command) Command {
	rng := s.rng("expansion/town/" + key)
	switch role {
	case "general":
		actual := s.expansionGeneralRating()
		c.Number = rng.IntN(3)
		if s.snvFalseInfo(p) {
			c.Number = (actual + 1 + rng.IntN(2)) % 3
		}
	case "shugenja", "villageidiot":
		c.Yes = rng.IntN(2) == 1
	case "nightwatchman":
		if len(c.Targets) != 0 && s.snvFalseInfo(p) {
			var candidates []string
			for i := range s.Players {
				q := &s.Players[i]
				if !q.Exiled && s.ability(q) != "nightwatchman" {
					candidates = append(candidates, q.ID)
				}
			}
			if len(candidates) != 0 {
				c.TargetID = candidates[rng.IntN(len(candidates))]
			}
		}
	case "steward", "knight", "noble":
		var matching, others []string
		for i := range s.Players {
			q := &s.Players[i]
			if q.Exiled {
				continue
			}
			match, _ := s.expansionTownClueMatch(role, q, c)
			if match {
				matching = append(matching, q.ID)
			} else {
				others = append(others, q.ID)
			}
		}
		count, expected := expansionTownClueShape(role)
		requiresLie := s.snvFalseInfo(p)
		sober := s.healthy(p)
		var candidates []int
		for n := range count + 1 {
			if n > len(matching) || count-n > len(others) {
				continue
			}
			if requiresLie && n != expected || !requiresLie && (!sober || n == expected) {
				candidates = append(candidates, n)
			}
		}
		if len(candidates) != 0 {
			n := candidates[rng.IntN(len(candidates))]
			rng.Shuffle(len(matching), func(i, j int) { matching[i], matching[j] = matching[j], matching[i] })
			rng.Shuffle(len(others), func(i, j int) { others[i], others[j] = others[j], others[i] })
			c.Targets = append(append([]string{}, matching[:n]...), others[:count-n]...)
			rng.Shuffle(len(c.Targets), func(i, j int) { c.Targets[i], c.Targets[j] = c.Targets[j], c.Targets[i] })
		}
	}
	return c
}

// A living ordinary good Townsfolk counts twice, an evil Demon counts four
// times, and a living evil Minion counts twice. Other players count once.
func (s *State) expansionGeneralRating() int {
	good, evil := 0, 0
	for _, p := range s.Players {
		team := RoleType(p.Role)
		if !p.Alive || p.Exiled || team == "traveller" {
			continue
		}
		if p.Alignment == "good" {
			good++
			if team == "townsfolk" {
				good++
			}
		} else {
			evil++
			if team == "minion" {
				evil++
			}
			if team == "demon" {
				evil += 3
			}
		}
	}
	if good < evil {
		return 0
	}
	if good > evil {
		return 2
	}
	return 1
}
