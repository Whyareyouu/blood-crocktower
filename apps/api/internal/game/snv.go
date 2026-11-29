package game

import (
	"fmt"
	"strings"
)

// SNVState contains only authoritative secrets. Project must expose it only in
// the Storyteller's Grimoire. Character IDs and ordering reuse the base catalog.
type SNVState struct {
	Abilities      map[string]string       `json:"abilities"`
	Used           map[string]bool         `json:"used"`
	FirstDay       map[string]int          `json:"firstDay"`
	Curses         map[string]SNVSelection `json:"curses"`
	Madness        map[string]SNVSelection `json:"madness"`
	Twins          map[string]string       `json:"twins"`
	Sweetheart     map[string]string       `json:"sweetheart"`
	SnakePoison    map[string]bool         `json:"snakePoison"`
	Vigormortis    map[string]SNVSelection `json:"vigormortis"`
	Reactions      map[string]string       `json:"reactions"`
	DeathImpaired  map[string]bool         `json:"deathImpaired"`
	Guesses        map[string][]Assignment `json:"guesses"`
	GuessDay       map[string]int          `json:"guessDay"`
	Abnormal       map[string]bool         `json:"abnormal"`
	AbnormalDay    int                     `json:"abnormalDay"`
	Votes          []SNVSelection          `json:"votes"`
	Nominations    []SNVSelection          `json:"nominations"`
	FangGuJumped   bool                    `json:"fangGuJumped"`
	ArbitraryNight int                     `json:"arbitraryNight"`
}

type SNVSelection struct {
	Target string `json:"target"`
	Role   string `json:"role,omitempty"`
	Source string `json:"source,omitempty"`
	Day    int    `json:"day"`
}

func (s *State) snvState() *SNVState {
	if s.SNV == nil {
		s.SNV = &SNVState{}
	}
	x := s.SNV
	if x.Abilities == nil {
		x.Abilities = map[string]string{}
	}
	if x.Used == nil {
		x.Used = map[string]bool{}
	}
	if x.FirstDay == nil {
		x.FirstDay = map[string]int{}
	}
	if x.Curses == nil {
		x.Curses = map[string]SNVSelection{}
	}
	if x.Madness == nil {
		x.Madness = map[string]SNVSelection{}
	}
	if x.Twins == nil {
		x.Twins = map[string]string{}
	}
	if x.Sweetheart == nil {
		x.Sweetheart = map[string]string{}
	}
	if x.SnakePoison == nil {
		x.SnakePoison = map[string]bool{}
	}
	if x.Vigormortis == nil {
		x.Vigormortis = map[string]SNVSelection{}
	}
	if x.Reactions == nil {
		x.Reactions = map[string]string{}
	}
	if x.DeathImpaired == nil {
		x.DeathImpaired = map[string]bool{}
	}
	if x.Guesses == nil {
		x.Guesses = map[string][]Assignment{}
	}
	if x.GuessDay == nil {
		x.GuessDay = map[string]int{}
	}
	if x.Abnormal == nil {
		x.Abnormal = map[string]bool{}
	}
	if x.Votes == nil {
		x.Votes = []SNVSelection{}
	}
	if x.Nominations == nil {
		x.Nominations = []SNVSelection{}
	}
	return x
}

func (s *State) snvAbility(p *Player) string {
	return s.ability(p)
}

func (s *State) snvNightRoles(p *Player, first bool) []string {
	role := s.snvAbility(p)
	roles := []string{}
	if p.Role == "philosopher" && role != "philosopher" && s.SNV != nil && s.extraOnceAvailable(p, "philosopher", s.SNV.Used[p.ID+"|philosopher"]) {
		roles = append(roles, "philosopher")
	}
	if role == "sage" || role == "sweetheart" || role == "barber" {
		return roles
	}
	if role == "clockmaker" && s.SNV != nil && !s.extraOnceAvailable(p, "clockmaker", s.SNV.Used[p.ID+"|clockmaker"]) {
		return roles
	}
	if role == "eviltwin" && s.SNV != nil && s.SNV.Twins[p.ID] != "" {
		return roles
	}
	if role == "juggler" && (s.SNV == nil || s.SNV.GuessDay[p.ID] != s.Day-1) {
		return roles
	}
	if role == "philosopher" && s.SNV != nil && !s.extraOnceAvailable(p, "philosopher", s.SNV.Used[p.ID+"|philosopher"]) {
		return roles
	}
	if (role == "seamstress" || role == "artist") && s.SNV != nil && !s.extraOnceAvailable(p, role, s.SNV.Used[p.ID+"|"+role]) {
		return roles
	}
	return append(roles, role)
}

