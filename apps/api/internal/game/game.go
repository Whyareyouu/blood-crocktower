package game

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"unicode/utf8"
)

// RoleType uses the stable IDs from the existing official catalog.
func RoleType(role string) string {
	switch role {
	case "washerwoman", "librarian", "investigator", "chef", "empath", "fortuneteller", "undertaker", "monk", "ravenkeeper", "virgin", "slayer", "soldier", "mayor":
		return "townsfolk"
	case "butler", "drunk", "recluse", "saint":
		return "outsider"
	case "poisoner", "spy", "scarletwoman", "baron":
		return "minion"
	case "imp":
		return "demon"
	}
	return ""
}
func alignment(role string) string {
	if t := RoleType(role); t == "minion" || t == "demon" {
		return "evil"
	}
	return "good"
}

// New starts the preparation stage; nil assignments intentionally leave roles
// unassigned so a human can configure the Grimoire after the seats are saved.
func New(players []Player, assignments []Assignment, bluffs []string, redHerring string) (*State, error) {
	if len(players) < 5 || len(players) > 15 {
		return nil, invalid("Нужно от 5 до 15 обычных игроков.")
	}
	s := &State{Phase: "preparation", Players: append([]Player{}, players...), Bluffs: []string{}, NightQueue: []NightStep{}, Choices: map[string]Command{}, Information: map[string][]Information{}, History: []PublicEvent{}, Nominated: map[string]bool{}, Nominators: map[string]bool{}}
	ids, seats := map[string]bool{}, map[int]bool{}
	for i := range s.Players {
		p := &s.Players[i]
		if p.ID == "" || ids[p.ID] || seats[p.Seat] || p.Seat < 0 || p.Seat >= len(players) {
			return nil, invalid("Игроки и места должны быть уникальны.")
		}
		ids[p.ID] = true
		seats[p.Seat] = true
		*p = Player{ID: p.ID, Name: p.Name, Seat: p.Seat, Alive: true, PublicAlive: true, GhostVote: true}
	}
	sort.Slice(s.Players, func(i, j int) bool { return s.Players[i].Seat < s.Players[j].Seat })
	if len(assignments) > 0 {
		if err := s.configure(assignments, bluffs, redHerring); err != nil {
			return nil, err
		}
	}
	return s, nil
}
func invalid(message string) error { return fmt.Errorf("%w: %s", ErrInvalid, message) }
func (s *State) player(id string) *Player {
	for i := range s.Players {
		if s.Players[i].ID == id {
			return &s.Players[i]
		}
	}
	return nil
}
func (s *State) aliveCount() int {
	n := 0
	for _, p := range s.Players {
		if p.Alive {
			n++
		}
	}
	return n
}
func healthy(p *Player) bool   { return p != nil && !p.Poisoned && p.Role != "drunk" }
func active(p *Player) bool    { return healthy(p) && p.Alive }
func (s *State) isNight() bool { return s.Phase == "first_night" || s.Phase == "night" }
func (s *State) isDay() bool {
	switch s.Phase {
	case "day", "nominations", "voting", "execution":
		return true
	}
	return false
}
func (s *State) event(kind, player, target, text string) {
	s.History = append(s.History, PublicEvent{Day: s.Day, Kind: kind, PlayerID: player, TargetID: target, Text: text})
}
func (s *State) info(id string, info Information) {
	info.Day = s.Day
	s.Information[id] = append(s.Information[id], info)
}

