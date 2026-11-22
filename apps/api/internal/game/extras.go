package game

import (
	"sort"
	"strings"
)

// ExtraState contains only authoritative, private reminders. Public projections
// expose Traveller characters and announced Fabled, never their alignments.
type ExtraState struct {
	Fabled           []string          `json:"fabled,omitempty"`
	Used             map[string]bool   `json:"used"`
	Daily            map[string]int    `json:"daily"`
	Targets          map[string]string `json:"targets"`
	Abilities        map[string]string `json:"abilities"`
	Tokens           map[string]int    `json:"tokens"`
	Sober            string            `json:"sober,omitempty"`
	Double           string            `json:"double,omitempty"`
	Bone             string            `json:"bone,omitempty"`
	Funny            string            `json:"funny,omitempty"`
	Duchess          []string          `json:"duchess,omitempty"`
	DuchessLiar      string            `json:"duchessLiar,omitempty"`
	Revolutionary    []string          `json:"revolutionary,omitempty"`
	Fiddler          []string          `json:"fiddler,omitempty"`
	ToymakerSkipped  bool              `json:"toymakerSkipped"`
	FabledState      *FabledState      `json:"fabledState,omitempty"`
	InitialEvil      map[string]bool   `json:"initialEvil,omitempty"`
	ExileReturnPhase string            `json:"exileReturnPhase,omitempty"`
}