// Impairment is evaluated from sources, without modifying another ability's
// poison markers. The visited set breaks circular Philosopher drunkenness.
func (s *State) snvImpaired(p *Player) bool {
	return s.snvImpairedWithBMRPath(p, nil)
}
func (s *State) snvImpairedWithBMRPath(p *Player, path map[string]bool) bool {
	return s.snvImpairedSeen(p, map[string]bool{}, path)
}
func (s *State) snvImpairedSeen(p *Player, seen, path map[string]bool) bool {
	if p == nil {
		return false
	}
	if seen[p.ID] {
		return false
	}
	seen[p.ID] = true
	defer delete(seen, p.ID)
	x := s.SNV
	if x == nil {
		x = &SNVState{}
	}
	if x.SnakePoison[p.ID] {
		return true
	}
	for source, target := range x.Sweetheart {
		q := s.player(source)
		if target == p.ID && q != nil && s.snvAbility(q) == "sweetheart" && healthy(q) && !s.bmrImpairedSeen(q, path) && !s.snvImpairedSeen(q, seen, path) {
			return true
		}
	}
	for i := range s.Players {
		q := &s.Players[i]
		if q.Role != "philosopher" && q.Role != "nodashii" {
			continue
		}
		if !q.Alive || q.ID == p.ID || !healthy(q) || s.bmrImpairedSeen(q, path) || s.snvImpairedSeen(q, seen, path) {
			continue
		}
		if q.Role == "philosopher" && x.Abilities[q.ID] == p.Role {
			return true
		}
		if s.snvAbility(q) == "nodashii" {
			for _, neighbor := range s.snvTownsfolkNeighbors(q) {
				if neighbor.ID == p.ID {
					return true
				}
			}
		}
	}
	for id, selection := range x.Vigormortis {
		minion, demon := s.player(id), s.player(selection.Source)
		if minion == nil || minion.Alive || RoleType(minion.Role) != "minion" || demon == nil || !demon.Alive || demon.Role != "vigormortis" || !healthy(demon) || s.bmrImpairedSeen(demon, path) || s.snvImpairedSeen(demon, seen, path) {
			continue
		}
		neighbors := s.snvTownsfolkNeighbors(minion)
		for at, neighbor := range neighbors {
			if neighbor.ID == p.ID && ((at == 0 && selection.Role == "left") || (at == 1 && selection.Role == "right") || (selection.Role == "" && selection.Target == p.ID)) {
				return true
			}
		}
	}
	return false
}

func (s *State) snvTownsfolkNeighbors(p *Player) []*Player {
	neighbors := []*Player{}
	at := -1
	for i := range s.Players {
		if s.Players[i].ID == p.ID {
			at = i
		}
	}
	if at < 0 {
		return neighbors
	}
	for _, dir := range []int{-1, 1} {
		for offset := 1; offset < len(s.Players); offset++ {
			q := &s.Players[(at+dir*offset+len(s.Players))%len(s.Players)]
			if RoleType(q.Role) == "townsfolk" {
				neighbors = append(neighbors, q)
				break
			}
		}
	}
	return neighbors
}

func (s *State) snvCanActDead(p *Player) bool {
	if p == nil || p.Alive || s.SNV == nil || RoleType(p.Role) != "minion" {
		return false
	}
	entry, exists := s.SNV.Vigormortis[p.ID]
	demon := s.player(entry.Source)
	return exists && demon != nil && demon.Alive && demon.Role == "vigormortis" && s.healthy(demon)
}

func (s *State) snvActive(p *Player) bool {
	return p != nil && (p.Alive || s.snvCanActDead(p)) && s.healthy(p)
}

func (s *State) snvVortox() bool {
	for i := range s.Players {
		p := &s.Players[i]
		if s.snvAbility(p) == "vortox" && s.snvActive(p) {
			return true
		}
	}
	return false
}

func (s *State) snvFalseInfo(p *Player) bool { return s.snvVortox() && !s.extraSober(p) }

