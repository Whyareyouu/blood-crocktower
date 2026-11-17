package game

func (s *State) resolveNomination(c Command) error {
	pending := s.Pending
	if pending == nil || pending.Kind != "nomination" || s.Phase != "nominations" {
		return invalid("Нет ожидающей номинации.")
	}
	if err := s.validateRegistration(c); err != nil {
		return err
	}
	nominator, nominee := s.player(pending.PlayerID), s.player(pending.TargetID)
	if nominee.Role == "virgin" && !nominee.VirginUsed {
		nominee.VirginUsed = true
		r, _, err := s.registered(nominator, c)
		if err != nil {
			return err
		}
		if active(nominee) && RoleType(r) == "townsfolk" {
			s.Pending = nil
			s.execute(nominator)
			if s.Winner == "" {
				s.Phase = "dusk"
			}
			return nil
		}
	}
	order := []string{}
	at := 0
	for i := range s.Players {
		if s.Players[i].ID == nominee.ID {
			at = i
		}
	}
	for offset := 1; offset <= len(s.Players); offset++ {
		order = append(order, s.Players[(at+offset)%len(s.Players)].ID)
	}
	s.Ballot = &Ballot{NominatorID: nominator.ID, NomineeID: nominee.ID, Order: order, Hands: map[string]bool{}, Counted: map[string]bool{}, Threshold: (s.aliveCount() + 1) / 2}
	s.Pending = nil
	s.Phase = "voting"
	return nil
}
func (s *State) resolveSlayer(c Command) error {
	pending := s.Pending
	if pending == nil || pending.Kind != "slayer" || !s.isDay() {
		return invalid("Нет ожидающего выстрела.")
	}
	if err := s.validateRegistration(c); err != nil {
		return err
	}
	p, target := s.player(pending.PlayerID), s.player(pending.TargetID)
	works := p.Role == "slayer" && active(p) && !p.SlayerUsed
	if p.Role == "slayer" && p.Alive {
		p.SlayerUsed = true
	}
	if works {
		r, _, err := s.registered(target, c)
		if err != nil {
			return err
		}
		if RoleType(r) == "demon" {
			if err = s.kill(target, "slayer", false, ""); err != nil {
				return err
			}
		}
	}
	s.Pending = nil
	s.event("slayer_result", p.ID, target.ID, "")
	return nil
}
func (s *State) countVote() error {
	if s.Phase != "voting" || s.Ballot == nil || s.Pending != nil {
		return invalid("Нет активного подсчёта.")
	}
	b := s.Ballot
	if b.Index >= len(b.Order) {
		return invalid("Все голоса уже подсчитаны.")
	}
	id := b.Order[b.Index]
	p := s.player(id)
	yes := b.Hands[id]
	if yes && !p.PublicAlive && !p.GhostVote {
		return invalid("Посмертный голос уже использован.")
	}
	// Butler's illegal vote is still tallied, exactly as the official almanac
	// requires. Rejecting it would confirm the role and reveal poison/health.
	if yes {
		b.Votes++
		if !p.PublicAlive {
			p.GhostVote = false
		}
	}
	b.Counted[id] = yes
	b.Index++
	s.History = append(s.History, PublicEvent{Day: s.Day, Kind: "vote", PlayerID: id, TargetID: b.NomineeID, Yes: yes, Number: b.Votes})
	if b.Index == len(b.Order) {
		if b.Votes >= b.Threshold {
			if b.Votes > s.BlockVotes {
				s.BlockID = b.NomineeID
				s.BlockVotes = b.Votes
				s.Tied = false
			} else if b.Votes == s.BlockVotes {
				s.Tied = true
			}
		}
		s.History = append(s.History, PublicEvent{Day: s.Day, Kind: "ballot", PlayerID: b.NominatorID, TargetID: b.NomineeID, Number: b.Votes})
		s.Ballot = nil
		s.Phase = "nominations"
	}
	return nil
}
func (s *State) execute(p *Player) {
	s.ExecutedID = p.ID
	s.event("execution", p.ID, "", "")
	wasAlive := p.Alive
	_ = s.kill(p, "execution", false, "")
	if wasAlive && !p.Alive {
		s.ExecutedDiedID = p.ID
	}
}
