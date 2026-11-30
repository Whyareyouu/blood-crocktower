package game

import (
	"encoding/json"
	"sort"
	"strings"
)

// FabledState stores decisions which are not public announcements. In
// particular the Duchess liar and the pending Fibbin answer stay private.
type FabledState struct {
	DuchessDay             int                        `json:"duchessDay"`
	DuchessResolvedDay     int                        `json:"duchessResolvedDay"`
	FibbinTarget           string                     `json:"fibbinTarget,omitempty"`
	FibbinKind             string                     `json:"fibbinKind,omitempty"`
	FibbinAnswer           *Information               `json:"fibbinAnswer,omitempty"`
	RevolutionaryAlignment string                     `json:"revolutionaryAlignment,omitempty"`
	RegistrationUsed       bool                       `json:"registrationUsed"`
	RegistrationPlayerID   string                     `json:"registrationPlayerId,omitempty"`
	FiddlerVotes           map[string]map[string]bool `json:"fiddlerVotes,omitempty"`
}

func (s *State) fabledState() *FabledState {
	e := s.extras()
	if e.FabledState == nil {
		e.FabledState = &FabledState{}
	}
	if e.FabledState.FiddlerVotes == nil {
		e.FabledState.FiddlerVotes = map[string]map[string]bool{}
	}
	return e.FabledState
}