func (s *State) snvNumber(p *Player, role string, actual, supplied, max int) error {
	n := actual
	if s.snvFalseInfo(p) {
		n = supplied
		if n == actual {
			return invalid("Вортокс требует ложного числа.")
		}
	} else if !s.healthy(p) {
		n = supplied
	}
	if n < 0 || n > max {
		return invalid("Число вне диапазона способности.")
	}
	if n != actual {
		s.snvAbnormal(p.ID)
	}
	s.info(p.ID, Information{Role: role, Number: &n})
	return nil
}
func (s *State) snvBoolean(p *Player, role string, actual, supplied bool) error {
	yes := actual
	if s.snvFalseInfo(p) {
		yes = !actual
	} else if !s.healthy(p) {
		yes = supplied
	}
	if yes != actual {
		s.snvAbnormal(p.ID)
	}
	s.info(p.ID, Information{Role: role, Yes: &yes})
	return nil
}
func (s *State) snvAbnormal(id string) {
	x := s.snvState()
	if x.AbnormalDay != s.Day {
		x.AbnormalDay = s.Day
		x.Abnormal = map[string]bool{}
	}
	x.Abnormal[id] = true
}

// snvNight resolves only SNV steps, so existing TB and BMR dispatch remains reusable.
func (s *State) snvNight(p *Player, role string, c Command) (bool, error) {
	switch role {
	case "clockmaker", "dreamer", "snakecharmer", "mathematician", "flowergirl", "towncrier", "oracle", "seamstress", "philosopher", "juggler", "eviltwin", "witch", "cerenovus", "pithag", "fanggu", "nodashii", "vigormortis", "vortox", "sage", "sweetheart", "barber":
	default:
		return false, nil
	}
	x := s.snvState()
	works := s.snvActive(p)
	switch role {
	case "clockmaker":
		if !s.extraOnceAvailable(p, "clockmaker", x.Used[p.ID+"|clockmaker"]) {
			return true, invalid("Начальные сведения Часовщика уже выданы.")
		}
		x.Used[p.ID+"|clockmaker"] = true
		s.extraAfterOnceUse(p, "clockmaker")
		closest := len(s.Players)
		for i := range s.Players {
			d := &s.Players[i]
			dr, _, err := s.registered(d, c)
			if err != nil {
				return true, err
			}
			if RoleType(dr) != "demon" {
				continue
			}
			for j := range s.Players {
				m := &s.Players[j]
				mr, _, err := s.registered(m, c)
				if err != nil {
					return true, err
				}
				if RoleType(mr) != "minion" {
					continue
				}
				dist := (d.Seat - m.Seat + len(s.Players)) % len(s.Players)
				if dist > len(s.Players)/2 {
					dist = len(s.Players) - dist
				}
				if dist < closest {
					closest = dist
				}
			}
		}
		if closest == len(s.Players) {
			closest = 0
		}
		return true, s.snvNumber(p, role, closest, c.Number, len(s.Players)/2)
	case "dreamer":
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if RoleType(q.Role) == "traveller" {
			return true, invalid("Сновидец не выбирает Странника.")
		}
		if len(c.Bluffs) != 2 || !s.roleOnScript(c.Bluffs[0]) || !s.roleOnScript(c.Bluffs[1]) || (RoleType(c.Bluffs[0]) != "townsfolk" && RoleType(c.Bluffs[0]) != "outsider") || (RoleType(c.Bluffs[1]) != "minion" && RoleType(c.Bluffs[1]) != "demon") {
			return true, invalid("Укажите добрую и злую роли Сновидца.")
		}
		r, _, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		match := c.Bluffs[0] == r || c.Bluffs[1] == r
		if s.snvFalseInfo(p) && match {
			return true, invalid("При Вортоксе обе роли Сновидца должны быть неверны.")
		}
		if works && !s.snvFalseInfo(p) && !match {
			return true, invalid("Одна из ролей Сновидца должна соответствовать цели.")
		}
		if !match {
			s.snvAbnormal(p.ID)
		}
		shown := append([]string{}, c.Bluffs...)
		if s.Program != nil && s.rng("dreamer/order/"+s.decisionKey()).IntN(2) == 1 {
			shown[0], shown[1] = shown[1], shown[0]
		}
		s.info(p.ID, Information{Role: role, Targets: c.Targets, Bluffs: shown})
	case "snakecharmer":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if !q.Alive {
			return true, invalid("Заклинатель змей выбирает живого игрока.")
		}
		if works && RoleType(q.Role) == "demon" {
			oldRole, oldAlignment := p.Role, p.Alignment
			s.snvChange(p, q.Role)
			p.Alignment = q.Alignment
			s.snvChange(q, oldRole)
			q.Alignment = oldAlignment
			x.SnakePoison[q.ID] = true
			s.info(p.ID, Information{Role: "alignment_change", Text: "Ваша сторона: " + fabledAlignmentRu(p.Alignment)})
			s.info(q.ID, Information{Role: "alignment_change", Text: "Ваша сторона: " + fabledAlignmentRu(q.Alignment)})
		}
	case "mathematician":
		n := 0
		if x.AbnormalDay == s.Day {
			n = len(x.Abnormal)
		}
		return true, s.snvNumber(p, role, n, c.Number, len(s.Players))
	case "flowergirl", "towncrier":
		yes := false
		entries := x.Votes
		if role == "towncrier" {
			entries = x.Nominations
		}
		for _, e := range entries {
			if e.Day != s.Day-1 {
				continue
			}
			r := e.Role
			if current := s.player(e.Source); current != nil && current.Role == e.Role {
				var err error
				r, _, err = s.registered(current, c)
				if err != nil {
					return true, err
				}
			}
			if (role == "flowergirl" && RoleType(r) == "demon") || (role == "towncrier" && RoleType(r) == "minion") {
				yes = true
			}
		}
		return true, s.snvBoolean(p, role, yes, c.Yes)
	case "oracle":
		n := 0
		for i := range s.Players {
			q := &s.Players[i]
			if !q.Alive {
				_, a, err := s.registered(q, c)
				if err != nil {
					return true, err
				}
				if a == "evil" {
					n++
				}
			}
		}
		return true, s.snvNumber(p, role, n, c.Number, len(s.Players))
	case "seamstress":
		if !c.Yes && len(c.Targets) == 0 {
			return true, nil
		}
		if !s.extraOnceAvailable(p, role, x.Used[p.ID+"|"+role]) {
			return true, invalid("Способность Швеи уже использована.")
		}
		if err := s.targets(c.Targets, 2, true, p.ID); err != nil {
			return true, err
		}
		_, a, err := s.registered(s.player(c.Targets[0]), c)
		if err != nil {
			return true, err
		}
		_, b, err := s.registered(s.player(c.Targets[1]), c)
		if err != nil {
			return true, err
		}
		x.Used[p.ID+"|"+role] = true
		s.extraAfterOnceUse(p, role)
		return true, s.snvBoolean(p, role, a == b, c.Yes)
	case "philosopher":
		if c.Role == "" {
			return true, nil
		}
		if !s.extraOnceAvailable(p, "philosopher", x.Used[p.ID+"|philosopher"]) {
			return true, invalid("Философ уже выбрал способность.")
		}
		if t := RoleType(c.Role); !s.roleOnScript(c.Role) || (t != "townsfolk" && t != "outsider") {
			return true, invalid("Философ выбирает добрую роль.")
		}
		x.Used[p.ID+"|philosopher"] = true
		s.extraAfterOnceUse(p, "philosopher")
		if works {
			x.Abilities[p.ID] = c.Role
			x.FirstDay[p.ID] = s.Day
			s.snvInsertStep(p.ID, c.Role)
		} else {
			s.snvAbnormal(p.ID)
		}
	case "juggler":
		guesses := x.Guesses[p.ID]
		n := 0
		for _, guess := range guesses {
			q := s.player(guess.PlayerID)
			if q == nil {
				continue
			}
			r, _, err := s.registered(q, c)
			if err != nil {
				return true, err
			}
			if r == guess.Role {
				n++
			}
		}
		if x.GuessDay[p.ID] != s.Day-1 {
			return true, nil
		}
		return true, s.snvNumber(p, role, n, c.Number, len(guesses))
	case "eviltwin":
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if q.Alignment == p.Alignment {
			return true, invalid("Близнецы должны быть разных сторон.")
		}
		if works {
			x.Twins[p.ID] = q.ID
		}
		s.info(p.ID, Information{Role: role, Targets: c.Targets, LearnedRole: q.Role})
		s.info(q.ID, Information{Role: role, Targets: []string{p.ID}, LearnedRole: p.Role})
	case "witch", "cerenovus":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		if role == "cerenovus" {
			t := RoleType(c.Role)
			if !s.roleOnScript(c.Role) || (t != "townsfolk" && t != "outsider") {
				return true, invalid("Цереновус выбирает добрую роль.")
			}
			s.info(c.Targets[0], Information{Role: role, LearnedRole: c.Role, Text: "Убеждайте остальных, что вы эта роль; иначе Рассказчик может казнить вас."})
		}
		selection := SNVSelection{Target: c.Targets[0], Role: c.Role, Source: p.ID, Day: s.Day}
		if works {
			if role == "witch" {
				s.snvSetSelection(x.Curses, p, selection)
			} else {
				s.snvSetSelection(x.Madness, p, selection)
			}
		}
	case "pithag":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		if !s.roleOnScript(c.Role) || RoleType(c.Role) == "traveller" || RoleType(c.Role) == "fabled" {
			return true, invalid("Неизвестная обычная роль Ведьмы из ямы.")
		}
		if !works {
			return true, nil
		}
		for _, q := range s.Players {
			if q.Role == c.Role {
				return true, nil
			}
		}
		s.snvChange(s.player(c.Targets[0]), c.Role)
		if RoleType(c.Role) == "demon" {
			x.ArbitraryNight = s.Day
		}
	case "fanggu", "nodashii", "vigormortis", "vortox":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if !works || !q.Alive || s.protectedFromDemon(q) {
			return true, nil
		}
		if x.ArbitraryNight == s.Day {
			return true, nil
		}
		if role == "fanggu" && RoleType(q.Role) == "outsider" && !x.FangGuJumped && s.allowEvilChange(q) {
			x.FangGuJumped = true
			s.snvChangeRole(q, "fanggu", false)
			q.Alignment = "evil"
			s.info(q.ID, Information{Role: "alignment_change", Text: "Ваша сторона: злая."})
			return true, s.kill(p, "demon", false, "")
		}
		if role == "vigormortis" && RoleType(q.Role) == "minion" {
			neighbors := s.snvTownsfolkNeighbors(q)
			valid := len(neighbors) == 0
			direction := ""
			for at, neighbor := range neighbors {
				if neighbor.ID == c.TargetID {
					valid = true
					if at == 0 {
						direction = "left"
					} else {
						direction = "right"
					}
				}
			}
			if !valid {
				return true, invalid("Выберите соседнего Горожанина для отравления Вигормортисом.")
			}
			x.Vigormortis[q.ID] = SNVSelection{Source: p.ID, Target: c.TargetID, Role: direction, Day: s.Day}
		}
		return true, s.kill(q, "demon", false, "")
	case "sage", "sweetheart", "barber":
		if x.Reactions[p.ID] != role {
			return true, nil
		}
		return true, s.snvReaction(p, role, c)
	}
	return true, nil
}