func (s *State) extras() *ExtraState {
	if s.Extra == nil {
		s.Extra = &ExtraState{}
	}
	e := s.Extra
	if e.Used == nil {
		e.Used = map[string]bool{}
	}
	if e.Daily == nil {
		e.Daily = map[string]int{}
	}
	if e.Targets == nil {
		e.Targets = map[string]string{}
	}
	if e.Abilities == nil {
		e.Abilities = map[string]string{}
	}
	if e.Tokens == nil {
		e.Tokens = map[string]int{}
	}
	return e
}
func (s *State) hasFabled(role string) bool {
	if s.Extra != nil {
		for _, r := range s.Extra.Fabled {
			if r == role {
				return true
			}
		}
	}
	return false
}
func (s *State) extraImpaired(p *Player) bool { return false }
func (s *State) extraSober(p *Player) bool {
	return p != nil && (p.Role == "beggar" || (s.Extra != nil && s.Extra.Sober == p.ID && s.hasActiveRole("barista")))
}
func (s *State) hasActiveRole(role string) bool {
	for i := range s.Players {
		p := &s.Players[i]
		if p.Role == role && p.Alive && !p.Exiled && healthy(p) && !s.bmrImpaired(p) && !s.snvImpaired(p) {
			return true
		}
	}
	return false
}
func (s *State) voudonActive() bool { return s.hasActiveRole("voudon") }
func (s *State) extraCanActDead(p *Player) bool {
	return p != nil && s.Extra != nil && s.Extra.Bone == p.ID && s.hasActiveRole("bonecollector")
}
func (s *State) extraPending() bool { return s.Extra != nil && len(s.Extra.Fiddler) > 0 }
func (s *State) nightRoleMatches(p *Player, role string, first bool) bool {
	if s.expansionBoffinGift(p) == role && role != "" {
		return true
	}
	if p.Role == "drunk" {
		return p.ShownRole == role
	}
	if p.Role == "hermit" {
		return s.hasAbility(p, role) || role == p.ShownRole
	}
	if p.Role == "marionette" {
		return role == "marionette" || p.ShownRole == role
	}
	if p.Role == "lunatic" {
		return role == "lunatic"
	}
	if s.Extra != nil && s.Extra.Abilities[p.ID] == role {
		return true
	}
	for _, r := range s.snvNightRoles(p, first) {
		if r == role {
			return true
		}
	}
	return false
}
func (s *State) extraBuildNight(first bool) {
	e := s.extras()
	for i := range s.Players {
		p := &s.Players[i]
		if p.Exiled || !p.Alive {
			continue
		}
		if p.Role == "apprentice" && e.Abilities[p.ID] == "" {
			s.NightQueue = append(s.NightQueue, NightStep{p.ID, "apprentice"})
		}
	}
	// Keep acquired abilities at the same canonical position as their original.
	order := nightOrder.Other
	if first {
		order = nightOrder.First
	}
	position := map[string]int{}
	for i, r := range order {
		position[r] = i + 1
	}
	if !first {
		position["minioninfo"] = 0
		position["demoninfo"] = 0
	}
	sort.SliceStable(s.NightQueue, func(i, j int) bool { return position[s.NightQueue[i].Role] < position[s.NightQueue[j].Role] })
}
func (s *State) extraDusk() {
	e := s.extras()
	e.Daily = map[string]int{}
	e.Targets = map[string]string{}
	e.Sober = ""
	e.Double = ""
	e.Bone = ""
	e.Funny = ""
}
func (s *State) extraBeforeKill(p *Player, cause string) bool {
	return false
}
func (s *State) extraBeforeAdvance() error {
	if !s.nominationOpen() {
		return nil
	}
	for i := range s.Players {
		p := &s.Players[i]
		if p.Role == "bishop" && s.active(p) && s.extras().Daily[p.ID] == 0 {
			return invalid("До завершения номинаций Епископ требует номинацию игрока противоположной стороны.")
		}
	}
	return nil
}
func (s *State) extraAfterKill(p *Player, cause string) {
	if p.Role == "beggar" {
		s.extras().Tokens[p.ID] = 1
		s.restoreGhostVote(p)
	}
}
func (s *State) livingVoters() int {
	n := 0
	for _, p := range s.Players {
		if p.PublicAlive && !p.Exiled {
			n++
		}
	}
	return n
}
func (s *State) extraVote(p *Player) (int, error) {
	if p.Exiled {
		return 0, invalid("Изгнанный не голосует.")
	}
	if s.voudonActive() && p.PublicAlive && p.Role != "voudon" {
		return 0, invalid("При Вудуисте голосуют только мёртвые и Вудуист.")
	}
	e := s.extras()
	if p.Role == "beggar" && !s.voudonActive() {
		if e.Tokens[p.ID] < 1 {
			return 0, invalid("Нищему нужен переданный жетон голоса.")
		}
		e.Tokens[p.ID]--
	}
	weight := 1
	for source, target := range e.Targets {
		q := s.player(source)
		if target == p.ID && q != nil && s.active(q) {
			if q.Role == "bureaucrat" {
				weight *= 3
			}
			if q.Role == "thief" {
				weight = -weight
			}
		}
	}
	return weight, nil
}
func (s *State) exile(p *Player) {
	if p.Role == "deviant" && s.active(p) && s.Extra != nil && s.Extra.Funny == p.ID {
		return
	}
	// Exile is a death, not leaving the game: the player keeps their token.
	_ = s.kill(p, "exile", false, "")
	s.event("exile", p.ID, "", "")
}
func (s *State) extraNomination(actor *Player, st bool, c Command) error {
	if s.hasActiveRole("bishop") {
		return invalid("При Епископе номинирует Рассказчик через действие Странника.")
	}
	target := s.player(c.TargetID)
	if target == nil {
		return invalid("Недопустимая цель.")
	}
	if target.Exiled || RoleType(target.Role) == "traveller" {
		return invalid("Странники подлежат изгнанию, а не номинации на казнь.")
	}
	if !target.PublicAlive {
		return invalid("Номинировать можно только живых игроков.")
	}
	return nil
}

// PrivateChatAllowed applies the Matron's current seating restriction. The
// storage boundary separately authenticates both users; a non-player here is
// the Storyteller, who may always communicate privately with their players.
func PrivateChatAllowed(s *State, firstID, secondID string) bool {
	if s == nil {
		return false
	}
	if !s.hasActiveRole("matron") {
		return true
	}
	a, b := s.player(firstID), s.player(secondID)
	if a == nil || b == nil {
		return true
	}
	n := len(s.Players)
	distance := (a.Seat - b.Seat + n) % n
	return distance == 1 || distance == n-1
}