func (s *State) applyFabled(c Command) error {
	if !s.hasFabled(c.Role) {
		return invalid("Сказочник не объявлен в партии.")
	}
	e, x := s.extras(), s.fabledState()
	switch c.Role {
	case "angel", "hellslibrarian":
		if strings.TrimSpace(c.Text) == "" {
			return invalid("Укажите наблюдаемую причину решения.")
		}
		if c.Yes {
			p := s.player(c.TargetID)
			if p == nil {
				return invalid("Выберите игрока.")
			}
			if err := s.kill(p, "fabled", false, ""); err != nil {
				return err
			}
		}
		s.event("fabled_action", "", c.TargetID, c.Text)
	case "buddhist", "djinn":
		if strings.TrimSpace(c.Text) == "" {
			return invalid("Объявите правило участникам.")
		}
		s.event("fabled_rule", "", "", c.Text)
	case "sentinel":
		if s.Phase != "preparation" || c.Number < -1 || c.Number > 1 {
			return invalid("Страж допускает изменение числа Изгоев не более чем на одного при подготовке.")
		}
	case "revolutionary":
		if s.Phase != "preparation" || !c.Yes {
			return invalid("Пару Революционера назначают при подготовке с подтверждённым согласием обоих.")
		}
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		a, b := s.player(c.Targets[0]), s.player(c.Targets[1])
		distance := a.Seat - b.Seat
		if distance < 0 {
			distance = -distance
		}
		if a.Exiled || b.Exiled || (distance != 1 && distance != len(s.Players)-1) || a.Alignment == "" || a.Alignment != b.Alignment {
			return invalid("Революционер связывает соседей одной стороны.")
		}
		e.Revolutionary = append([]string{}, c.Targets...)
		x.RevolutionaryAlignment = a.Alignment
		s.event("revolutionary", a.ID, b.ID, "Соседи согласились играть на одной стороне.")
	case "spiritofivory":
		// The shared alignment-change helper enforces the single extra-evil limit.
	case "toymaker":
		return invalid("Пропуск атаки Игрушечника фиксируется при разрешении ночного действия Демона.")
	case "fibbin":
		p := s.player(c.TargetID)
		if e.Used["fibbin"] || x.FibbinTarget != "" || p == nil || p.Alignment != "good" || p.Exiled {
			return invalid("Выдумщик один раз искажает следующие сведения доброго игрока.")
		}
		kind := c.Registration["kind"]
		answer := &Information{}
		switch kind {
		case "number":
			if c.Number < 0 || c.Number > len(s.Players) {
				return invalid("Ложное число вне диапазона.")
			}
			answer.Number = &c.Number
		case "boolean":
			answer.Yes = &c.Yes
		case "role":
			if RoleType(c.Text) == "" {
				return invalid("Укажите существующую ложную роль в text.")
			}
			answer.LearnedRole = c.Text
		case "text":
			if strings.TrimSpace(c.Text) == "" {
				return invalid("Укажите ложный текст сведений.")
			}
			answer.Text = c.Text
		case "pair":
			if err := s.targets(c.Targets, 2, true, ""); err != nil {
				return err
			}
			answer.Targets = append([]string{}, c.Targets...)
		default:
			return invalid("Укажите вид ложных сведений: number, boolean, role, text или pair.")
		}
		x.FibbinTarget = p.ID
		x.FibbinKind = kind
		x.FibbinAnswer = answer
	case "doomsayer":
		p, q := s.player(c.PlayerID), s.player(c.TargetID)
		if !s.isDay() || s.aliveCount() < 4 || p == nil || q == nil || !p.Alive || !q.Alive || p.Exiled || q.Exiled || p.Alignment != q.Alignment || e.Used["doomsayer|"+p.ID] {
			return invalid("Прорицатель: живой раз за игру вызывает смерть живого своей стороны при четырёх обычных живых.")
		}
		e.Used["doomsayer|"+p.ID] = true
		s.event("doomsayer", p.ID, q.ID, "")
		if err := s.kill(q, "doomsayer", false, ""); err != nil {
			return err
		}
	case "duchess":
		if s.isDay() {
			if err := s.targets(c.Targets, -1, true, ""); err != nil {
				return err
			}
			for _, id := range c.Targets {
				if s.player(id).Exiled {
					return invalid("Изгнанный не посещает Герцогиню.")
				}
			}
			e.Duchess = append([]string{}, c.Targets...)
			x.DuchessDay = s.Day
			return nil
		}
		if !s.isNight() || s.Phase == "first_night" || x.DuchessDay != s.Day-1 || len(e.Duchess) != 3 || x.DuchessResolvedDay == x.DuchessDay {
			return invalid("Герцогиня выдаёт сведения ночью после дня с ровно тремя посетителями.")
		}
		liar := false
		for _, id := range e.Duchess {
			if id == c.PlayerID {
				liar = true
			}
		}
		if !liar {
			return invalid("Выберите одного из записанных посетителей для ложного числа.")
		}
		n := 0
		for _, id := range e.Duchess {
			_, a, err := s.registered(s.player(id), c)
			if err != nil {
				return err
			}
			if a == "evil" {
				n++
			}
		}
		if c.Number < 0 || c.Number > 3 || c.Number == n {
			return invalid("Ложное число Герцогини должно отличаться от истинного и лежать в диапазоне 0–3.")
		}
		for _, id := range e.Duchess {
			value := n
			if id == c.PlayerID {
				value = c.Number
			}
			s.info(id, Information{Role: "duchess", Number: &value})
		}
		e.DuchessLiar = c.PlayerID
		x.DuchessResolvedDay = x.DuchessDay
	case "fiddler":
		if e.Used["fiddler"] {
			return invalid("Скрипач действует один раз.")
		}
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return err
		}
		a, b := s.player(c.Targets[0]), s.player(c.Targets[1])
		if a.Exiled || b.Exiled || RoleType(a.Role) != "demon" || a.Alignment == b.Alignment {
			return invalid("Нужны Демон и выбранный им игрок противоположной стороны.")
		}
		// Canonical seating order prevents the first slot from identifying Demon.
		contest := []*Player{a, b}
		sort.Slice(contest, func(i, j int) bool { return contest[i].Seat < contest[j].Seat })
		e.Used["fiddler"] = true
		e.Fiddler = []string{contest[0].ID, contest[1].ID}
		x.FiddlerVotes = map[string]map[string]bool{}
		s.Pending = nil
		s.Ballot = nil
		s.Phase = "fiddler"
		s.event("fiddler", e.Fiddler[0], e.Fiddler[1], "Выберите победителя состязания; способности приостановлены.")
	default:
		return invalid("Неизвестная способность Сказочника.")
	}
	return nil
}