func (s *State) snvInsertStep(id, role string) {
	// Acquired start-knowing abilities act tonight, even after night one.
	if !s.isNight() {
		return
	}
	metadata := roleCatalog[role]
	if metadata.Night.First == nil && metadata.Night.Other == nil {
		return
	}
	switch role {
	case "artist", "savant", "mutant", "sweetheart", "barber", "klutz", "virgin", "slayer", "soldier", "mayor", "saint", "recluse", "drunk":
		return
	}
	start := s.NightIndex + 1
	if start > len(s.NightQueue) {
		start = len(s.NightQueue)
	}
	for _, step := range s.NightQueue[start:] {
		if step.PlayerID == id && step.Role == role {
			return
		}
	}
	s.NightQueue = append(s.NightQueue, NightStep{PlayerID: id, Role: role})
}

func (s *State) snvChange(p *Player, role string) {
	s.snvChangeRole(p, role, true)
}
func (s *State) snvChangeRole(p *Player, role string, queue bool) {
	if p == nil {
		return
	}
	old := p.Role
	p.Role = role
	p.ShownRole = role
	p.MasterID = ""
	p.VirginUsed = false
	p.SlayerUsed = false
	x := s.snvState()
	delete(x.Abilities, p.ID)
	for key, selection := range x.Curses {
		if key == p.ID || selection.Source == p.ID {
			delete(x.Curses, key)
		}
	}
	for key, selection := range x.Madness {
		if key == p.ID || selection.Source == p.ID {
			delete(x.Madness, key)
		}
	}
	delete(x.Twins, p.ID)
	delete(x.Sweetheart, p.ID)
	delete(x.SnakePoison, p.ID)
	for key := range x.Used {
		if strings.HasPrefix(key, p.ID+"|") {
			delete(x.Used, key)
		}
	}
	delete(x.Guesses, p.ID)
	delete(x.GuessDay, p.ID)
	x.FirstDay[p.ID] = s.Day
	if s.isNight() {
		x.FirstDay[p.ID] = s.Day
	}
	s.endPersistent(p.ID, old)
	s.info(p.ID, Information{Role: "role_change", LearnedRole: role, Text: "Ваша роль изменилась; сторона сохранена."})
	if p.Alive && queue {
		s.snvInsertStep(p.ID, role)
	}
}

