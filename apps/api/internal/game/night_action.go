package game

import "time"

// NightAction is projected only to the player who can make the current choice.
// It describes input, without revealing impairment or the result of the action.
type NightAction struct {
	Ability     string   `json:"ability"`
	Targets     int      `json:"targets"`
	Role        string   `json:"role,omitempty"`
	RoleOptions []string `json:"roleOptions,omitempty"`
	Optional    bool     `json:"optional,omitempty"`
}

func (s *State) nightAction(step NightStep) (string, NightAction) {
	p := s.player(step.PlayerID)
	if p == nil {
		return "", NightAction{}
	}
	if RoleType(step.Role) == "demon" && s.bmrHas(p, "exorcised") {
		return "", NightAction{}
	}
	owner := p.ID
	action := NightAction{Ability: step.Role, Targets: 1}
	switch step.Role {
	case "poisoner", "monk", "butler", "imp", "ravenkeeper", "sailor", "exorcist", "devilsadvocate", "zombuul", "pukka", "dreamer", "snakecharmer", "witch", "fanggu", "nodashii", "vigormortis", "vortox", "bureaucrat", "thief", "harlot":
	case "fortuneteller", "innkeeper", "chambermaid", "shabaloth", "harpy":
		action.Targets = 2
	case "gambler", "pithag":
		action.Role = "character"
	case "acrobat", "fearmonger", "lycanthrope", "ogre", "preacher", "villageidiot", "widow":
	case "lilmonsta":
	case "nightwatchman", "huntsman":
		action.Optional = true
	case "organgrinder":
		action.Targets, action.Optional = 0, true
	case "engineer":
		action.Role, action.Optional = "evil_team", true
		action.Targets = startingMinions(len(s.Players) - s.expansionTravellerCount())
		action.RoleOptions = append(s.expansionChangeOptions("demon"), s.expansionChangeOptions("minion")...)
	case "hatter":
		action.Targets, action.Role, action.Optional = 0, "character", true
		action.RoleOptions = s.expansionChangeOptions(RoleType(p.Role))
	case "ojo":
		action.Targets, action.Role = 0, "character"
	case "kazali":
		if s.Phase == "first_night" {
			action.Targets, action.Role = startingMinions(s.aliveCount()), "minions"
			for _, role := range s.pool("minion") {
				if role != "summoner" && role != "marionette" {
					action.RoleOptions = append(action.RoleOptions, role)
				}
			}
		}
	case "summoner":
		if s.Day != 3 {
			return "", NightAction{}
		}
		action.Role, action.RoleOptions = "demon", s.expansionChangeOptions("demon")
	case "cerenovus":
		action.Role = "good"
	case "courtier":
		action.Targets, action.Role, action.Optional = 0, "character", true
	case "philosopher":
		action.Targets, action.Role, action.Optional = 0, "good", true
	case "professor", "assassin", "bonecollector":
		action.Optional = true
	case "seamstress":
		action.Targets, action.Optional = 2, true
	case "godfather":
		if s.Phase == "first_night" || s.BMR == nil || !s.BMR.PreviousOutsiderDeath {
			return "", NightAction{}
		}
	case "lunatic":
		if s.Phase == "first_night" && (s.Program == nil || p.ShownRole != "pukka") {
			return "", NightAction{}
		}
		return owner, s.demonNightAction(p, p.ShownRole)
	case "po":
		return owner, s.demonNightAction(p, step.Role)
	case "barber":
		if s.SNV == nil || s.SNV.DeathImpaired[p.ID] || !s.healthy(p) {
			return "", NightAction{}
		}
		for _, q := range s.Players {
			if q.Alive && !q.Exiled && RoleType(q.Role) == "demon" {
				return q.ID, NightAction{Ability: "barber", Targets: 2, Optional: true}
			}
		}
		return "", NightAction{}
	default:
		return "", NightAction{}
	}
	return owner, action
}

func (s *State) demonNightAction(p *Player, role string) NightAction {
	action := NightAction{Ability: role, Targets: 1}
	switch role {
	case "shabaloth":
		action.Targets = 2
	case "po":
		if s.BMR != nil && s.BMR.PoCharged[p.ID] {
			action.Targets = 3
		} else {
			action.Optional = true
		}
	}
	return action
}

