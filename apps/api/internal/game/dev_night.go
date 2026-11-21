package game

import "time"

// ApplyDevNightChoice is for the development lobby's simulated players.
// The policy selects the actor. All choices go through the normal command path.
func ApplyDevNightChoice(s *State, id string, now time.Time) (Command, bool) {
	if s == nil || s.Program == nil || s.Program.Timing == nil {
		return Command{}, false
	}
	action := s.availableNightAction(id, now)
	if action == nil {
		return Command{}, false
	}

	command := Command{Kind: "night_choice", Ability: action.Ability}
	if action.Optional && ApplyProgramAt(s, id, command, now) == nil {
		return command, true
	}
	if action.Role != "" {
		roles := s.pool("townsfolk")
		if len(roles) == 0 {
			return Command{}, false
		}
		command.Role = roles[0]
	}

	// Use the same target validation for simulated and human players.
	single := *action
	single.Targets = 1
	candidates := make([]string, 0, len(s.Players))
	for _, player := range s.Players {
		command.Targets = []string{player.ID}
		if _, err := s.playerNightChoice(id, command, single); err == nil {
			candidates = append(candidates, player.ID)
		}
	}
	rng := s.rng("dev/" + s.decisionKey())
	rng.Shuffle(len(candidates), func(i, j int) { candidates[i], candidates[j] = candidates[j], candidates[i] })
	command.Targets = nil

	// A valid input may still fail to resolve against hidden conditions.
	// Try other combinations without repeatedly resolving an unbounded search.
	attempts := 0
	var tryTargets func(int, []string) bool
	tryTargets = func(start int, targets []string) bool {
		if len(targets) == action.Targets {
			attempts++
			command.Targets = targets
			return ApplyProgramAt(s, id, command, now) == nil
		}
		for i := start; i <= len(candidates)-(action.Targets-len(targets)) && attempts < 16; i++ {
			if tryTargets(i+1, append(targets, candidates[i])) {
				return true
			}
		}
		return false
	}
	if tryTargets(0, nil) {
		return command, true
	}
	return Command{}, false
}