func (s *State) configure(assignments []Assignment, bluffs []string, redHerring string) error {
	if len(assignments) != len(s.Players) {
		return invalid("Назначьте роль каждому игроку.")
	}
	seen, roles, shown := map[string]bool{}, map[string]bool{}, map[string]bool{}
	counts := map[string]int{}
	for _, a := range assignments {
		p := s.player(a.PlayerID)
		if p == nil || seen[a.PlayerID] || RoleType(a.Role) == "" || roles[a.Role] {
			return invalid("Состав содержит неизвестную или повторяющуюся роль.")
		}
		seen[a.PlayerID] = true
		roles[a.Role] = true
		counts[RoleType(a.Role)]++
		display := a.ShownRole
		if display == "" {
			display = a.Role
		}
		if a.Role == "drunk" {
			if RoleType(display) != "townsfolk" {
				return invalid("Пьянице показывается роль Горожанина.")
			}
		} else if display != a.Role {
			return invalid("Показанная роль отличается только у Пьяницы.")
		}
		if shown[display] {
			return invalid("Показанные роли не должны повторяться.")
		}
		shown[display] = true
		p.Role = a.Role
		p.ShownRole = display
		p.Alignment = alignment(a.Role)
	}
	// Official player-count table; the Baron replaces two Townsfolk with Outsiders.
	n := len(s.Players)
	minions := 1 + (n-7)/3
	if n < 7 {
		minions = 1
	}
	outsiders := (n - 7) % 3
	if n < 7 {
		outsiders = n - 5
	}
	townsfolk := n - minions - outsiders - 1
	if roles["baron"] {
		outsiders += 2
		townsfolk -= 2
	}
	if counts["demon"] != 1 || counts["minion"] != minions || counts["outsider"] != outsiders || counts["townsfolk"] != townsfolk {
		return invalid("Состав не соответствует числу игроков и Барону.")
	}
	if roles["drunk"] {
		for _, p := range s.Players {
			if p.Role == "drunk" && roles[p.ShownRole] {
				return invalid("Показанная Пьянице роль уже находится в игре.")
			}
		}
	}
	if len(bluffs) != 3 {
		return invalid("Укажите три отсутствующие добрые роли для блефа.")
	}
	safe := map[string]bool{}
	for _, role := range bluffs {
		t := RoleType(role)
		if (t != "townsfolk" && t != "outsider") || roles[role] || shown[role] || safe[role] {
			return invalid("Роли для блефа должны быть разными и отсутствовать в игре.")
		}
		safe[role] = true
	}
	ft := false
	for _, p := range s.Players {
		if p.ShownRole == "fortuneteller" {
			ft = true
		}
	}
	if ft {
		p := s.player(redHerring)
		if p == nil || p.Alignment != "good" {
			return invalid("Красная селёдка должна быть добрым игроком.")
		}
	} else if redHerring != "" && s.player(redHerring) == nil {
		return invalid("Неизвестная красная селёдка.")
	}
	s.Bluffs = append([]string{}, bluffs...)
	s.RedHerring = redHerring
	return nil
}