func (s *State) snvBeforeNominate(actor *Player) error {
	if s.SNV == nil || actor == nil || !actor.Alive || s.aliveCount() <= 3 {
		return nil
	}
	for source, selection := range s.SNV.Curses {
		if selection.Source != "" {
			source = selection.Source
		}
		q := s.player(source)
		if selection.Target == actor.ID && selection.Day == s.Day && s.snvAbility(q) == "witch" && s.snvActive(q) {
			return s.kill(actor, "witch", false, "")
		}
	}
	return nil
}

// Called after actual death but before victory. A stored reaction is resolved by
// the human Storyteller; it is never replaced with a random target.
func (s *State) snvAfterDeath(p *Player, cause string) error {
	x := s.snvState()
	role := s.snvAbility(p)
	wasHealthy := s.healthy(p)
	if cause == "execution" {
		for id, target := range x.Twins {
			q := s.player(id)
			if q != nil && s.snvAbility(q) == "eviltwin" && (((q.Alive || id == p.ID) && s.healthy(q)) || s.snvCanActDead(q)) && (target == p.ID || id == p.ID) && p.Alignment == "good" {
				s.finish("evil", "Казнён добрый близнец.")
				return nil
			}
		}
	}
	if role == "sage" && cause != "demon" {
		return nil
	}
	if role == "sage" || role == "sweetheart" || role == "barber" || role == "klutz" {
		x.Reactions[p.ID] = role
		x.DeathImpaired[p.ID] = !wasHealthy
		if s.Program != nil && role == "barber" && wasHealthy {
			for _, q := range s.Players {
				if q.Alive && RoleType(q.Role) == "demon" {
					s.info(q.ID, Information{Role: "barber", Targets: []string{p.ID}, Text: "Цирюльник умер. Ночью можно выбрать двух игроков для обмена ролями или пропустить ход."})
					break
				}
			}
		}
		if role == "sage" && s.isNight() {
			s.NightQueue = append(s.NightQueue, NightStep{PlayerID: p.ID, Role: "sage"})
		}
	}
	return nil
}