func (s *State) fabledContestCommand(actor *Player, st bool, c Command) (bool, error) {
	active := s.Extra != nil && len(s.Extra.Fiddler) == 2 && s.Winner == ""
	if !active {
		if c.Kind == "fiddler_vote" || c.Kind == "fiddler_resolve" {
			return true, invalid("Состязание Скрипача не объявлено.")
		}
		if c.Kind == "duchess_visit" {
			return true, s.duchessVisit(actor, c.Yes)
		}
		return false, nil
	}
	e, x := s.extras(), s.fabledState()
	switch c.Kind {
	case "claim":
		return false, nil
	case "fiddler_vote":
		if actor == nil || actor.Exiled || (c.TargetID != e.Fiddler[0] && c.TargetID != e.Fiddler[1]) {
			return true, invalid("Выберите одного из участников состязания.")
		}
		if x.FiddlerVotes[actor.ID] == nil {
			x.FiddlerVotes[actor.ID] = map[string]bool{}
		}
		x.FiddlerVotes[actor.ID][c.TargetID] = c.Yes
		s.History = append(s.History, PublicEvent{Day: s.Day, Kind: "fiddler_vote", PlayerID: actor.ID, TargetID: c.TargetID, Yes: c.Yes})
		return true, nil
	case "fiddler_resolve":
		if !st {
			return true, ErrDenied
		}
		counts := map[string]int{e.Fiddler[0]: 0, e.Fiddler[1]: 0}
		for id, votes := range x.FiddlerVotes {
			p := s.player(id)
			if p == nil || p.Exiled {
				continue
			}
			for target, yes := range votes {
				if yes {
					counts[target]++
				}
			}
		}
		winner := "evil"
		a, b := e.Fiddler[0], e.Fiddler[1]
		if counts[a] > counts[b] {
			winner = s.player(a).Alignment
		} else if counts[b] > counts[a] {
			winner = s.player(b).Alignment
		}
		s.finish(winner, "Партию решило голосование Скрипача.")
		return true, nil
	default:
		return true, invalid("Во время состязания Скрипача доступны только его голосование и заявления.")
	}
}

func (s *State) duchessVisit(p *Player, yes bool) error {
	if p == nil || p.Exiled || !s.isDay() || !s.hasFabled("duchess") {
		return invalid("Посещение Герцогини доступно участникам днём.")
	}
	e, x := s.extras(), s.fabledState()
	if x.DuchessDay != s.Day {
		e.Duchess = []string{}
		x.DuchessDay = s.Day
	}
	visitors := []string{}
	for _, id := range e.Duchess {
		if id != p.ID {
			visitors = append(visitors, id)
		}
	}
	if yes {
		visitors = append(visitors, p.ID)
	}
	e.Duchess = visitors
	return nil
}

func (s *State) fabledBeforeAdvance() error {
	if s.Extra == nil || s.Extra.FabledState == nil {
		return nil
	}
	e, x := s.Extra, s.Extra.FabledState
	if s.isNight() && s.Phase != "first_night" && s.hasFabled("duchess") && len(e.Duchess) == 3 && x.DuchessDay == s.Day-1 && x.DuchessResolvedDay != x.DuchessDay {
		return invalid("Сначала выдайте ночные сведения трём посетителям Герцогини.")
	}
	return nil
}