// Apply is atomic even without a database: rejected commands leave state intact.
// Authentication and per-game serialization belong to the storage boundary.
func Apply(s *State, actorID string, storyteller bool, c Command) error {
	if s == nil {
		return invalid("Партия не создана.")
	}
	data, err := json.Marshal(s)
	if err != nil {
		return err
	}
	var next State
	if err = json.Unmarshal(data, &next); err != nil {
		return err
	}
	if next.Choices == nil {
		next.Choices = map[string]Command{}
	}
	if next.Information == nil {
		next.Information = map[string][]Information{}
	}
	if next.Nominated == nil {
		next.Nominated = map[string]bool{}
	}
	if next.Nominators == nil {
		next.Nominators = map[string]bool{}
	}
	if err = next.apply(actorID, storyteller, c); err != nil {
		return err
	}
	*s = next
	return nil
}
func (s *State) apply(actorID string, storyteller bool, c Command) error {
	actor := s.player(actorID)
	if !storyteller && actor == nil {
		return ErrDenied
	}
	if c.Kind == "claim" {
		text := strings.TrimSpace(c.Text)
		if text == "" || utf8.RuneCountInString(text) > 2000 {
			return invalid("Заявление должно содержать 1–2000 символов.")
		}
		s.event("claim", actorID, "", text)
		return nil
	}
	if s.Winner != "" {
		return invalid("Партия завершена.")
	}
	switch c.Kind {
	case "configure":
		if !storyteller {
			return ErrDenied
		}
		if s.Phase != "preparation" {
			return invalid("Подготовка уже завершена.")
		}
		return s.configure(c.Assignments, c.Bluffs, c.RedHerring)
	case "advance":
		if !storyteller {
			return ErrDenied
		}
		return s.advance()
	case "night_choice":
		if actor == nil || !s.isNight() {
			return invalid("Ночной выбор сейчас недоступен.")
		}
		if RoleType(c.Role) == "" || len(c.Targets) > 2 {
			return invalid("Укажите роль и не более двух целей.")
		}
		if err := s.targets(c.Targets, -1, false, ""); err != nil {
			return err
		}
		// Identical availability for all roles (including bluffs, dead and poisoned).
		s.Choices[actorID] = Command{Kind: c.Kind, Role: c.Role, Targets: append([]string{}, c.Targets...), Text: strings.TrimSpace(c.Text)}
		return nil
	case "night_resolve":
		if !storyteller {
			return ErrDenied
		}
		return s.resolveNight(c)
	case "nominate":
		if actor == nil || s.Phase != "nominations" || s.Pending != nil || !actor.PublicAlive || s.Nominators[actorID] || s.Nominated[c.TargetID] || s.player(c.TargetID) == nil {
			return invalid("Номинация сейчас недоступна.")
		}
		s.Nominators[actorID] = true
		s.Nominated[c.TargetID] = true
		s.Pending = &PublicAction{Kind: "nomination", PlayerID: actorID, TargetID: c.TargetID}
		s.event("nomination", actorID, c.TargetID, "")
		return nil
	case "resolve_nomination":
		if !storyteller {
			return ErrDenied
		}
		return s.resolveNomination(c)
	case "slayer":
		if actor == nil || !s.isDay() || s.Pending != nil || s.player(c.TargetID) == nil {
			return invalid("Публичное действие сейчас недоступно.")
		}
		s.Pending = &PublicAction{Kind: "slayer", PlayerID: actorID, TargetID: c.TargetID}
		s.event("slayer", actorID, c.TargetID, "")
		return nil
	case "resolve_slayer":
		if !storyteller {
			return ErrDenied
		}
		return s.resolveSlayer(c)
	case "vote":
		if actor == nil || s.Phase != "voting" || s.Ballot == nil {
			return invalid("Голосование сейчас недоступно.")
		}
		b := s.Ballot
		if _, ok := b.Counted[actorID]; ok {
			return invalid("Голос уже подсчитан.")
		}
		if c.Yes && !actor.PublicAlive && !actor.GhostVote {
			return invalid("Посмертный голос уже использован.")
		}
		b.Hands[actorID] = c.Yes
		return nil
	case "count_vote":
		if !storyteller {
			return ErrDenied
		}
		return s.countVote()
	default:
		return invalid("Неизвестное игровое действие.")
	}
}
func (s *State) targets(ids []string, n int, distinct bool, exclude string) error {
	if n >= 0 && len(ids) != n {
		return invalid("Неверное число целей.")
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if s.player(id) == nil || id == exclude || (distinct && seen[id]) {
			return invalid("Недопустимая цель.")
		}
		seen[id] = true
	}
	return nil
}
func (s *State) advance() error {
	if s.Pending != nil {
		return invalid("Сначала разрешите публичное действие.")
	}
	switch s.Phase {
	case "preparation":
		a := []Assignment{}
		for _, p := range s.Players {
			a = append(a, Assignment{PlayerID: p.ID, Role: p.Role, ShownRole: p.ShownRole})
		}
		if err := s.configure(a, s.Bluffs, s.RedHerring); err != nil {
			return err
		}
		s.Day = 1
		s.Phase = "first_night"
		s.buildNight(true)
	case "first_night", "night":
		s.skipDeadSteps()
		if s.NightIndex < len(s.NightQueue) {
			return invalid("Ночные действия ещё не разрешены.")
		}
		s.Phase = "dawn"
		for i := range s.Players {
			p := &s.Players[i]
			if p.PublicAlive && !p.Alive {
				p.PublicAlive = false
				s.event("death", p.ID, "", "")
			}
			p.Protected = false
		}
		s.checkVictory()
	case "dawn":
		s.Phase = "day"
		s.ExecutedID = ""
		s.ExecutedDiedID = ""
	case "day":
		s.Phase = "nominations"
	case "nominations":
		s.Phase = "execution"
	case "execution":
		if s.BlockID != "" && !s.Tied {
			s.execute(s.player(s.BlockID))
		}
		if s.Winner == "" {
			s.Phase = "dusk"
		}
	case "dusk":
		if s.ExecutedID == "" && s.aliveCount() == 3 {
			for _, p := range s.Players {
				if p.Role == "mayor" && active(&p) {
					s.finish(p.Alignment)
					return nil
				}
			}
		}
		s.Day++
		s.Phase = "night"
		s.BlockID = ""
		s.BlockVotes = 0
		s.Tied = false
		s.Nominated = map[string]bool{}
		s.Nominators = map[string]bool{}
		s.Choices = map[string]Command{}
		s.RavenkeeperID = ""
		for i := range s.Players {
			s.Players[i].Poisoned = false
			s.Players[i].Protected = false
		}
		s.buildNight(false)
	default:
		return invalid("Фаза ещё не завершена.")
	}
	return nil
}
func (s *State) finish(winner string) {
	// A terminal night has no later dawn. Announce its deaths before victory,
	// otherwise the public game would remain permanently alive after ending.
	for i := range s.Players {
		p := &s.Players[i]
		if p.PublicAlive && !p.Alive {
			p.PublicAlive = false
			s.event("death", p.ID, "", "")
		}
	}
	s.Winner = winner
	s.Phase = "finished"
	s.event("victory", "", "", winner)
}
func (s *State) checkVictory() {
	if s.Winner != "" {
		return
	}
	demon := false
	for _, p := range s.Players {
		if p.Alive && p.Role == "imp" {
			demon = true
		}
	}
	if !demon {
		s.finish("good")
	} else if s.aliveCount() <= 2 {
		s.finish("evil")
	}
}