func (s *State) snvReaction(p *Player, role string, c Command) error {
	x := s.snvState()
	if p == nil || x.Reactions[p.ID] != role {
		return invalid("Нет ожидающего последствия смерти.")
	}
	switch role {
	case "sweetheart":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return err
		}
		if !x.DeathImpaired[p.ID] && s.healthy(p) {
			x.Sweetheart[p.ID] = c.Targets[0]
		}
	case "sage":
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		match := false
		for _, id := range c.Targets {
			r, _, err := s.registered(s.player(id), c)
			if err != nil {
				return err
			}
			if RoleType(r) == "demon" {
				match = true
			}
		}
		if s.snvFalseInfo(p) && match {
			return invalid("При Вортоксе обе цели Мудреца не должны быть Демонами.")
		}
		if !x.DeathImpaired[p.ID] && s.healthy(p) && !s.snvFalseInfo(p) && !match {
			return invalid("Одна из целей Мудреца должна определяться Демоном.")
		}
		if !match {
			s.snvAbnormal(p.ID)
		}
		s.info(p.ID, Information{Role: role, Targets: append([]string{}, c.Targets...)})
	case "barber":
		if !s.isNight() {
			return invalid("Обмен Цирюльника разрешается ночью.")
		}
		if len(c.Targets) == 0 {
			break
		}
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		demon := s.player(c.TargetID)
		if demon == nil || !demon.Alive || RoleType(demon.Role) != "demon" {
			return invalid("Укажите Демона, принимающего решение Цирюльника.")
		}
		for _, id := range c.Targets {
			q := s.player(id)
			if RoleType(q.Role) == "demon" && q.ID != demon.ID {
				return invalid("Цирюльник не меняет другого Демона.")
			}
		}
		if !x.DeathImpaired[p.ID] && s.healthy(p) {
			a, b := s.player(c.Targets[0]), s.player(c.Targets[1])
			ar, br := a.Role, b.Role
			s.snvChange(a, br)
			s.snvChange(b, ar)
		}
	case "klutz":
		if p.PublicAlive {
			return invalid("Олух ещё не узнал о смерти.")
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return err
		}
		q := s.player(c.Targets[0])
		if !q.Alive {
			return invalid("Олух выбирает живого игрока.")
		}
		s.event("klutz", p.ID, q.ID, "")
		_, a, err := s.registered(q, c)
		if err != nil {
			return err
		}
		if !x.DeathImpaired[p.ID] && s.healthy(p) && a == "evil" {
			winner := "evil"
			if p.Alignment == "evil" {
				winner = "good"
			}
			s.finish(winner, "Олух выбрал игрока, определившегося злым.")
		}
	default:
		return invalid("Неизвестное последствие смерти.")
	}
	delete(x.Reactions, p.ID)
	delete(x.DeathImpaired, p.ID)
	return nil
}

