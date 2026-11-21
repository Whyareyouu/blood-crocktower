package game

import (
	"fmt"

	"strings"
)

func (s *State) buildNight(first bool) {
	for i := range s.Players {
		p := &s.Players[i]
		if p.Role != "drunk" && p.Role != "lunatic" && p.Role != p.ShownRole {
			p.ShownRole = p.Role
			s.info(p.ID, Information{Role: "role_change", LearnedRole: p.Role, Text: "Ваша роль изменилась."})
		}
	}
	s.NightQueue = []NightStep{}
	s.NightIndex = 0
	if first {
		for _, p := range s.Players {
			if RoleType(p.Role) == "traveller" && p.Alignment == "evil" {
				targets := []string{}
				for _, q := range s.Players {
					if RoleType(q.Role) == "demon" {
						targets = append(targets, q.ID)
					}
				}
				s.info(p.ID, Information{Role: p.Role, Targets: targets, Text: "Демон: " + s.names(targets)})
			}
		}
	}
	ordinary := 0
	for _, p := range s.Players {
		if RoleType(p.Role) != "traveller" {
			ordinary++
		}
	}
	if first && (ordinary >= 7 || s.hasFabled("toymaker")) {
		for _, p := range s.Players {
			if RoleType(p.Role) == "minion" {
				s.NightQueue = append(s.NightQueue, NightStep{PlayerID: p.ID, Role: "minioninfo"})
			}
		}
		for _, p := range s.Players {
			if RoleType(p.Role) == "demon" {
				s.NightQueue = append(s.NightQueue, NightStep{PlayerID: p.ID, Role: "demoninfo"})
			}
		}
	}
	order := nightOrder.First
	if !first {
		order = nightOrder.Other
	}
	for _, role := range order {
		for _, p := range s.Players {
			if !p.Exiled && (p.Alive || s.snvCanActDead(&p) || s.extraCanActDead(&p)) && s.nightRoleMatches(&p, role, first) && (role != "undertaker" || s.ExecutedDiedID != "") {
				s.NightQueue = append(s.NightQueue, NightStep{PlayerID: p.ID, Role: role})
			}
		}
	}
	s.bmrBuildNight(first)
	s.extraBuildNight(first)
	s.skipDeadSteps()
}
func (s *State) skipDeadSteps() {
	for s.NightIndex < len(s.NightQueue) {
		if s.validNightStep(s.NightQueue[s.NightIndex]) {
			return
		}
		s.NightIndex++
	}
}

func (s *State) validNightStep(step NightStep) bool {
	p := s.player(step.PlayerID)
	if p == nil || p.Exiled || (step.Role == "undertaker" && s.ExecutedDiedID == "") {
		return false
	}
	if step.Role == "ravenkeeper" {
		return !p.Alive && s.RavenkeeperID == p.ID
	}
	if s.bmrValidStep(p, step.Role) {
		return true
	}
	if s.SNV != nil && s.SNV.Reactions[p.ID] == step.Role && (step.Role == "sage" || step.Role == "sweetheart" || step.Role == "barber") {
		return true
	}
	return (p.Alive || s.snvCanActDead(p) || s.extraCanActDead(p)) &&
		(s.nightRoleMatches(p, step.Role, s.Phase == "first_night") || step.Role == "minioninfo" || step.Role == "demoninfo")
}

