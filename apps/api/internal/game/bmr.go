package game

import (
	"slices"
	"sort"
	"strings"
)

// BMRState contains only authoritative, private reminders. Public announcements
// are emitted separately, so a failed bluff never confirms a hidden character.
type BMRState struct {
	Effects               []BMREffect         `json:"effects,omitempty"`
	Used                  map[string]bool     `json:"used,omitempty"`
	Last                  map[string]string   `json:"last,omitempty"`
	Grandchildren         map[string]string   `json:"grandchildren,omitempty"`
	PoCharged             map[string]bool     `json:"poCharged,omitempty"`
	Shabaloth             map[string][]string `json:"shabaloth,omitempty"`
	Pukka                 map[string]string   `json:"pukka,omitempty"`
	Woke                  map[string]bool     `json:"woke,omitempty"`
	GoonChosen            map[string]bool     `json:"goonChosen,omitempty"`
	ZombuulDead           map[string]bool     `json:"zombuulDead,omitempty"`
	DayDeath              bool                `json:"dayDeath"`
	OutsiderDayDeath      bool                `json:"outsiderDayDeath"`
	PreviousDayDeath      bool                `json:"previousDayDeath"`
	PreviousOutsiderDeath bool                `json:"previousOutsiderDeath"`
	Moonchild             map[string]string   `json:"moonchild,omitempty"`
	MoonchildGood         map[string]bool     `json:"moonchildGood,omitempty"`
	MoonchildPending      map[string]bool     `json:"moonchildPending,omitempty"`
	Gossip                map[string]bool     `json:"gossip,omitempty"`
	PacifistSaved         map[string]bool     `json:"pacifistSaved,omitempty"`
	MastermindID          string              `json:"mastermindId,omitempty"`
	MastermindDay         int                 `json:"mastermindDay,omitempty"`
}
type BMREffect struct {
	Source     string `json:"source"`
	SourceRole string `json:"sourceRole"`
	Target     string `json:"target"`
	Kind       string `json:"kind"`
	UntilDusk  int    `json:"untilDusk"`
}

const (
	poisonerEffectKind = "poisoner"
	monkProtectionKind = "demon_safe"
)

func (s *State) bmr() *BMRState {
	if s.BMR == nil {
		s.BMR = &BMRState{}
	}
	b := s.BMR
	if b.Used == nil {
		b.Used = map[string]bool{}
	}
	if b.Last == nil {
		b.Last = map[string]string{}
	}
	if b.Grandchildren == nil {
		b.Grandchildren = map[string]string{}
	}
	if b.PoCharged == nil {
		b.PoCharged = map[string]bool{}
	}
	if b.Shabaloth == nil {
		b.Shabaloth = map[string][]string{}
	}
	if b.Pukka == nil {
		b.Pukka = map[string]string{}
	}
	if b.Woke == nil {
		b.Woke = map[string]bool{}
	}
	if b.GoonChosen == nil {
		b.GoonChosen = map[string]bool{}
	}
	if b.ZombuulDead == nil {
		b.ZombuulDead = map[string]bool{}
	}
	if b.Moonchild == nil {
		b.Moonchild = map[string]string{}
	}
	if b.MoonchildGood == nil {
		b.MoonchildGood = map[string]bool{}
	}
	if b.MoonchildPending == nil {
		b.MoonchildPending = map[string]bool{}
	}
	if b.Gossip == nil {
		b.Gossip = map[string]bool{}
	}
	if b.PacifistSaved == nil {
		b.PacifistSaved = map[string]bool{}
	}
	return b
}
func (s *State) bmrEffect(source *Player, target, kind string, until int) {
	b := s.bmr()
	b.Effects = append(b.Effects, BMREffect{Source: source.ID, SourceRole: source.Role, Target: target, Kind: kind, UntilDusk: until})
}
func (s *State) bmrSource(e BMREffect) bool {
	p := s.player(e.Source)
	return p != nil && p.Alive && p.Role == e.SourceRole && healthy(p)
}
func (s *State) bmrImpaired(p *Player) bool {
	return s.bmrImpairedSeen(p, nil)
}
func (s *State) bmrImpairedSeen(p *Player, seen map[string]bool) bool {
	if p == nil || s.BMR == nil {
		return false
	}
	if seen[p.ID] {
		return false
	}
	if seen == nil {
		seen = map[string]bool{}
	}
	seen[p.ID] = true
	defer delete(seen, p.ID)
	for _, e := range s.BMR.Effects {
		if e.Target == p.ID && (e.Kind == "drunk" || e.Kind == "poison") && s.bmrSource(e) {
			source := s.player(e.Source)
			if source.ID == p.ID || !s.bmrImpairedSeen(source, seen) {
				return true
			}
		}
	}
	for source, target := range s.BMR.Pukka {
		if target == p.ID {
			q := s.player(source)
			if q != nil && q.Alive && q.Role == "pukka" && healthy(q) && (q.ID == p.ID || !s.bmrImpairedSeen(q, seen)) {
				return true
			}
		}
	}
	return s.poisonerImpaired(p, seen)
}

