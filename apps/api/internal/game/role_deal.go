package game

func (s *State) EnableRoleDeal() {
	s.Deal = &RoleDeal{Taken: map[string]int{}, Total: len(s.Players)}
	if s.rolesAssigned() {
		s.updateDealTurn()
	}
}

func (s *State) rolesAssigned() bool {
	for _, player := range s.Players {
		if player.Role == "" {
			return false
		}
	}
	return true
}

func (s *State) updateDealTurn() {
	s.Deal.TurnID = ""
	seat := int(^uint(0) >> 1)
	for _, p := range s.Players {
		if _, picked := s.Deal.Taken[p.ID]; !picked && p.Seat < seat {
			s.Deal.TurnID, seat = p.ID, p.Seat
		}
	}
}

func (s *State) takeRoleCard(actorID string, c Command) error {
	if c.Kind != "take_card" || s.Deal == nil || s.Deal.TurnID != actorID || c.Number < 0 || c.Number >= s.Deal.Total {
		return invalid("Дождитесь своего хода и выберите свободную карту.")
	}
	for _, number := range s.Deal.Taken {
		if number == c.Number {
			return invalid("Эта карта уже выбрана.")
		}
	}
	s.Deal.Taken[actorID] = c.Number
	s.updateDealTurn()
	return nil
}