// Project builds an allow-list DTO. Actual death remains secret until dawn;
// hidden role, status, night order, choices and information never enter public.
func Project(s *State, userID string, storyteller bool) View {
	v := View{Phase: s.Phase, Day: s.Day, Players: []PublicPlayer{}, History: append([]PublicEvent{}, s.History...), Ballot: s.Ballot, BlockID: s.BlockID, BlockVotes: s.BlockVotes, Tied: s.Tied, Winner: s.Winner, Pending: s.Pending}
	for _, p := range s.Players {
		v.Players = append(v.Players, PublicPlayer{ID: p.ID, Name: p.Name, Seat: p.Seat, Alive: p.PublicAlive, GhostVote: p.GhostVote})
	}
	if p := s.player(userID); p != nil && p.Role != "" {
		v.Self = &Self{Role: p.ShownRole, Alignment: p.Alignment, Information: append([]Information{}, s.Information[userID]...)}
		if c, ok := s.Choices[userID]; ok {
			cc := c
			v.Self.Choice = &cc
		}
	}
	if storyteller {
		v.Grimoire = &Grimoire{Players: s.Players, NightQueue: s.NightQueue, NightIndex: s.NightIndex, Choices: s.Choices, Bluffs: s.Bluffs, RedHerring: s.RedHerring, Information: s.Information}
	}
	// Detach nested maps and slices: a view cannot mutate authoritative state.
	data, _ := json.Marshal(v)
	var detached View
	_ = json.Unmarshal(data, &detached)
	return detached
}