func (s *State) poisonerImpaired(p *Player, path map[string]bool) bool {
	if s.BMR == nil {
		return false
	}
	for _, e := range s.BMR.Effects {
		if e.Kind != poisonerEffectKind || e.Target != p.ID || e.UntilDusk < s.Day {
			continue
		}
		source := s.player(e.Source)
		if source != nil && source.Alive && source.Role == e.SourceRole && s.ability(source) == "poisoner" && s.healthyWithBMRPath(source, path) {
			return true
		}
	}
	return false
}

func (s *State) clearBMRSourceEffects(sourceID string, kinds ...string) {
	if s.BMR != nil {
		s.BMR.Effects = slices.DeleteFunc(s.BMR.Effects, func(e BMREffect) bool {
			return e.Source == sourceID && slices.Contains(kinds, e.Kind)
		})
	}
}
func (s *State) bmrHas(p *Player, kind string) bool {
	if p == nil || s.BMR == nil {
		return false
	}
	for _, e := range s.BMR.Effects {
		if e.Target != p.ID || e.Kind != kind {
			continue
		}
		source := s.player(e.Source)
		if kind == monkProtectionKind {
			if source != nil && source.Alive && !source.Exiled && source.Role == e.SourceRole &&
				(s.ability(source) == "monk" && s.healthy(source) || s.expansionBoffinGift(source) == "monk") {
				return true
			}
		} else if s.bmrSource(e) && s.healthy(source) {
			return true
		}
	}
	return false
}

