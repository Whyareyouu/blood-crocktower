package game

import "strconv"

func expansionSecretBallotKey(day int) string { return "secret-vote|" + strconv.Itoa(day) }

func (s *State) expansionSecretBallot() bool {
	return s.Expansion != nil && s.Expansion.Used[expansionSecretBallotKey(s.Day)]
}

func (s *State) expansionStartVoting() {
	for i := range s.Players {
		p := &s.Players[i]
		if s.ability(p) == "organgrinder" && s.active(p) {
			s.expansionState().Used[expansionSecretBallotKey(s.Day)] = true
			return
		}
	}
}

func (s *State) expansionProjectSecretBallot(v *View, userID string) {
	if s.Expansion == nil {
		return
	}
	kept := v.History[:0]
	for _, e := range v.History {
		if s.Expansion.Used[expansionSecretBallotKey(e.Day)] {
			if e.Kind == "vote" {
				continue
			}
			if e.Kind == "ballot" {
				e.Number = 0
				e.Secret = true
			}
		}
		kept = append(kept, e)
	}
	v.History = kept
	if !s.expansionSecretBallot() {
		return
	}
	v.SecretVoting = true
	v.BlockID, v.BlockVotes, v.Tied = "", 0, false
	for i := range v.Nominees {
		v.Nominees[i].Votes = 0
	}
	if s.isDay() && s.Winner == "" {
		for i := range v.Players {
			if v.Players[i].ID != userID && !v.Players[i].Alive {
				v.Players[i].GhostVote = true
			}
		}
	}
	if v.Ballot != nil && v.Ballot.Kind != "exile" {
		ballot := *v.Ballot
		hands := map[string]bool{}
		if vote, ok := s.Ballot.Hands[userID]; ok {
			hands[userID] = vote
		}
		counted := map[string]bool{}
		if vote, ok := s.Ballot.Counted[userID]; ok {
			counted[userID] = vote
		}
		ballot.Hands, ballot.Counted, ballot.Votes = hands, counted, 0
		v.Ballot = &ballot
	}
}