func (s *State) currentNightAction() (string, NightAction) {
	if !s.isNight() || s.Winner != "" || s.RecoveryPaused || (s.Deal != nil && s.Deal.TurnID != "") {
		return "", NightAction{}
	}
	step, ok := s.currentNightStep()
	if !ok || !s.validNightStep(step) {
		return "", NightAction{}
	}
	return s.nightAction(step)
}

func (s *State) publicNightTurnSeat() int {
	owner, _ := s.currentNightAction()
	if owner == "" {
		return 0
	}
	if s.Program != nil {
		timing := s.Program.Timing
		if timing == nil || timing.Window == nil || timing.Window.Kind != "night_turn" || timing.Window.PlayerID != owner {
			return 0
		}
	}
	return s.player(owner).Seat + 1
}

func (s *State) passNightTurn() error {
	if step, ok := s.currentNightStep(); ok {
		s.programShabalothRevival(step)
		if step.Role == "pukka" {
			if err := s.bmrPukka(s.player(step.PlayerID), nil); err != nil {
				return err
			}
		}
		if step.Role == "hatter" {
			if err := s.expansionHatterNight(s.player(step.PlayerID), Command{}); err != nil {
				return err
			}
		}
		if step.Role == "lilmonsta" {
			if err := s.expansionBabyNight(s.player(step.PlayerID), Command{}); err != nil {
				return err
			}
		}
		if step.Role == "kazali" && s.Phase == "first_night" {
			if err := s.expansionKazaliTimeout(s.player(step.PlayerID)); err != nil {
				return err
			}
		}
		if step.Role == "barber" && s.SNV != nil && s.SNV.Reactions[step.PlayerID] == "barber" {
			delete(s.SNV.Reactions, step.PlayerID)
			delete(s.SNV.DeathImpaired, step.PlayerID)
		} else {
			s.NightIndex++
		}
	}
	s.Program.Timing.Window = nil
	return nil
}

func (s *State) currentNightStep() (NightStep, bool) {
	if s.Program != nil && s.SNV != nil {
		for _, p := range s.Players {
			step := NightStep{p.ID, "barber"}
			if s.SNV.Reactions[p.ID] == step.Role {
				if owner, _ := s.nightAction(step); owner != "" {
					return step, true
				}
			}
		}
	}
	if s.NightIndex >= len(s.NightQueue) {
		return NightStep{}, false
	}
	return s.NightQueue[s.NightIndex], true
}

func (s *State) availableNightAction(id string, now time.Time) *NightAction {
	owner, action := s.currentNightAction()
	if owner != id || owner == "" {
		return nil
	}
	if s.Program != nil {
		if s.Program.Timing == nil || !s.nightInputOpen(id, now) {
			return nil
		}
		if action.Ability == "pithag" || action.Ability == "philosopher" {
			action.RoleOptions = append(s.pool("townsfolk"), s.pool("outsider")...)
			if action.Ability == "pithag" {
				action.RoleOptions = append(action.RoleOptions, s.pool("minion")...)
				action.RoleOptions = append(action.RoleOptions, s.pool("demon")...)
			}
		}
	} else if s.matchesNightChoice(s.Choices[id], action.Ability) {
		return nil
	}
	return &action
}

func (s *State) matchesNightChoice(choice Command, ability string) bool {
	return ability != "" && choice.Kind == "night_choice" && choice.Ability == ability && choice.Number == s.NightIndex+1
}

func (s *State) useProgramNightAbility(choice Command) error {
	step, ok := s.currentNightStep()
	if !ok {
		return ErrInvalid
	}
	s.programShabalothRevival(step)
	key := s.decisionKey()
	if step.Role == "barber" {
		key = s.programReactionKey(step.PlayerID, step.Role)
	}
	c, valid := s.programDecisionWithChoice(step, key, &choice)
	if !valid {
		return ErrInvalid
	}
	if step.Role == "barber" {
		if err := s.snvReaction(s.player(step.PlayerID), step.Role, c); err != nil {
			return err
		}
	} else if err := s.resolveNightStep(step, c); err != nil {
		return err
	}
	p := s.Program
	p.Decisions[key] = c
	p.Paused, p.Unresolved, p.BlockedStep = false, false, false
	p.Timing.Window = nil
	return nil
}