func (s *State) snvBlocksGoodWin() bool {
	if s.SNV == nil {
		return false
	}
	for id, target := range s.SNV.Twins {
		p, q := s.player(id), s.player(target)
		if p != nil && q != nil && p.Alive && q.Alive && s.snvAbility(p) == "eviltwin" && s.healthy(p) && p.Alignment != q.Alignment {
			return true
		}
	}
	return false
}

func (s *State) snvPending() bool {
	if s.SNV == nil {
		return false
	}
	timed := s.Program != nil && s.Program.Timing != nil
	for id, role := range s.SNV.Reactions {
		p := s.player(id)
		if role == "sweetheart" || role == "sage" || (!timed && role == "klutz" && p != nil && !p.PublicAlive) {
			return true
		}
	}
	return false
}

func (s *State) snvDusk() error {
	if s.snvVortox() && s.ExecutedID == "" {
		s.finish("evil", "При Вортоксе день закончился без казни.")
	}
	return nil
}

func (s *State) snvCommand(actor *Player, st bool, c Command) (bool, error) {
	switch c.Kind {
	case "ability":
		if actor == nil || !s.isDay() {
			return true, invalid("Дневной запрос сейчас недоступен.")
		}
		if (c.Role != "artist" && c.Role != "savant") || c.Role != s.shownAbility(actor) {
			return true, invalid("Укажите дневную информационную способность.")
		}
		if strings.TrimSpace(c.Text) == "" || len(c.Text) > 8000 {
			return true, invalid("Укажите вопрос или запрос до 8000 байт.")
		}
		s.Choices[actor.ID] = c
		return true, nil
	case "juggle":
		if actor == nil || !s.isDay() || len(c.Assignments) > 5 {
			return true, invalid("Жонглёр объявляет до пяти догадок днём.")
		}
		for _, a := range c.Assignments {
			if s.player(a.PlayerID) == nil || RoleType(a.Role) == "" {
				return true, invalid("Неизвестный игрок или роль в догадке.")
			}
		}
		x := s.snvState()
		first := x.FirstDay[actor.ID]
		if first == 0 {
			first = 1
		}
		if s.snvAbility(actor) == "juggler" && s.Day == first && actor.Alive {
			x.Guesses[actor.ID] = append([]Assignment{}, c.Assignments...)
			x.GuessDay[actor.ID] = s.Day
		}
		parts := []string{}
		for _, a := range c.Assignments {
			parts = append(parts, a.PlayerID+"="+a.Role)
		}
		s.event("juggle", actor.ID, "", strings.Join(parts, ", "))
		return true, nil
	case "resolve_ability", "reaction", "madness", "arbitrary_deaths", "abnormal":
		if !st {
			return true, ErrDenied
		}
	default:
		return false, nil
	}
	x := s.snvState()
	p := s.player(c.PlayerID)
	switch c.Kind {
	case "reaction":
		if p == nil {
			return true, invalid("Неизвестный источник последствия.")
		}
		return true, s.snvReaction(p, x.Reactions[p.ID], c)
	case "abnormal":
		if p == nil || strings.TrimSpace(c.Text) == "" {
			return true, invalid("Укажите игрока и причину ненормального результата.")
		}
		s.snvAbnormal(p.ID)
		return true, nil
	case "madness":
		if p == nil || !c.Yes || strings.TrimSpace(c.Text) == "" || s.ExecutedID != "" {
			return true, invalid("Подтвердите нарушение помешательства до дневной казни.")
		}
		valid := s.snvAbility(p) == "mutant" && s.snvActive(p)
		for id, selection := range x.Madness {
			if selection.Source != "" {
				id = selection.Source
			}
			q := s.player(id)
			if selection.Target == p.ID && selection.Day == s.Day && s.snvAbility(q) == "cerenovus" && s.snvActive(q) {
				valid = true
			}
		}
		if !valid {
			return true, invalid("Нет действующего помешательства с правом казни.")
		}
		s.execute(p)
		s.Pending = nil
		s.Ballot = nil
		if s.Winner == "" && s.isDay() {
			s.Phase = "dusk"
		}
		return true, nil
	case "arbitrary_deaths":
		if !s.isNight() || x.ArbitraryNight != s.Day {
			return true, invalid("Произвольные смерти доступны только после создания Демона Ведьмой из ямы.")
		}
		if err := s.targets(c.Targets, -1, true, ""); err != nil {
			return true, err
		}
		// Suppress intermediate wins until the full chosen chain is resolved.
		for _, id := range c.Targets {
			q := s.player(id)
			if q.Alive {
				q.Alive = false
				if err := s.snvAfterDeath(q, "pithag"); err != nil {
					return true, err
				}
			}
		}
		x.ArbitraryNight = 0
		s.checkVictory()
		return true, nil
	case "resolve_ability":
		if p == nil || !s.isDay() || (c.Role != "artist" && c.Role != "savant") {
			return true, invalid("Укажите дневную способность и её получателя.")
		}
		if s.snvAbility(p) != c.Role || (!p.Alive && !s.retainsAbilityAfterDeath(p)) {
			return true, nil
		}
		if c.Role == "artist" {
			if !s.extraOnceAvailable(p, "artist", x.Used[p.ID+"|artist"]) {
				return true, invalid("Художник уже получил ответ.")
			}
			truth, ok := snvTruth(c.Registration["truth"])
			if !ok || strings.TrimSpace(c.Text) == "" {
				return true, invalid("Рассказчик должен указать вопрос и его истинность.")
			}
			x.Used[p.ID+"|artist"] = true
			s.extraAfterOnceUse(p, "artist")
			return true, s.snvBoolean(p, "artist", truth, c.Yes)
		}
		key := fmt.Sprintf("%s|savant|%d", p.ID, s.Day)
		if !s.extraOnceAvailable(p, "savant", x.Used[key]) {
			return true, invalid("Учёный уже получил сведения сегодня.")
		}
		parts := strings.Split(strings.TrimSpace(c.Text), "\n")
		if len(parts) != 2 || strings.TrimSpace(parts[0]) == "" || strings.TrimSpace(parts[1]) == "" {
			return true, invalid("Укажите два утверждения на разных строках.")
		}
		a, okA := snvTruth(c.Registration["first"])
		b, okB := snvTruth(c.Registration["second"])
		if !okA || !okB {
			return true, invalid("Рассказчик должен оценить истинность обоих утверждений.")
		}
		if s.snvFalseInfo(p) {
			if a || b {
				return true, invalid("При Вортоксе оба утверждения Учёного ложны.")
			}
		} else if s.healthy(p) && a == b {
			return true, invalid("Учёный получает одно истинное и одно ложное утверждение.")
		}
		x.Used[key] = true
		s.extraAfterOnceUse(p, "savant")
		s.info(p.ID, Information{Role: "savant", Text: c.Text})
		if a == b {
			s.snvAbnormal(p.ID)
		}
		return true, nil
	}
	return true, nil
}