// Registration belongs to an individual ability resolution, never to real
// alignment, setup counts or the win-condition calculation. Dead Spy/Recluse
// retain this ability; a poisoned one does not (official almanacs).
func (s *State) registered(p *Player, c Command) (string, string, error) {
	if p == nil {
		return "", "", invalid("Неизвестный игрок.")
	}
	if r, a, handled, err := s.fabledRegistration(p, c); handled {
		return r, a, err
	}
	r, ok := c.Registration[p.ID]
	if !ok && s.Program != nil {
		r = s.programRegistration(p)
	}
	if r == "" || r == p.Role || r == p.Alignment {
		return p.Role, p.Alignment, nil
	}
	if !s.healthy(p) {
		return "", "", invalid("Отравленный персонаж не меняет регистрацию.")
	}
	if s.ability(p) == "spy" && (r == "good" || RoleType(r) == "townsfolk" || RoleType(r) == "outsider") {
		if r == "good" {
			return p.Role, "good", nil
		}
		return r, "good", nil
	}
	if s.ability(p) == "recluse" && (r == "evil" || RoleType(r) == "minion" || RoleType(r) == "demon") {
		if r == "evil" {
			return p.Role, "evil", nil
		}
		return r, "evil", nil
	}
	return "", "", invalid("Такая регистрация не разрешена способностью.")
}
func (s *State) validateRegistration(c Command) error {
	for key, value := range c.Registration {
		id, neighbor, edge := strings.Cut(key, "|")
		if edge {
			if !s.isNight() || s.NightIndex >= len(s.NightQueue) || s.NightQueue[s.NightIndex].Role != "chef" {
				return invalid("Регистрация для отдельной пары применяется только к Шеф-повару.")
			}
			p, q := s.player(id), s.player(neighbor)
			if p == nil || q == nil || p.ID == q.ID {
				return invalid("Неизвестная пара для регистрации.")
			}
			distance := (p.Seat - q.Seat + len(s.Players)) % len(s.Players)
			if distance != 1 && distance != len(s.Players)-1 {
				return invalid("Регистрация для пары требует соседних мест.")
			}
		}
		choice := Command{Registration: map[string]string{id: value}}
		if _, _, err := s.registered(s.player(id), choice); err != nil {
			return err
		}
	}
	return nil
}

// Chef's published example permits the same Recluse to register differently
// to their two neighbours within one count (Chef, oldid=3193, Examples).
func (s *State) registeredPair(p, neighbor *Player, c Command) (string, string, error) {
	if value, ok := c.Registration[p.ID+"|"+neighbor.ID]; ok {
		return s.registered(p, Command{Registration: map[string]string{p.ID: value}})
	}
	return s.registered(p, c)
}
func (s *State) resolveNight(c Command) error {
	if !s.isNight() {
		return invalid("Сейчас не ночь.")
	}
	s.skipDeadSteps()
	if s.NightIndex >= len(s.NightQueue) {
		return invalid("Ночные действия завершены.")
	}
	step := s.NightQueue[s.NightIndex]
	// Explicit Storyteller input can record choices made outside the browser;
	// otherwise consume the player's saved choice. Nobody chooses automatically.
	owner, action := s.nightAction(step)
	if choice, ok := s.Choices[owner]; ok {
		if s.matchesNightChoice(choice, action.Ability) {
			if len(c.Targets) == 0 {
				c.Targets = append([]string{}, choice.Targets...)
			}
			if c.Role == "" {
				c.Role = choice.Role
			}
			if step.Role == "professor" {
				c.Yes = c.Yes || choice.Yes
			}
		} else if len(c.Targets) == 0 && choice.Ability == "" && choice.Role == step.Role {
			c.Targets = append([]string{}, choice.Targets...)
		}
	}
	return s.resolveNightStep(step, c)
}