func (s *State) useManualNightAbility(id string, c Command) error {
	action := s.availableNightAction(id, time.Now())
	if action == nil {
		return ErrInvalid
	}
	choice, err := s.playerNightChoice(id, c, *action)
	if err != nil {
		return err
	}
	step := s.NightQueue[s.NightIndex]
	choice.Number = s.NightIndex + 1
	s.Choices[id] = choice
	// The human Storyteller still controls discretionary decisions, including
	// false information, registration, and the choice of a Demon successor.
	if nightChoiceResolvesStep(step.Role) {
		return s.resolveNightStep(step, Command{Targets: choice.Targets, Role: choice.Role, Yes: choice.Yes})
	}
	return nil
}

func nightChoiceResolvesStep(role string) bool {
	switch role {
	case "poisoner", "monk", "butler", "courtier", "devilsadvocate", "exorcist", "witch", "cerenovus", "pithag", "philosopher", "snakecharmer", "assassin", "godfather", "zombuul", "pukka", "po", "lunatic", "fanggu", "nodashii", "vortox", "bureaucrat", "thief", "bonecollector":
		return true
	default:
		return false
	}
}

func (s *State) shownAbility(p *Player) string {
	if p.Role == "drunk" || p.Role == "lunatic" || p.Role == "marionette" || p.Role == "hermit" {
		return p.ShownRole
	}
	return s.ability(p)
}

func (s *State) retainsAbilityAfterDeath(p *Player) bool {
	return s.snvCanActDead(p) || s.extraCanActDead(p)
}

func (s *State) canUseDayAbilityCommand(p *Player, kind string) bool {
	if !s.isDay() || p == nil || p.Alive || s.retainsAbilityAfterDeath(p) {
		return true
	}
	switch kind {
	case "moonchild":
		return s.pendingDeathChoice(p) == "moonchild"
	case "reaction_choice":
		return s.pendingDeathChoice(p) == "klutz"
	case "ability", "slayer", "gossip", "juggle", "traveler_action", "expansion_ability":
		return false
	default:
		return true
	}
}

func (s *State) pendingDeathChoice(p *Player) string {
	if p.PublicAlive {
		return ""
	}
	if s.BMR != nil && s.BMR.MoonchildPending[p.ID] {
		return "moonchild"
	}
	if s.Program != nil && s.SNV != nil && s.SNV.Reactions[p.ID] == "klutz" {
		return "klutz"
	}
	return ""
}

func (s *State) discardDayAbilityChoices() {
	if s.BMR != nil {
		clear(s.BMR.MoonchildPending)
	}
	if s.SNV != nil {
		for id, role := range s.SNV.Reactions {
			if p := s.player(id); role == "klutz" && p != nil && !p.PublicAlive {
				delete(s.SNV.Reactions, id)
				delete(s.SNV.DeathImpaired, id)
			}
		}
	}
}

func (s *State) dayAbility(p *Player) string {
	if !s.isDay() || s.Winner != "" || p.Exiled {
		return ""
	}
	role := s.shownAbility(p)
	if s.expansionCultOpen() && s.Expansion.Days["cult-joined|"+p.ID] != s.Day {
		return "cult_join"
	}
	if s.Program == nil && s.Script == "experimental" && s.expansionAtheistTrialOpen() && s.Expansion.Days["storyteller-voted|"+p.ID] != s.Day {
		return "storyteller_vote"
	}
	if role == "moonchild" || role == "klutz" {
		return s.pendingDeathChoice(p)
	}
	if p.PublicAlive || s.retainsAbilityAfterDeath(p) {
		if p.Role == "hermit" {
			if ability := s.expansionOutsiderDayAbility(p, role); ability != "" {
				return ability
			}
		}
		switch role {
		case "slayer", "artist", "savant", "gossip", "juggler", "alsaahir", "fisherman", "cultleader", "wizard", "amnesiac", "psychopath":
			return role
		case "matron", "gunslinger", "judge", "butcher", "deviant":
			if s.Program != nil {
				return role
			}
		}
		if ability := s.expansionOutsiderDayAbility(p, role); ability != "" {
			return ability
		}
		if s.expansionVizierCanExecute(p) {
			return "vizier"
		}
		if s.expansionGoblinCanClaim(p) {
			return "goblin"
		}
	}
	if s.Script == "experimental" && s.Program == nil && s.nominationOpen() && s.expansionCanNominate(p) && !s.expansionAtheistTrialOpen() {
		return "storyteller_trial"
	}
	return ""
}