func snvTruth(value string) (bool, bool) {
	switch value {
	case "true":
		return true, true
	case "false":
		return false, true
	}
	return false, false
}

func (s *State) snvRecordVote(p *Player, yes bool) {
	if p != nil && yes {
		x := s.snvState()
		x.Votes = append(x.Votes, SNVSelection{Source: p.ID, Role: p.Role, Day: s.Day})
	}
}
func (s *State) snvRecordNomination(p *Player) {
	if p != nil {
		x := s.snvState()
		x.Nominations = append(x.Nominations, SNVSelection{Source: p.ID, Role: p.Role, Day: s.Day})
	}
}

func (s *State) snvSetSelection(selections map[string]SNVSelection, p *Player, selection SNVSelection) {
	double := s.Extra != nil && s.Extra.Double == p.ID && s.hasActiveRole("barista")
	if !double {
		for key, old := range selections {
			if key == p.ID || old.Source == p.ID {
				delete(selections, key)
			}
		}
		selections[p.ID] = selection
		return
	}
	if old, exists := selections[p.ID]; !exists || old.Day != s.Day {
		for key, old := range selections {
			if key == p.ID || old.Source == p.ID {
				delete(selections, key)
			}
		}
		selections[p.ID] = selection
	} else {
		selections[p.ID+"|"+selection.Target] = selection
	}
}