// Selection happens one target at a time: a Po can kill its first target and
// then become drunk upon choosing the Goon, cancelling only later attacks.
func (s *State) bmrChoose(p, target *Player) {
	if p == nil || target == nil || s.ability(target) != "goon" || !s.active(target) {
		return
	}
	b := s.bmr()
	if b.GoonChosen[target.ID] {
		return
	}
	b.GoonChosen[target.ID] = true
	s.bmrEffect(target, p.ID, "drunk", s.Day)
	if target.Alignment != p.Alignment && (p.Alignment != "evil" || s.allowEvilChange(target)) {
		target.Alignment = p.Alignment
		b.Woke[target.ID] = true
		s.info(target.ID, Information{Role: "alignment_change", Text: "Ваша сторона: " + fabledAlignmentRu(p.Alignment)})
	}
}
func (s *State) bmrRevive(p *Player) {
	if p == nil || p.Alive {
		return
	}
	p.Alive = true
	s.restoreGhostVote(p)
	p.VirginUsed = false
	p.SlayerUsed = false
	b := s.bmr()
	delete(b.Used, p.ID)
	delete(b.ZombuulDead, p.ID)
	delete(b.MoonchildPending, p.ID)
	delete(b.Moonchild, p.ID)
	if s.SNV != nil {
		x := s.snvState()
		delete(x.Abilities, p.ID)
		delete(x.Guesses, p.ID)
		delete(x.GuessDay, p.ID)
		delete(x.Reactions, p.ID)
		delete(x.DeathImpaired, p.ID)
		x.FirstDay[p.ID] = s.Day
		for key := range x.Used {
			if strings.HasPrefix(key, p.ID+"|") {
				delete(x.Used, key)
			}
		}
	}
	if s.Extra != nil {
		delete(s.Extra.Used, p.ID)
		if p.Role == "apprentice" {
			delete(s.Extra.Abilities, p.ID)
		}
	}
	// First-night abilities are restored immediately on resurrection. Queue
	// additions are explicit and persist together with the resurrection.
	delete(b.Grandchildren, p.ID)
	if s.isNight() {
		role := s.ability(p)
		if p.Role == "drunk" {
			role = p.ShownRole
		}
		firstOnly := map[string]bool{"washerwoman": true, "librarian": true, "investigator": true, "chef": true, "grandmother": true, "clockmaker": true, "godfather": true, "eviltwin": true, "apprentice": true}
		if firstOnly[role] {
			s.snvInsertStep(p.ID, role)
		} else {
			position := map[string]int{}
			for i, r := range nightOrder.Other {
				position[r] = i + 1
			}
			current := ""
			if s.NightIndex < len(s.NightQueue) {
				current = s.NightQueue[s.NightIndex].Role
			}
			if position[role] > position[current] {
				s.snvInsertStep(p.ID, role)
				start := s.NightIndex + 1
				if start < len(s.NightQueue) {
					sort.SliceStable(s.NightQueue[start:], func(i, j int) bool {
						return position[s.NightQueue[start+i].Role] < position[s.NightQueue[start+j].Role]
					})
				}
			}
		}
	}
	if !s.isNight() {
		p.PublicAlive = true
		s.event("resurrection", p.ID, "", "")
	}
}
func (s *State) bmrNight(p *Player, role string, c Command) (bool, error) {
	b := s.bmr()
	switch role {
	case "grandmother":
		if _, ok := b.Grandchildren[p.ID]; ok {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		r, a, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		if s.healthy(p) && a != "good" {
			return true, invalid("Внук должен определяться добрым игроком.")
		}
		if !s.healthy(p) && c.Role != "" {
			r = c.Role
		}
		if RoleType(r) == "" {
			return true, invalid("Неизвестная роль внука.")
		}
		b.Grandchildren[p.ID] = q.ID
		s.info(p.ID, Information{Role: role, Targets: []string{q.ID}, LearnedRole: r})
	case "sailor", "innkeeper":
		n := 1
		if role == "innkeeper" {
			n = 2
		}
		if err := s.targets(c.Targets, n, true, ""); err != nil {
			return true, err
		}
		for _, id := range c.Targets {
			q := s.player(id)
			if !q.Alive || !q.PublicAlive {
				return true, invalid("Выберите живых игроков.")
			}
			s.bmrChoose(p, q)
		}
		if !s.healthy(p) {
			return true, nil
		}
		drunk := c.TargetID
		if drunk == "" {
			return true, invalid("Рассказчик выбирает пьяного.")
		}
		allowed := drunk == p.ID && role == "sailor"
		for _, id := range c.Targets {
			if id == drunk {
				allowed = true
			}
		}
		if !allowed {
			return true, invalid("Неверная цель опьянения.")
		}
		if role == "innkeeper" {
			for _, id := range c.Targets {
				s.bmrEffect(p, id, "night_safe", s.Day)
			}
		}
		s.bmrEffect(p, drunk, "drunk", s.Day)
	case "courtier":
		if !c.Yes {
			return true, nil
		}
		if !s.extraOnceAvailable(p, role, b.Used[p.ID]) {
			return true, invalid("Способность уже использована.")
		}
		if RoleType(c.Role) == "" {
			return true, invalid("Выберите роль.")
		}
		b.Used[p.ID] = true
		s.extraAfterOnceUse(p, role)
		for i := range s.Players {
			q := &s.Players[i]
			if q.Role == c.Role {
				s.bmrChoose(p, q)
			}
		}
		if !s.healthy(p) {
			return true, nil
		}
		for _, q := range s.Players {
			if q.Role == c.Role {
				s.bmrEffect(p, q.ID, "drunk", s.Day+2)
			}
		}
	case "exorcist", "devilsadvocate":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if b.Last[p.ID] == q.ID {
			return true, invalid("Нельзя повторить прошлый выбор.")
		}
		if role == "devilsadvocate" && (!q.Alive || !q.PublicAlive) {
			return true, invalid("Выберите живого игрока.")
		}
		b.Last[p.ID] = q.ID
		s.bmrChoose(p, q)
		if !s.healthy(p) {
			return true, nil
		}
		if role == "exorcist" && RoleType(q.Role) == "demon" {
			s.bmrEffect(p, q.ID, "exorcised", s.Day)
			s.info(q.ID, Information{Role: "exorcist", Targets: []string{p.ID}, Text: "Экзорцист не даёт вам проснуться этой ночью."})
		}
		if role == "devilsadvocate" {
			s.bmrEffect(p, q.ID, "execution_safe", s.Day)
		}
	case "gambler":
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		if RoleType(c.Role) == "" {
			return true, invalid("Назовите предполагаемую роль.")
		}
		q := s.player(c.Targets[0])
		s.bmrChoose(p, q)
		r, _, err := s.registered(q, c)
		if err != nil {
			return true, err
		}
		if s.healthy(p) && r != c.Role {
			return true, s.kill(p, "gambler", false, "")
		}
	case "professor", "assassin":
		if !c.Yes {
			return true, nil
		}
		if !s.extraOnceAvailable(p, role, b.Used[p.ID]) {
			return true, invalid("Способность уже использована.")
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		if role == "professor" && q.PublicAlive {
			return true, invalid("Выберите мёртвого игрока.")
		}
		b.Used[p.ID] = true
		s.extraAfterOnceUse(p, role)
		wasHealthy := s.healthy(p)
		s.bmrChoose(p, q)
		if role == "assassin" {
			if wasHealthy {
				return true, s.kill(q, "assassin", false, "")
			}
			return true, nil
		}
		if s.healthy(p) {
			r, _, err := s.registered(q, c)
			if err != nil {
				return true, err
			}
			if RoleType(r) == "townsfolk" {
				s.bmrRevive(q)
			}
		}
	case "chambermaid":
		if err := s.targets(c.Targets, 2, true, p.ID); err != nil {
			return true, err
		}
		n := 0
		for _, id := range c.Targets {
			q := s.player(id)
			if !q.Alive || !q.PublicAlive {
				return true, invalid("Выберите двух других живых игроков.")
			}
			s.bmrChoose(p, q)
			if b.Woke[id] {
				n++
			}
		}
		if !s.healthy(p) {
			n = c.Number
		}
		if n < 0 || n > 2 {
			return true, invalid("Число должно быть от 0 до 2.")
		}
		s.info(p.ID, Information{Role: role, Number: &n, Targets: append([]string{}, c.Targets...)})
	case "godfather":
		if s.Phase == "first_night" {
			roles := []string{}
			for _, q := range s.Players {
				if RoleType(q.Role) == "outsider" {
					roles = append(roles, q.Role)
				}
			}
			text := "Изгои: "
			for i, r := range roles {
				if i > 0 {
					text += ", "
				}
				text += r
			}
			if !s.healthy(p) && c.Text != "" {
				text = c.Text
			}
			s.info(p.ID, Information{Role: role, Text: text})
			return true, nil
		}
		if !b.PreviousOutsiderDeath {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		s.bmrChoose(p, q)
		if s.healthy(p) {
			return true, s.kill(q, "godfather", false, "")
		}
	case "gossip":
		if !b.Gossip[p.ID] || !c.Yes || !s.healthy(p) {
			return true, nil
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return true, err
		}
		return true, s.kill(s.player(c.Targets[0]), "gossip", false, "")
	case "moonchild":
		id := b.Moonchild[p.ID]
		if id != "" && b.MoonchildGood[p.ID] && s.healthy(p) {
			delete(b.Moonchild, p.ID)
			return true, s.kill(s.player(id), "moonchild", false, "")
		}
		delete(b.Moonchild, p.ID)
	case "lunatic":
		if err := s.targets(c.Targets, -1, false, ""); err != nil {
			return true, err
		}
		if len(c.Targets) > 3 {
			return true, invalid("Слишком много целей.")
		}
		if s.Phase == "first_night" {
			if s.Program == nil {
				s.info(p.ID, Information{Role: "demoninfo", Targets: append([]string{}, c.Targets...), Bluffs: append([]string{}, c.Bluffs...), Text: c.Text})
			} else if len(c.Targets) == 0 {
				return true, nil
			}
		} else if p.ShownRole == "po" {
			b.PoCharged[p.ID] = len(c.Targets) == 0
		}
		for _, q := range s.Players {
			if RoleType(q.Role) == "demon" && q.Alive && s.healthy(p) {
				s.info(q.ID, Information{Role: "lunatic", Targets: append([]string{p.ID}, c.Targets...), Text: "Лунатик и его ночной выбор."})
			}
		}
	case "zombuul", "pukka", "shabaloth", "po":
		return true, s.bmrDemon(p, role, c)
	case "tinker":
		if s.Program != nil && c.Yes && s.active(p) && s.aliveCount() > 3 {
			return true, s.kill(p, "tinker", false, "")
		}
	default:
		return false, nil
	}
	return true, nil
}
func (s *State) bmrPukka(p, target *Player) error {
	b := s.bmr()
	if target != nil {
		s.bmrChoose(p, target)
	}
	if !s.healthy(p) {
		return nil
	}
	previous := b.Pukka[p.ID]
	// Keep both poisons active through the previous victim's death reactions.
	if previous != "" {
		s.bmrEffect(p, previous, "poison", s.Day)
	}
	if target != nil {
		b.Pukka[p.ID] = target.ID
	} else {
		delete(b.Pukka, p.ID)
	}
	if err := s.kill(s.player(previous), "demon", false, ""); err != nil {
		return err
	}
	kept := b.Effects[:0]
	for _, e := range b.Effects {
		if !(e.Source == p.ID && e.Kind == "poison") {
			kept = append(kept, e)
		}
	}
	b.Effects = kept
	return nil
}

func (s *State) bmrDemon(p *Player, role string, c Command) error {
	b := s.bmr()
	blocked := s.bmrHas(p, "exorcised")
	if role == "pukka" {
		if blocked {
			return s.bmrPukka(p, nil)
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return err
		}
		return s.bmrPukka(p, s.player(c.Targets[0]))
	}
	if blocked {
		return nil
	}
	if role == "zombuul" && b.PreviousDayDeath {
		return nil
	}
	n := 1
	if role == "shabaloth" {
		n = 2
	}
	if role == "po" {
		if b.PoCharged[p.ID] {
			n = 3
		} else if len(c.Targets) == 0 {
			b.PoCharged[p.ID] = true
			return nil
		}
		b.PoCharged[p.ID] = false
	}
	if err := s.targets(c.Targets, n, true, ""); err != nil {
		return err
	}
	if role == "shabaloth" && c.TargetID != "" {
		q := s.shabalothRevivalTarget(p, c.TargetID)
		if q == nil {
			return invalid("Воскресить можно мёртвую цель прошлой ночи.")
		}
		if s.healthy(p) {
			s.bmrRevive(q)
		}
	}
	if role == "shabaloth" {
		delete(b.Shabaloth, p.ID)
	}
	for _, id := range c.Targets {
		q := s.player(id)
		s.bmrChoose(p, q)
		if !s.healthy(p) {
			continue
		}
		if role == "shabaloth" {
			b.Shabaloth[p.ID] = append(b.Shabaloth[p.ID], id)
		}
		if q.Alive && !s.demonAttackProtected(q) {
			if err := s.kill(q, "demon", false, ""); err != nil {
				return err
			}
		}
		if s.Winner != "" {
			break
		}
	}
	return nil
}
func (s *State) shabalothRevivalTarget(p *Player, id string) *Player {
	q := s.player(id)
	if q != nil && !q.Alive && !q.Exiled {
		for _, previous := range s.BMR.Shabaloth[p.ID] {
			if previous == id {
				return q
			}
		}
	}
	return nil
}

func (s *State) pacifistCanSave(p *Player) bool {
	if p.Alignment != "good" {
		return false
	}
	for i := range s.Players {
		q := &s.Players[i]
		if s.ability(q) == "pacifist" && s.active(q) {
			return true
		}
	}
	return false
}

func (s *State) bmrBeforeKill(p *Player, cause string) bool {
	if p == nil || !p.Alive || cause == "assassin" {
		return false
	}
	b := s.bmr()
	if s.isNight() && s.bmrHas(p, "night_safe") {
		return true
	}
	if cause == "execution" && s.bmrHas(p, "execution_safe") {
		return true
	}
	if cause == "execution" && b.PacifistSaved[p.ID] {
		delete(b.PacifistSaved, p.ID)
		if s.pacifistCanSave(p) {
			return true
		}
	}
	if s.ability(p) == "sailor" && s.active(p) {
		return true
	}
	for i := range s.Players {
		q := &s.Players[i]
		if s.ability(q) != "tealady" || !s.active(q) {
			continue
		}
		neighbors := s.bmrNeighbors(q)
		if len(neighbors) == 2 && neighbors[0].Alignment == "good" && neighbors[1].Alignment == "good" && (neighbors[0].ID == p.ID || neighbors[1].ID == p.ID) {
			return true
		}
	}
	if s.ability(p) == "fool" && s.healthy(p) && s.extraOnceAvailable(p, "fool", b.Used[p.ID]) {
		b.Used[p.ID] = true
		s.extraAfterOnceUse(p, "fool")
		return true
	}
	if p.Role == "zombuul" && s.healthy(p) && !b.ZombuulDead[p.ID] {
		b.ZombuulDead[p.ID] = true
		if !s.isNight() {
			p.PublicAlive = false
			b.DayDeath = true
			s.event("death", p.ID, "", "")
		}
		return true
	}
	return false
}
func (s *State) bmrNeighbors(p *Player) []*Player {
	result := []*Player{}
	at := 0
	for i := range s.Players {
		if s.Players[i].ID == p.ID {
			at = i
		}
	}
	for _, dir := range []int{-1, 1} {
		for n := 1; n < len(s.Players); n++ {
			q := &s.Players[(at+dir*n+len(s.Players))%len(s.Players)]
			if q.Alive && q.PublicAlive {
				result = append(result, q)
				break
			}
		}
	}
	return result
}
func (s *State) bmrAfterKill(p *Player, cause string, wasHealthy bool) {
	b := s.bmr()
	if !s.isNight() {
		b.DayDeath = true
		if RoleType(p.Role) == "outsider" {
			b.OutsiderDayDeath = true
		}
	}
	if s.ability(p) == "moonchild" {
		b.MoonchildPending[p.ID] = true
	}
	if cause == "execution" && RoleType(p.Role) == "demon" {
		demon := false
		for _, q := range s.Players {
			if q.Alive && RoleType(q.Role) == "demon" {
				demon = true
			}
		}
		if !demon {
			for _, q := range s.Players {
				if s.ability(&q) == "mastermind" && s.active(&q) {
					b.MastermindID = q.ID
					b.MastermindDay = s.Day + 1
					break
				}
			}
		}
	}
	if cause == "execution" && RoleType(p.Role) == "minion" {
		for i := range s.Players {
			q := &s.Players[i]
			if s.ability(q) == "minstrel" && s.active(q) {
				for _, other := range s.Players {
					if other.ID != q.ID && RoleType(other.Role) != "traveller" {
						s.bmrEffect(q, other.ID, "drunk", s.Day+1)
					}
				}
			}
		}
	}
	if cause == "demon" {
		for i := range s.Players {
			q := &s.Players[i]
			if s.ability(q) == "grandmother" && s.active(q) && b.Grandchildren[q.ID] == p.ID {
				_ = s.kill(q, "grandmother", false, "")
			}
		}
	}
}
func (s *State) bmrAfterExecute(p *Player) {
	if s.BMR != nil && s.BMR.MastermindID != "" && s.BMR.MastermindDay == s.Day && s.bmrVictory() {
		if p.Alignment == "good" {
			s.finish("evil", "В дополнительный день Кукловода казнён добрый игрок.")
		} else {
			s.finish("good", "В дополнительный день Кукловода казнён злой игрок.")
		}
	}
}
func (s *State) bmrVictory() bool {
	if s.BMR == nil || s.BMR.MastermindID == "" {
		return false
	}
	p := s.player(s.BMR.MastermindID)
	return p != nil && s.active(p) && s.Day <= s.BMR.MastermindDay
}
func (s *State) bmrDusk() error {
	if s.BMR == nil {
		return nil
	}
	b := s.bmr()
	if b.MastermindDay == s.Day && b.MastermindID != "" && s.bmrVictory() {
		s.finish("good", "Дополнительный день Кукловода закончился без казни.")
		return nil
	}
	s.bmrRolloverDay()
	return nil
}

func (s *State) bmrRolloverDay() {
	b := s.bmr()
	kept := []BMREffect{}
	for _, e := range b.Effects {
		if e.UntilDusk == -1 || e.UntilDusk > s.Day {
			kept = append(kept, e)
		}
	}
	b.Effects = kept
	b.PreviousDayDeath = b.DayDeath
	b.PreviousOutsiderDeath = b.OutsiderDayDeath
	for id := range b.Shabaloth {
		if !b.Woke[id] {
			delete(b.Shabaloth, id)
		}
	}
	b.DayDeath = false
	b.OutsiderDayDeath = false
	b.Woke = map[string]bool{}
	b.GoonChosen = map[string]bool{}
	b.PacifistSaved = map[string]bool{}
}
func (s *State) bmrDawn() {
	if s.BMR == nil {
		return
	}
	b := s.bmr()
	kept := b.Effects[:0]
	for _, e := range b.Effects {
		if e.Kind != "night_safe" && e.Kind != "exorcised" && e.Kind != monkProtectionKind {
			kept = append(kept, e)
		}
	}
	b.Effects = kept
	b.Gossip = map[string]bool{}
}
func (s *State) bmrCommand(actor *Player, st bool, c Command) (bool, error) {
	switch c.Kind {
	case "gossip":
		if actor == nil || !s.isDay() || c.Text == "" {
			return true, invalid("Сделайте публичное дневное утверждение.")
		}
		s.event("gossip", actor.ID, "", c.Text)
		if s.ability(actor) == "gossip" {
			s.bmr().Gossip[actor.ID] = true
		}
		return true, nil
	case "moonchild":
		if actor == nil || !s.isDay() {
			return true, invalid("Публичный выбор доступен днём.")
		}
		q := s.player(c.TargetID)
		if q == nil || !q.PublicAlive {
			return true, invalid("Выберите живого игрока.")
		}
		s.event("moonchild", actor.ID, q.ID, "")
		if s.ability(actor) == "moonchild" && !actor.PublicAlive && s.bmr().MoonchildPending[actor.ID] {
			b := s.bmr()
			b.Moonchild[actor.ID] = q.ID
			b.MoonchildGood[actor.ID] = q.Alignment == "good"
			delete(b.MoonchildPending, actor.ID)
		}
		return true, nil
	case "bmr_resolve":
		if !st {
			return true, ErrDenied
		}
		p := s.player(c.PlayerID)
		if p == nil {
			return true, invalid("Выберите игрока.")
		}
		if c.Role == "tinker" {
			if s.ability(p) == "tinker" && s.active(p) {
				return true, s.kill(p, "tinker", false, "")
			}
			return true, invalid("Нет действующей способности Лудильщика.")
		}
		if c.Role == "pacifist" {
			if !s.isDay() {
				return true, invalid("Решение Пацифиста доступно днём.")
			}
			s.bmr().PacifistSaved[p.ID] = c.Yes
			return true, nil
		}
		return true, invalid("Неизвестное решение Рассказчика.")
	}
	return false, nil
}
func (s *State) bmrValidStep(p *Player, role string) bool {
	if p == nil {
		return false
	}
	if role == "moonchild" {
		return s.ability(p) == "moonchild" && s.BMR != nil && s.BMR.Moonchild[p.ID] != ""
	}
	return role == "lunatic" && p.Role == "lunatic" && p.Alive
}
func (s *State) bmrBuildNight(first bool) {
	b := s.bmr()
	b.Woke = map[string]bool{}
	b.GoonChosen = map[string]bool{}
	if !first {
		for id := range b.Moonchild {
			p := s.player(id)
			if p != nil && s.ability(p) == "moonchild" {
				found := false
				for _, q := range s.NightQueue {
					if q.PlayerID == id && q.Role == "moonchild" {
						found = true
					}
				}
				if !found {
					s.NightQueue = append(s.NightQueue, NightStep{PlayerID: id, Role: "moonchild"})
				}
			}
		}
	}
	kept := s.NightQueue[:0]
	for _, step := range s.NightQueue {
		p := s.player(step.PlayerID)
		if p == nil {
			continue
		}
		if p.Role == "lunatic" && step.Role != "lunatic" {
			continue
		}
		if (step.Role == "courtier" || step.Role == "assassin" || step.Role == "professor") && b.Used[p.ID] && !s.extraDouble(p) {
			continue
		}
		if step.Role == "grandmother" && b.Grandchildren[p.ID] != "" {
			continue
		}
		if !first && step.Role == "godfather" && !b.PreviousOutsiderDeath {
			continue
		}
		if b.PreviousDayDeath && (step.Role == "zombuul" || (step.Role == "lunatic" && p.ShownRole == "zombuul" && s.Program != nil)) {
			continue
		}
		if step.Role == "tinker" && s.Program == nil {
			continue
		}
		if step.Role == "moonchild" && b.Moonchild[p.ID] == "" {
			continue
		}
		if step.Role == "chambermaid" {
			count := 0
			for _, q := range s.Players {
				if q.ID != p.ID && q.Alive && q.PublicAlive {
					count++
				}
			}
			if count < 2 {
				continue
			}
		}
		kept = append(kept, step)
	}
	s.NightQueue = kept
	order := nightOrder.First
	if !first {
		order = nightOrder.Other
	}
	priority := map[string]int{}
	for i, r := range order {
		priority[r] = i
	}
	sort.SliceStable(s.NightQueue, func(i, j int) bool { return priority[s.NightQueue[i].Role] < priority[s.NightQueue[j].Role] })
}

// Called once a night step is actually resolved; minion/demon setup information
// does not count as waking due to an ability for the Chambermaid.
func (s *State) bmrRecordWake(p *Player, role string) {
	if role == "minioninfo" || role == "demoninfo" || role == "moonchild" || role == "gossip" || role == "tinker" || role == "wraith" || role == "vizier" || role == "xaan" || s.bmrHas(p, "exorcised") {
		return
	}
	if role == "zombuul" && s.bmr().PreviousDayDeath {
		return
	}
	if role == "godfather" && s.Phase != "first_night" && !s.bmr().PreviousOutsiderDeath {
		return
	}
	if role == "lunatic" && s.Program != nil && s.Phase == "first_night" && p.ShownRole != "pukka" {
		return
	}
	s.bmr().Woke[p.ID] = true
}