func (s *State) playerNightChoice(id string, c Command, action NightAction) (Command, error) {
	// A legacy request used role for the ability when it had no role parameter.
	if c.Ability == "" && action.Role == "" {
		c.Ability, c.Role = c.Role, ""
	}
	if c.Ability != action.Ability {
		return Command{}, ErrDenied
	}
	if action.Role == "minions" {
		if err := s.expansionKazaliChoices(s.player(id), c.Assignments); err != nil {
			return Command{}, err
		}
		return Command{Kind: "night_choice", Ability: action.Ability, Assignments: c.Assignments}, nil
	}
	if action.Role == "evil_team" {
		if len(c.RoleChoices) != 0 && !s.expansionValidRoleChoices(c.RoleChoices, action.Targets) {
			return Command{}, ErrInvalid
		}
		return Command{Kind: "night_choice", Ability: action.Ability, RoleChoices: c.RoleChoices}, nil
	}
	if action.Optional && !c.Yes && len(c.Targets) == 0 && c.Role == "" {
		return Command{Kind: "night_choice", Ability: action.Ability}, nil
	}
	if (action.Ability == "pithag" || action.Ability == "philosopher") && !s.roleAllowedInMode(c.Role) {
		return Command{}, ErrInvalid
	}
	if err := s.targets(c.Targets, action.Targets, true, ""); err != nil {
		return Command{}, err
	}
	switch action.Role {
	case "good":
		if !s.roleOnScript(c.Role) || (RoleType(c.Role) != "townsfolk" && RoleType(c.Role) != "outsider") {
			return Command{}, ErrInvalid
		}
	case "character":
		if RoleType(c.Role) == "" || ((action.Ability == "pithag" || action.Ability == "ojo") && !s.roleOnScript(c.Role)) || (action.Ability == "ojo" && (RoleType(c.Role) == "traveller" || RoleType(c.Role) == "fabled")) {
			return Command{}, ErrInvalid
		}
	case "demon":
		if RoleType(c.Role) != "demon" || c.Role == "lilmonsta" || !s.roleOnScript(c.Role) || !s.roleAllowedInMode(c.Role) {
			return Command{}, ErrInvalid
		}
	default:
		if c.Role != "" {
			return Command{}, ErrInvalid
		}
	}
	for _, target := range c.Targets {
		q := s.player(target)
		if q.Exiled {
			return Command{}, ErrInvalid
		}
		switch action.Ability {
		case "monk", "butler", "dreamer", "seamstress", "chambermaid", "bureaucrat", "thief", "ogre":
			if target == id {
				return Command{}, ErrInvalid
			}
		}
		if action.Ability == "dreamer" && RoleType(q.Role) == "traveller" {
			return Command{}, ErrInvalid
		}
		switch action.Ability {
		case "sailor", "innkeeper", "devilsadvocate", "chambermaid", "snakecharmer", "harlot", "huntsman", "lycanthrope":
			if !q.PublicAlive {
				return Command{}, ErrInvalid
			}
		case "professor", "bonecollector":
			if q.PublicAlive {
				return Command{}, ErrInvalid
			}
		case "summoner", "lilmonsta":
			if !q.PublicAlive || RoleType(q.Role) == "traveller" {
				return Command{}, ErrInvalid
			}
		}
	}
	return Command{Kind: "night_choice", Ability: action.Ability, Role: c.Role, Targets: c.Targets, Yes: true}, nil
}