func (s *State) resolveNightStep(step NightStep, c Command) error {
	if err := s.validateRegistration(c); err != nil {
		return err
	}
	p := s.player(step.PlayerID)
	s.bmrRecordWake(p, step.Role)
	if err := s.resolveStep(p, step.Role, c); err != nil {
		return err
	}
	if metadata := roleCatalog[step.Role]; metadata.Night.First != nil && metadata.Night.Other == nil {
		s.extras().Used["first|"+p.ID+"|"+step.Role] = true
	}
	s.NightIndex++
	s.skipDeadSteps()
	return nil
}
func (s *State) resolveStep(p *Player, role string, c Command) error {
	// Only player selections trigger the Goon: Storyteller-chosen information
	// pairs, gossip victims and passive reactions do not count as selections.
	playerChoice := map[string]bool{"poisoner": true, "monk": true, "butler": true, "imp": true, "fortuneteller": true, "ravenkeeper": true, "snakecharmer": true, "dreamer": true, "seamstress": true, "witch": true, "cerenovus": true, "pithag": true, "fanggu": true, "nodashii": true, "vortox": true, "vigormortis": true, "bureaucrat": true, "thief": true, "harlot": true, "bonecollector": true}
	if playerChoice[role] {
		for _, id := range c.Targets {
			s.bmrChoose(p, s.player(id))
		}
	}
	if role == "philosopher" && c.Role != "" {
		for i := range s.Players {
			if s.Players[i].Role == c.Role {
				s.bmrChoose(p, &s.Players[i])
			}
		}
	}
	if handled, err := s.extraNight(p, role, c); handled {
		return err
	}
	if handled, err := s.bmrNight(p, role, c); handled {
		return err
	}
	if handled, err := s.snvNight(p, role, c); handled {
		return err
	}
	impaired := !s.healthy(p)
	if role == "ravenkeeper" {
		impaired = impaired || s.RavenkeeperImpaired
	}
	info := Information{Role: role}
	switch role {
	case "minioninfo", "demoninfo":
		targets := []string{}
		demons := []string{}
		minions := []string{}
		for _, other := range s.Players {
			if RoleType(other.Role) == "traveller" {
				continue
			}
			registered, _, err := s.registered(&other, c)
			if err != nil {
				return err
			}
			switch RoleType(registered) {
			case "demon":
				demons = append(demons, other.ID)
			case "minion":
				if other.ID != p.ID {
					minions = append(minions, other.ID)
				}
			}
		}
		if role == "minioninfo" {
			targets = append(targets, demons...)
			targets = append(targets, minions...)
			info.Text = "Демон: " + s.names(demons) + ". Другие Приспешники: " + s.names(minions)
		} else {
			targets = minions
			info.Bluffs = append([]string{}, s.Bluffs...)
			info.Text = "Приспешники: " + s.names(minions)
		}
		info.Targets = targets
		s.info(p.ID, info)
	case "poisoner", "monk", "butler", "imp":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return err
		}
		target := s.player(c.Targets[0])
		if (role == "monk" || role == "butler") && target.ID == p.ID {
			return invalid("Выберите другого игрока.")
		}
		if role == "butler" {
			// Master selection is remembered even when impaired; poison is never exposed.
			p.MasterID = target.ID
			s.info(p.ID, Information{Role: role, Targets: []string{target.ID}, Text: "Голосуйте только вместе с хозяином; уже подсчитанный голос хозяина также подходит."})
		}
		if impaired {
			return nil
		}
		switch role {
		case "poisoner":
			for i := range s.Players {
				s.Players[i].Poisoned = false
			}
			target.Poisoned = true
		case "monk":
			target.Protected = true
		case "imp":
			if c.TargetID != "" && s.player(c.TargetID) == nil {
				return invalid("Неизвестное дополнительное решение.")
			}
			if s.mayorCanRedirect(target) && c.TargetID != "" {
				target = s.player(c.TargetID)
			}
			if target.Alive && !target.Protected && !(s.ability(target) == "soldier" && s.active(target)) {
				// The Imp's suicide is based on who actually died, including Mayor bounce.
				selfKill := target.ID == p.ID
				successor := c.SuccessorID
				if successor == "" {
					successor = c.TargetID
				}
				if selfKill && successor == p.ID {
					successor = ""
				}
				if err := s.kill(target, "demon", selfKill, successor); err != nil {
					return err
				}
			}
		}
	case "washerwoman", "librarian", "investigator":
		kind := map[string]string{"washerwoman": "townsfolk", "librarian": "outsider", "investigator": "minion"}[role]
		if role == "librarian" && len(c.Targets) == 0 {
			if !impaired {
				for _, other := range s.Players {
					r, _, err := s.registered(&other, c)
					if err != nil {
						return err
					}
					if RoleType(r) == "outsider" {
						return invalid("В игре есть определяющийся Изгоем игрок.")
					}
				}
			}
			n := 0
			info.Number = &n
			s.info(p.ID, info)
			return nil
		}
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		if RoleType(c.Role) != kind {
			return invalid("Укажите узнаваемую роль нужного типа.")
		}
		match := false
		for _, id := range c.Targets {
			r, _, err := s.registered(s.player(id), c)
			if err != nil {
				return err
			}
			if r == c.Role {
				match = true
			}
		}
		if !impaired && !match {
			return invalid("Сведения не соответствуют ролям выбранных игроков.")
		}
		info.Targets = append([]string{}, c.Targets...)
		info.LearnedRole = c.Role
		s.info(p.ID, info)
	case "chef", "empath":
		n := c.Number
		if !impaired {
			n = 0
			if role == "chef" {
				for i := range s.Players {
					left, right := &s.Players[i], &s.Players[(i+1)%len(s.Players)]
					_, a, err := s.registeredPair(left, right, c)
					if err != nil {
						return err
					}
					_, b, err := s.registeredPair(right, left, c)
					if err != nil {
						return err
					}
					if a == "evil" && b == "evil" {
						n++
					}
				}
			} else {
				at := 0
				for i := range s.Players {
					if s.Players[i].ID == p.ID {
						at = i
					}
				}
				for _, direction := range []int{-1, 1} {
					for offset := 1; offset < len(s.Players); offset++ {
						other := &s.Players[(at+direction*offset+len(s.Players))%len(s.Players)]
						if other.Alive {
							_, a, err := s.registered(other, c)
							if err != nil {
								return err
							}
							if a == "evil" {
								n++
							}
							break
						}
					}
				}
			}
		}
		max := len(s.Players)
		if role == "empath" {
			max = 2
		}
		if n < 0 || n > max {
			return invalid("Число вне диапазона способности.")
		}
		info.Number = &n
		s.info(p.ID, info)
	case "fortuneteller":
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		yes := c.Yes
		if !impaired {
			yes = false
			for _, id := range c.Targets {
				r, _, err := s.registered(s.player(id), c)
				if err != nil {
					return err
				}
				if RoleType(r) == "demon" || id == s.RedHerring {
					yes = true
				}
			}
		}
		info.Yes = &yes
		info.Targets = append([]string{}, c.Targets...)
		s.info(p.ID, info)
	case "ravenkeeper", "undertaker":
		target := s.player(s.ExecutedDiedID)
		if role == "ravenkeeper" {
			if err := s.targets(c.Targets, 1, false, ""); err != nil {
				return err
			}
			target = s.player(c.Targets[0])
		}
		if target == nil {
			return invalid("Нет подходящего умершего игрока.")
		}
		r, _, err := s.registered(target, c)
		if err != nil {
			return err
		}
		if impaired && c.Role != "" {
			r = c.Role
		}
		if RoleType(r) == "" {
			return invalid("Неизвестная узнаваемая роль.")
		}
		info.LearnedRole = r
		info.Targets = []string{target.ID}
		s.info(p.ID, info)
	case "spy":
		// A poisoned Spy may receive true information or a fabricated legal snapshot.
		snapshot := append([]Player{}, s.Players...)
		if impaired && len(c.Assignments) > 0 {
			if len(c.Assignments) != len(snapshot) {
				return invalid("В ложном Гримуаре должен быть каждый игрок.")
			}
			seen := map[string]bool{}
			for _, a := range c.Assignments {
				if s.player(a.PlayerID) == nil || seen[a.PlayerID] || RoleType(a.Role) == "" {
					return invalid("Неверный ложный Гримуар.")
				}
				seen[a.PlayerID] = true
				for i := range snapshot {
					if snapshot[i].ID == a.PlayerID {
						snapshot[i].Role = a.Role
						snapshot[i].ShownRole = a.Role
						snapshot[i].Alignment = alignment(a.Role)
					}
				}
			}
		}
		info.Grimoire = snapshot
		info.Bluffs = append([]string{}, s.Bluffs...)
		info.RedHerring = s.RedHerring
		s.info(p.ID, info)
	default:
		return invalid(fmt.Sprintf("Неизвестный шаг ночи: %s.", role))
	}
	return nil
}