// Fibbin alters a single actual ability result. It never adds a second message
// beside the original truth and cannot disable a non-information ability.
func (s *State) fabledInformation(id string, info Information) Information {
	if s.Extra == nil || s.Extra.FabledState == nil || !s.hasFabled("fibbin") {
		return info
	}
	x := s.Extra.FabledState
	p := s.player(id)
	if x.FibbinTarget != id || x.FibbinAnswer == nil || p == nil || p.Alignment != "good" {
		return info
	}
	if info.Role == "role_change" || info.Role == "alignment_change" || info.Role == "minioninfo" || info.Role == "demoninfo" || info.Role == "cerenovus" || info.Role == "barista" {
		return info
	}
	replacement := info
	answer := x.FibbinAnswer
	switch x.FibbinKind {
	case "number":
		if info.Number == nil {
			return info
		}
		replacement.Number = answer.Number
	case "boolean":
		if info.Yes == nil {
			return info
		}
		replacement.Yes = answer.Yes
	case "role":
		if info.LearnedRole == "" {
			return info
		}
		replacement.LearnedRole = answer.LearnedRole
	case "text":
		if info.Text == "" {
			return info
		}
		replacement.Text = answer.Text
	case "pair":
		if len(info.Targets) != 2 {
			return info
		}
		replacement.Targets = append([]string{}, answer.Targets...)
	default:
		return info
	}
	before, _ := json.Marshal(info)
	after, _ := json.Marshal(replacement)
	if string(before) == string(after) {
		return info
	}
	s.Extra.Used["fibbin"] = true
	x.FibbinTarget = ""
	x.FibbinKind = ""
	x.FibbinAnswer = nil
	s.snvAbnormal(id)
	return replacement
}

func (s *State) fabledRegistration(p *Player, c Command) (string, string, bool, error) {
	if p == nil || s.Extra == nil || !s.hasFabled("revolutionary") || len(s.Extra.Revolutionary) != 2 {
		return "", "", false, nil
	}
	value, exists := c.Registration[p.ID]
	if !exists || value == "" || value == p.Role || value == p.Alignment {
		return "", "", false, nil
	}
	paired := false
	for _, id := range s.Extra.Revolutionary {
		if id == p.ID {
			paired = true
		}
	}
	if !paired {
		return "", "", false, nil
	}
	if s.Extra.Used["revolutionary"] {
		return "", "", true, invalid("Ложная регистрация Революционера уже использована.")
	}
	if x := s.fabledState(); x.RegistrationUsed && x.RegistrationPlayerID != p.ID {
		return "", "", true, invalid("Революционер меняет регистрацию только одного из соседей за игру.")
	}
	r, a := p.Role, p.Alignment
	if value == "good" || value == "evil" {
		a = value
	} else {
		t := RoleType(value)
		if t == "" || t == "traveller" || t == "fabled" {
			return "", "", true, invalid("Неизвестная ложная регистрация Революционера.")
		}
		r = value
		a = alignment(value)
	}
	s.fabledState().RegistrationUsed = true
	s.fabledState().RegistrationPlayerID = p.ID
	return r, a, true, nil
}

func (s *State) fabledAfterCommand() {
	if s.Extra == nil || s.Extra.FabledState == nil {
		return
	}
	e, x := s.Extra, s.Extra.FabledState
	if x.RegistrationUsed {
		e.Used["revolutionary"] = true
		x.RegistrationUsed = false
		x.RegistrationPlayerID = ""
	}
	if !s.hasFabled("revolutionary") || len(e.Revolutionary) != 2 {
		return
	}
	a, b := s.player(e.Revolutionary[0]), s.player(e.Revolutionary[1])
	if a == nil || b == nil {
		return
	}
	if a.Alignment != b.Alignment {
		// The Storyteller's default permitted choice is that the alignment-changing
		// ability has no alignment effect on either linked player.
		for _, p := range []*Player{a, b} {
			if p.Alignment != x.RevolutionaryAlignment {
				p.Alignment = x.RevolutionaryAlignment
				s.info(p.ID, Information{Role: "alignment_change", Text: "Революционер сохранил вашу сторону: " + fabledAlignmentRu(p.Alignment)})
			}
		}
	} else {
		x.RevolutionaryAlignment = a.Alignment
	}
}

func fabledAlignmentRu(alignment string) string {
	if alignment == "evil" {
		return "злая"
	}
	return "добрая"
}
