package game

import "fmt"

func (s *State) programMayorTarget(mayor *Player, key string) string {
	if !s.mayorCanRedirect(mayor) {
		return ""
	}
	rng := s.rng("mayor/" + key)
	if rng.IntN(3) != 0 {
		return ""
	}
	var targets []string
	for _, p := range s.Players {
		if p.ID != mayor.ID && !p.Exiled && p.Role != "imp" {
			targets = append(targets, p.ID)
		}
	}
	if len(targets) == 0 {
		return ""
	}
	return targets[rng.IntN(len(targets))]
}

func (s *State) programShabalothRevival(step NightStep) {
	if step.Role != "shabaloth" || s.BMR == nil {
		return
	}
	p := s.player(step.PlayerID)
	key := fmt.Sprintf("shabaloth_revive/%d/%s", s.Day, p.ID)
	if _, decided := s.Program.Decisions[key]; decided {
		return
	}
	var targets []*Player
	if s.active(p) {
		for _, id := range s.BMR.Shabaloth[p.ID] {
			if q := s.shabalothRevivalTarget(p, id); q != nil {
				targets = append(targets, q)
			}
		}
	}
	decision := Command{Kind: "shabaloth_revive"}
	rng := s.rng(key)
	if len(targets) > 0 && rng.IntN(3) == 0 {
		q := targets[rng.IntN(len(targets))]
		decision.TargetID = q.ID
		s.bmrRevive(q)
	}
	s.Program.Decisions[key] = decision
}

func (s *State) programExecution(p *Player) (*Player, bool) {
	key := fmt.Sprintf("execution/%d/%d", s.Day, len(s.History))
	_, side, _ := s.registered(p, Command{})
	var substitutes []*Player
	for i := range s.Players {
		q := &s.Players[i]
		if q.ID != p.ID && q.Role == "scapegoat" && q.Alive && s.active(q) && q.Alignment == side {
			substitutes = append(substitutes, q)
		}
	}
	rng := s.rng("scapegoat/" + key)
	if len(substitutes) > 0 && rng.IntN(2) == 0 {
		p = substitutes[rng.IntN(len(substitutes))]
	}
	save := p.Alive && s.pacifistCanSave(p) && s.rng("pacifist/"+key).IntN(2) == 0
	s.Program.Decisions[key] = Command{Kind: "execution", PlayerID: p.ID, Yes: save}
	return p, save
}

func (s *State) programRegistration(p *Player) string {
	if !s.healthy(p) {
		return ""
	}
	var team1, team2 string
	switch s.ability(p) {
	case "spy":
		team1, team2 = "townsfolk", "outsider"
	case "recluse":
		team1, team2 = "minion", "demon"
	default:
		return ""
	}
	position := len(s.History)
	if s.isNight() {
		position = s.NightIndex
		if position < len(s.NightQueue) {
			switch s.NightQueue[position].Role {
			case "minioninfo", "demoninfo":
				return ""
			}
		}
	}
	rng := s.rng(fmt.Sprintf("registration/%d/%s/%d/%s", s.Day, s.Phase, position, p.ID))
	team := team1
	switch rng.IntN(4) {
	case 0, 1:
		return ""
	case 3:
		team = team2
	}
	options := s.pool(team)
	if len(options) == 0 {
		return ""
	}
	return options[rng.IntN(len(options))]
}