func (s *State) mayorCanRedirect(p *Player) bool {
	return p != nil && p.Alive && s.ability(p) == "mayor" && s.active(p) && !p.Protected
}

// kill resolves replacements before checking victory. A real Demon, not a
// Recluse's registration, determines victory. Scarlet Woman has priority over
// the Imp's freely chosen Minion when at least five players were alive.
func (s *State) kill(p *Player, cause string, selfKill bool, successorID string) error {
	if p == nil || !p.Alive {
		return nil
	}
	if s.bmrBeforeKill(p, cause) || s.extraBeforeKill(p, cause) {
		return nil
	}
	aliveBefore := s.aliveCount()
	wasHealthy := s.healthy(p)
	wasRole := p.Role
	wasAbility := s.ability(p)
	var successor *Player
	if wasRole == "imp" {
		if aliveBefore >= 5 {
			for i := range s.Players {
				candidate := &s.Players[i]
				if candidate.Role == "scarletwoman" && !candidate.Exiled && s.active(candidate) {
					successor = candidate
					break
				}
			}
		}
		if successor == nil && selfKill {
			candidates := []*Player{}
			for i := range s.Players {
				candidate := &s.Players[i]
				if candidate.Alive && !candidate.Exiled && RoleType(candidate.Role) == "minion" {
					candidates = append(candidates, candidate)
				}
			}
			if len(candidates) > 0 {
				if successorID == "" && len(candidates) == 1 {
					successor = candidates[0]
				} else {
					for _, candidate := range candidates {
						if candidate.ID == successorID {
							successor = candidate
						}
					}
					if successor == nil {
						return invalid("Выберите живого Приспешника для передачи роли Беса.")
					}
				}
			}
		}
	}
	p.Alive = false
	if s.isNight() && (p.ShownRole == "ravenkeeper" || wasAbility == "ravenkeeper") {
		s.RavenkeeperID = p.ID
		s.RavenkeeperImpaired = !wasHealthy
	}
	if !s.isNight() {
		p.PublicAlive = false
		s.event("death", p.ID, "", "")
	}
	s.endPersistent(wasAbility)
	if successor != nil {
		oldRole := successor.Role
		successor.Role = "imp"
		s.endPersistent(oldRole)
		if s.isNight() {
			successor.ShownRole = "imp"
			s.info(successor.ID, Information{Role: "role_change", LearnedRole: "imp", Text: "Вы стали Бесом."})
		}
	}
	if cause == "execution" && wasRole == "saint" && wasHealthy {
		s.finish("evil")
		return nil
	}
	s.bmrAfterKill(p, cause, wasHealthy)
	if err := s.snvAfterDeath(p, cause); err != nil {
		return err
	}
	s.extraAfterKill(p, cause)
	s.checkVictory()
	return nil
}
func (s *State) endPersistent(role string) {
	if role == "poisoner" {
		for i := range s.Players {
			s.Players[i].Poisoned = false
		}
	}
	if role == "monk" {
		for i := range s.Players {
			s.Players[i].Protected = false
		}
	}
}

func (s *State) names(ids []string) string {
	names := []string{}
	for _, id := range ids {
		if p := s.player(id); p != nil {
			names = append(names, p.Name)
		}
	}
	return strings.Join(names, ", ")
}