func (s *State) extraDouble(p *Player) bool {
	return p != nil && s.Extra != nil && s.Extra.Double == p.ID && s.hasActiveRole("barista")
}
func (s *State) extraOnceAvailable(p *Player, role string, used bool) bool {
	if !s.extraDouble(p) {
		return !used
	}
	e := s.extras()
	key := "double|" + p.ID + "|" + role
	if e.Daily[key+"|limit"] == 0 {
		limit := 2
		if used {
			limit = 1
		}
		e.Daily[key+"|limit"] = limit
	}
	return e.Daily[key] < e.Daily[key+"|limit"]
}
func (s *State) extraAfterOnceUse(p *Player, role string) {
	if s.extraDouble(p) {
		s.extras().Daily["double|"+p.ID+"|"+role]++
	}
}
func (s *State) extraSpent(p *Player, role string) bool {
	if s.Extra != nil && s.Extra.Used["first|"+p.ID+"|"+role] {
		return true
	}
	switch role {
	case "courtier", "professor", "assassin", "fool":
		return s.BMR != nil && s.BMR.Used[p.ID]
	case "slayer":
		return p.SlayerUsed
	case "virgin":
		return p.VirginUsed
	}
	return s.SNV != nil && s.SNV.Used[p.ID+"|"+role]
}
func (s *State) extraGrantDouble(p *Player) {
	defer s.extraSortFutureNight()
	e := s.extras()
	e.Double = p.ID
	for key := range e.Daily {
		if strings.HasPrefix(key, "double|"+p.ID+"|") {
			delete(e.Daily, key)
		}
	}
	role := s.ability(p)
	if p.Role == "philosopher" && role != "philosopher" {
		// The original once-per-game choice can be used again, even though the
		// Philosopher now normally wakes with the acquired ability.
		s.snvInsertStep(p.ID, "philosopher")
	}
	metadata := roleCatalog[role]
	first := s.Phase == "first_night"
	nightRole := metadata.Night.Other != nil
	if first {
		nightRole = metadata.Night.First != nil
	}
	if !first && metadata.Night.First != nil && metadata.Night.Other == nil {
		nightRole = true
	}
	if !nightRole || role == "tinker" {
		return
	}
	for i := s.NightIndex + 1; i < len(s.NightQueue); i++ {
		if s.NightQueue[i].PlayerID == p.ID && s.NightQueue[i].Role == role {
			step := s.NightQueue[i]
			s.NightQueue = append(s.NightQueue[:i+1], append([]NightStep{step}, s.NightQueue[i+1:]...)...)
			return
		}
	}
	count := 2
	if s.extraSpent(p, role) {
		count = 1
	}
	// snvInsertStep deliberately deduplicates acquired abilities. A Barista
	// grant must instead persist both distinct opportunities to act.
	for range count {
		s.NightQueue = append(s.NightQueue, NightStep{PlayerID: p.ID, Role: role})
	}
}
func (s *State) extraSortFutureNight() {
	start := s.NightIndex + 1
	if start >= len(s.NightQueue) {
		return
	}
	order := nightOrder.Other
	if s.Phase == "first_night" {
		order = nightOrder.First
	}
	position := map[string]int{}
	for i, role := range order {
		position[role] = i + 1
	}
	priority := func(role string) int {
		if n := position[role]; n > 0 {
			return n
		}
		return len(order) + 1
	}
	sort.SliceStable(s.NightQueue[start:], func(i, j int) bool {
		return priority(s.NightQueue[start+i].Role) < priority(s.NightQueue[start+j].Role)
	})
}
func (s *State) extraNight(p *Player, role string, c Command) (bool, error) {
	e := s.extras()
	if RoleType(role) == "demon" && s.hasFabled("toymaker") && (len(c.Targets) == 0 || (!e.ToymakerSkipped && s.aliveCount() <= 3)) {
		e.ToymakerSkipped = true
		return true, nil
	}
	switch role {
	case "bureaucrat", "thief":
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		if s.active(p) {
			e.Targets[p.ID] = c.Targets[0]
		}
		return true, nil
	case "apprentice":
		kind := "townsfolk"
		if p.Alignment == "evil" {
			kind = "minion"
		}
		if RoleType(c.Role) != kind || !s.roleOnScript(c.Role) || e.Abilities[p.ID] != "" {
			return true, invalid("Назначьте Подмастерью способность нужной стороны один раз.")
		}
		e.Abilities[p.ID] = c.Role
		s.info(p.ID, Information{Role: role, LearnedRole: c.Role})
		s.snvInsertStep(p.ID, c.Role)
		return true, nil
	case "barista":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		if !s.active(p) {
			return true, nil
		}
		q := s.player(c.Targets[0])
		if c.Number == 2 {
			s.extraGrantDouble(q)
		} else {
			e.Sober = q.ID
		}
		s.info(q.ID, Information{Role: role, Number: &c.Number, Text: "Эффект Баристы до заката: 1 — трезвость и правдивая информация; 2 — способность работает дважды."})
		return true, nil
	case "bonecollector":
		if len(c.Targets) == 0 {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if e.Used[p.ID] || q.Alive {
			return true, invalid("Сборщик костей один раз выбирает мёртвого.")
		}
		e.Used[p.ID] = true
		if s.active(p) {
			e.Bone = q.ID
			s.NightQueue = append(s.NightQueue, NightStep{q.ID, q.ShownRole})
		}
		return true, nil
	case "harlot":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if !q.Alive {
			return true, invalid("Нужен живой игрок.")
		}
		if s.active(p) && c.Yes {
			r, _, err := s.registered(q, c)
			if err != nil {
				return true, err
			}
			s.info(p.ID, Information{Role: role, LearnedRole: r, Targets: c.Targets})
			if c.Number == 2 {
				if err = s.kill(q, "harlot", false, ""); err != nil {
					return true, err
				}
				return true, s.kill(p, "harlot", false, "")
			}
		}
		return true, nil
	}
	return false, nil
}
func (s *State) extraCommand(actor *Player, st bool, c Command) (bool, error) {
	switch c.Kind {
	case "admit_traveler":
		if !st {
			return true, ErrDenied
		}
		if s.Phase == "preparation" || s.Winner != "" || s.player(c.PlayerID) != nil || RoleType(c.Role) != "traveller" || c.PlayerID == "" {
			return true, invalid("Приём Странника сейчас невозможен.")
		}
		n := 0
		for _, p := range s.Players {
			if !p.Exiled {
				n++
			}
			if p.Role == c.Role && !p.Exiled {
				return true, invalid("Такая роль Странника уже в партии.")
			}
		}
		if n >= 20 {
			return true, invalid("В круге не более 20 игроков.")
		}
		a := "good"
		if c.Yes {
			a = "evil"
		}
		s.Players = append(s.Players, Player{ID: c.PlayerID, Name: c.Text, Seat: len(s.Players), Role: c.Role, ShownRole: c.Role, Alignment: a, Alive: true, PublicAlive: true, GhostVote: true})
		s.event("traveler_join", c.PlayerID, "", c.Role)
		if c.Yes {
			for _, p := range s.Players {
				if RoleType(p.Role) == "demon" {
					s.info(c.PlayerID, Information{Role: c.Role, Targets: []string{p.ID}, Text: "Демон: " + p.Name})
				}
			}
		}
		return true, nil
	case "exile":
		p := s.player(c.TargetID)
		if actor == nil || p == nil || p.Exiled || RoleType(p.Role) != "traveller" || !s.isDay() || s.candidateVotingActive() || s.Ballot != nil || s.Pending != nil || s.extras().Daily["exile|"+p.ID] > 0 {
			return true, invalid("Изгнание сейчас недоступно.")
		}
		order := []string{}
		s.extras().Daily["exile|"+p.ID] = 1
		s.extras().ExileReturnPhase = s.Phase
		for _, q := range s.Players {
			if !q.Exiled {
				order = append(order, q.ID)
			}
		}
		s.Ballot = &Ballot{Kind: "exile", NominatorID: actor.ID, NomineeID: p.ID, Order: order, Hands: map[string]bool{}, Counted: map[string]bool{}, Threshold: (len(order) + 1) / 2}
		s.Phase = "voting"
		s.event("exile_proposal", actor.ID, p.ID, "")
		return true, nil
	case "donate_vote":
		p := s.player(c.TargetID)
		if actor == nil || actor.PublicAlive || !actor.GhostVote || p == nil || p.Role != "beggar" || p.Exiled {
			return true, invalid("Передать можно свой оставшийся посмертный голос Нищему.")
		}
		actor.GhostVote = false
		s.extras().Tokens[p.ID]++
		_, a, err := s.registered(actor, c)
		if err != nil {
			return true, err
		}
		s.info(p.ID, Information{Role: "beggar", Targets: []string{actor.ID}, Text: "Сторона дарителя: " + fabledAlignmentRu(a)})
		return true, nil
	case "fabled":
		if !st {
			return true, ErrDenied
		}
		if RoleType(c.Role) != "fabled" {
			return true, invalid("Неизвестный Сказочник.")
		}
		e := s.extras()
		roles := []string{}
		for _, r := range e.Fabled {
			if r != c.Role {
				roles = append(roles, r)
			}
		}
		if c.Yes {
			roles = append(roles, c.Role)
		}
		e.Fabled = roles
		s.event("fabled", "", "", c.Role)
		return true, nil
	case "fabled_action":
		if !st {
			return true, ErrDenied
		}
		return true, s.fabledAction(c)
	case "traveler_action":
		if !st {
			return true, ErrDenied
		}
		return true, s.travelerAction(c)
	}
	return false, nil
}
func (s *State) travelerAction(c Command) error {
	p := s.player(c.PlayerID)
	if p == nil || p.Exiled || RoleType(p.Role) != "traveller" {
		return invalid("Неизвестный Странник.")
	}
	e := s.extras()
	if !s.active(p) {
		return nil
	}
	switch p.Role {
	case "matron":
		if !s.isDay() || e.Daily[p.ID] >= 3 {
			return invalid("Матрона меняет места до трёх раз в день.")
		}
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		a, b := s.player(c.Targets[0]), s.player(c.Targets[1])
		for _, player := range []*Player{a, b} {
			if player.ColorSeat == 0 {
				player.ColorSeat = player.Seat + 1
			}
		}
		a.Seat, b.Seat = b.Seat, a.Seat
		sort.Slice(s.Players, func(i, j int) bool { return s.Players[i].Seat < s.Players[j].Seat })
		e.Daily[p.ID]++
		s.event("seat_swap", c.Targets[0], c.Targets[1], "")
	case "deviant":
		if c.Yes {
			e.Funny = p.ID
		} else {
			e.Funny = ""
		}
	case "gunslinger":
		q := s.player(c.TargetID)
		if q == nil || e.Daily[p.ID] > 0 || !s.isDay() {
			return invalid("Выстрел Стрелка недоступен.")
		}
		firstBallot := false
		voted := false
		for _, h := range s.History {
			if h.Day != s.Day {
				continue
			}
			if h.Kind == "ballot" {
				firstBallot = true
				break
			}
			if h.Kind == "vote" && h.PlayerID == q.ID && h.Yes {
				voted = true
			}
		}
		if !firstBallot || !voted {
			return invalid("Выберите голосовавшего в первом подсчёте дня.")
		}
		e.Daily[p.ID]++
		return s.kill(q, "gunslinger", false, "")
	case "judge":
		if e.Used[p.ID] || !s.isDay() || (s.Ballot != nil && s.Ballot.Kind == "exile") {
			return invalid("Судья один раз изменяет чужую номинацию.")
		}
		nominee, nominator := "", ""
		if s.Pending != nil && s.Pending.Kind == "nomination" {
			nominee, nominator = s.Pending.TargetID, s.Pending.PlayerID
		} else if s.Ballot != nil {
			nominee, nominator = s.Ballot.NomineeID, s.Ballot.NominatorID
		} else {
			for i := len(s.History) - 1; i >= 0; i-- {
				h := s.History[i]
				if h.Day == s.Day && (h.Kind == "ballot" || h.Kind == "nomination") {
					nominee, nominator = h.TargetID, h.PlayerID
					break
				}
			}
		}
		q := s.player(nominee)
		if q == nil || nominator == p.ID || s.ExecutedID != "" {
			return invalid("Нет текущей чужой номинации для решения Судьи.")
		}
		e.Used[p.ID] = true
		s.Ballot = nil
		s.Pending = nil
		if c.Yes {
			s.execute(q)
			if s.Winner == "" {
				s.Phase = "dusk"
			}
		} else {
			s.BlockID = ""
			s.BlockVotes = 0
			s.Tied = false
			for _, h := range s.History {
				if h.Day != s.Day || h.Kind != "ballot" || h.TargetID == q.ID {
					continue
				}
				threshold := (s.livingVoters() + 1) / 2
				if s.voudonActive() {
					threshold = 1
				}
				if h.Number >= threshold {
					if h.Number > s.BlockVotes {
						s.BlockID = h.TargetID
						s.BlockVotes = h.Number
						s.Tied = false
					} else if h.Number == s.BlockVotes {
						s.Tied = true
					}
				}
			}
			if !s.CandidateVoting {
				s.Phase = "nominations"
				break
			}
			for i := range s.Nominees {
				if s.Nominees[i].NomineeID == q.ID {
					s.Nominees[i].Completed = true
					s.Nominees[i].Votes = 0
				}
			}
			if s.Phase == "voting" {
				s.openCandidateWindow()
			}
		}
	case "scapegoat":
		q := s.player(s.BlockID)
		if s.Phase != "execution" || q == nil || q.Alignment != p.Alignment {
			return invalid("Козёл отпущения заменяет казнь своей стороны.")
		}
		if c.Yes {
			s.BlockID = p.ID
		}
	case "bishop":
		q := s.player(c.TargetID)
		if q == nil || !q.PublicAlive || q.Exiled || RoleType(q.Role) == "traveller" || !s.nominationOpen() || s.Pending != nil || s.Nominated[q.ID] {
			return invalid("Номинация Епископа недоступна.")
		}
		s.Pending = &PublicAction{Kind: "nomination", PlayerID: p.ID, TargetID: q.ID}
		s.Nominated[q.ID] = true
		if q.Alignment != p.Alignment {
			e.Daily[p.ID] = 1
		}
		s.event("nomination", p.ID, q.ID, "")
	case "butcher":
		if s.ExecutedID == "" || e.Daily[p.ID] > 0 || s.Pending != nil || s.Ballot != nil {
			return invalid("Мясник даёт дополнительную номинацию после первой казни.")
		}
		q := s.player(c.TargetID)
		if q == nil || !q.PublicAlive || q.Exiled || RoleType(q.Role) == "traveller" {
			return invalid("Недопустимая цель.")
		}
		e.Daily[p.ID]++
		if err := s.snvBeforeNominate(p); err != nil {
			return err
		}
		s.snvRecordNomination(p)
		if s.CandidateVoting {
			s.Phase = "execution"
			s.Nominees = nil
			s.RoundVotes = nil
		} else {
			s.Phase = "nominations"
		}
		s.BlockID = ""
		s.BlockVotes = 0
		s.Tied = false
		s.Pending = &PublicAction{Kind: "nomination", PlayerID: p.ID, TargetID: q.ID}
		s.event("nomination", p.ID, q.ID, "")
	default:
		return invalid("Эта способность разрешается ночью.")
	}
	return nil
}
func (s *State) fabledAction(c Command) error {
	return s.applyFabled(c)
}
