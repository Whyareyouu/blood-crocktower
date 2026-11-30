package game

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

func alignment(role string) string {
	if t := RoleType(role); t == "minion" || t == "demon" {
		return "evil"
	}
	return "good"
}

// New starts the preparation stage; nil assignments intentionally leave roles
// unassigned so a human can configure the Grimoire after the seats are saved.
func New(players []Player, assignments []Assignment, bluffs []string, redHerring string) (*State, error) {
	if len(players) < 5 || len(players) > 20 {
		return nil, invalid("Нужно от 5 до 20 игроков, включая Странников.")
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
		if p.Alive && !p.Exiled && RoleType(p.Role) != "traveller" {
			n++
		}
	}
	return n
}
func healthy(p *Player) bool   { return p != nil && !p.Poisoned && !p.Drunk && p.Role != "drunk" }
func active(p *Player) bool    { return healthy(p) && p.Alive }
func (s *State) isNight() bool { return s.Phase == "first_night" || s.Phase == "night" }
func (s *State) isDay() bool {
	switch s.Phase {
	case "day", "nominations", "vote_preparation", "voting", "execution":
		return true
	}
	return false
}
func (s *State) event(kind, player, target, text string) {
	s.History = append(s.History, PublicEvent{Day: s.Day, Kind: kind, PlayerID: player, TargetID: target, Text: text})
}
func (s *State) info(id string, info Information) {
	info.Day = s.Day
	info = s.fabledInformation(id, info)
	s.Information[id] = append(s.Information[id], info)
}

func (s *State) configure(assignments []Assignment, bluffs []string, redHerring string) error {
	if len(assignments) != len(s.Players) {
		return invalid("Назначьте роль каждому игроку.")
	}
	seen, roles, shown := map[string]bool{}, map[string]bool{}, map[string]bool{}
	lunaticShown := map[string]bool{}
	counts := map[string]int{}
	villageIdiots := 0
	for _, a := range assignments {
		p := s.player(a.PlayerID)
		if p == nil || seen[a.PlayerID] || RoleType(a.Role) == "" || RoleType(a.Role) == "fabled" || (roles[a.Role] && a.Role != "villageidiot") || (RoleType(a.Role) != "traveller" && !s.roleOnScript(a.Role)) || !s.roleAllowedInMode(a.Role) {
			return invalid("Состав содержит неизвестную или повторяющуюся роль.")
		}
		if a.Role == "villageidiot" {
			villageIdiots++
			if villageIdiots > 3 {
				return invalid("В партии может быть не больше трёх Дурачков.")
			}
		}
		seen[a.PlayerID] = true
		roles[a.Role] = true
		counts[RoleType(a.Role)]++
		display := a.ShownRole
		if display == "" {
			display = a.Role
		}
		if a.Role == "drunk" || a.Role == "lunatic" || a.Role == "marionette" || a.Role == "hermit" {
			if !s.roleOnScript(display) {
				return invalid("Показанная роль должна входить в сценарий.")
			}
			if ((a.Role == "drunk" || a.Role == "hermit") && RoleType(display) != "townsfolk") || (a.Role == "lunatic" && RoleType(display) != "demon") {
				return invalid("Пьянице показывается роль Горожанина.")
			}
			if a.Role == "marionette" && RoleType(display) != "townsfolk" && RoleType(display) != "outsider" {
				return invalid("Марионетке показывается добрая роль.")
			}
		} else if display != a.Role {
			return invalid("Показанная роль отличается только у Пьяницы.")
		}
		if shown[display] && a.Role != "lunatic" && a.Role != "villageidiot" && !(RoleType(a.Role) == "demon" && lunaticShown[display]) {
			return invalid("Показанные роли не должны повторяться.")
		}
		if a.Role == "lunatic" {
			lunaticShown[display] = true
		}
		shown[display] = true
		p.Role = a.Role
		p.ShownRole = display
		p.Alignment = alignment(a.Role)
		if a.Alignment != "" {
			if a.Alignment != "good" && a.Alignment != "evil" {
				return invalid("Неизвестная сторона.")
			}
			if RoleType(a.Role) == "traveller" {
				p.Alignment = a.Alignment
			} else if a.Alignment != p.Alignment {
				return invalid("Начальная сторона обычной роли определяется правилами.")
			}
		}
	}
	// Official player-count table; the Baron replaces two Townsfolk with Outsiders.
	n := len(s.Players) - counts["traveller"]
	if n < 5 || n > 15 {
		return invalid("Нужно 5–15 обычных игроков и не более 20 участников со Странниками.")
	}
	minions := startingMinions(n)
	outsiders := (n - 7) % 3
	if n < 7 {
		outsiders = n - 5
	}
	townsfolk := n - minions - outsiders - 1
	if roles["baron"] {
		outsiders += 2
		townsfolk -= 2
	}
	if roles["fanggu"] {
		outsiders++
		townsfolk--
	}
	if roles["vigormortis"] && outsiders > 0 {
		outsiders--
		townsfolk++
	}
	if roles["balloonist"] {
		outsiders++
		townsfolk--
	}
	if roles["huntsman"] {
		if !roles["damsel"] {
			return invalid("Егерю нужна Дамочка в начальном составе.")
		}
		if counts["outsider"] == outsiders+1 {
			outsiders++
			townsfolk--
		}
	}
	if roles["choirboy"] && !roles["king"] {
		return invalid("Хористу нужен Король в начальном составе.")
	}
	adjust := counts["outsider"] - outsiders
	if roles["godfather"] {
		if adjust != -1 && adjust != 1 {
			return invalid("Крёстный отец изменяет число Изгоев на один.")
		}
		outsiders += adjust
		townsfolk -= adjust
	}
	if s.hasFabled("sentinel") && !roles["godfather"] && adjust >= -1 && adjust <= 1 {
		outsiders += adjust
		townsfolk -= adjust
	}
	if roles["xaan"] {
		outsiders = counts["outsider"]
		townsfolk = n - minions - outsiders - 1
	}
	demons := 1
	if roles["atheist"] {
		demons, minions, townsfolk = 0, 0, n-outsiders
	} else if roles["kazali"] {
		townsfolk, outsiders, minions = n-1-counts["outsider"], counts["outsider"], 0
	} else if roles["summoner"] {
		demons = 0
		townsfolk++
	}
	if counts["demon"] != demons || counts["minion"] != minions || counts["outsider"] != outsiders || counts["townsfolk"] != townsfolk {
		return invalid("Состав не соответствует числу игроков и Барону.")
	}
	if roles["atheist"] {
		for _, p := range s.Players {
			if p.Alignment != "good" {
				return invalid("Партия Атеиста начинается без злых игроков.")
			}
		}
	}
	if roles["marionette"] {
		for i, p := range s.Players {
			if p.Role == "marionette" && (roles[p.ShownRole] || !s.expansionNeighborsDemon(i)) {
				return invalid("Марионетке нужна отсутствующая добрая роль и соседство с Демоном.")
			}
		}
	}
	if roles["drunk"] || roles["hermit"] {
		for _, p := range s.Players {
			if (p.Role == "drunk" || p.Role == "hermit") && roles[p.ShownRole] {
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
		if !s.roleOnScript(role) {
			return invalid("Роль для блефа должна входить в сценарий.")
		}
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
	if err := s.expansionConfigureBaby(roles); err != nil {
		return err
	}
	s.expansionTownSetup()
	s.expansionMinionSetup()
	s.captureInitialEvil()
	return nil
}

// Apply is atomic even without a database: rejected commands leave state intact.
// Authentication and per-game serialization belong to the storage boundary.
func Apply(s *State, actorID string, storyteller bool, c Command) error {
	return ApplyAt(s, actorID, storyteller, c, time.Now())
}

func ApplyAt(s *State, actorID string, storyteller bool, c Command, now time.Time) error {
	if s == nil {
		return invalid("Партия не создана.")
	}
	if s.Program != nil {
		return ErrDenied
	}
	if s.RecoveryPaused {
		if err := resumeRecovery(s, actorID, storyteller, c); err != nil {
			return err
		}
		s.restoreCandidateDiscussion()
		s.syncStoryteller(now, s.Phase, s.Day)
		s.syncCandidateWindow(now)
		return nil
	}
	data, err := json.Marshal(s)
	if err != nil {
		return err
	}
	var next State
	if err = json.Unmarshal(data, &next); err != nil {
		return err
	}
	if next.Information == nil {
		next.Information = map[string][]Information{}
	}
	next.restoreCandidateDiscussion()
	if handled, err := next.storytellerCommand(actorID, storyteller, c, now); handled {
		if err == nil {
			if c.Kind == "storyteller_ruling" {
				next.fabledAfterCommand()
				if next.isNight() {
					next.skipDeadSteps()
				}
			}
			next.syncStoryteller(now, s.Phase, s.Day)
			next.syncCandidateWindow(now)
			*s = next
		}
		return err
	}
	if next.StorytellerPaused() {
		return invalid("Партия на технической паузе.")
	}
	if next.Contest != nil {
		if err = next.expansionContestCommand(actorID, storyteller, c, now); err == nil {
			next.syncStoryteller(now, s.Phase, s.Day)
			*s = next
		}
		return err
	}
	if next.Choices == nil {
		next.Choices = map[string]Command{}
	}
	if next.Nominated == nil {
		next.Nominated = map[string]bool{}
	}
	if next.Nominators == nil {
		next.Nominators = map[string]bool{}
	}
	if err := next.checkCandidateWindow(c, now); err != nil {
		return err
	}
	if err = next.apply(actorID, storyteller, c); err != nil {
		return err
	}
	if storyteller {
		next.recordStorytellerCommand(c, s.Phase)
	}
	next.fabledAfterCommand()
	next.syncStoryteller(now, s.Phase, s.Day)
	next.syncCandidateWindow(now)
	*s = next
	return nil
}
func (s *State) apply(actorID string, storyteller bool, c Command) error {
	actor := s.player(actorID)
	if !storyteller && (actor == nil || actor.Exiled) {
		return ErrDenied
	}
	dealReady := s.Deal != nil && s.rolesAssigned()
	if c.Kind == "take_card" && s.Deal != nil && !dealReady {
		return invalid("Дождитесь, пока Рассказчик сохранит состав партии.")
	}
	if dealReady && s.Deal.TurnID != "" && !(storyteller && c.Kind == "configure" && len(s.Deal.Taken) == 0) {
		return s.takeRoleCard(actorID, c)
	}
	if c.Kind == "claim" {
		text := strings.TrimSpace(c.Text)
		if text == "" || utf8.RuneCountInString(text) > 2000 {
			return invalid("Заявление должно содержать 1–2000 символов.")
		}
		s.event("claim", actorID, "", text)
		s.expansionPublicPhrase(actor, text)
		return nil
	}
	if s.Winner != "" {
		return invalid("Партия завершена.")
	}
	if (c.Kind == "expansion_ability" || c.Kind == "expansion_resolve") && s.Script != "experimental" {
		return ErrDenied
	}
	if !storyteller && !(c.Kind == "expansion_ability" && (c.Ability == "cult_join" || c.Ability == "storyteller_vote")) && !s.canUseDayAbilityCommand(actor, c.Kind) {
		return invalid("Способность недоступна после смерти.")
	}
	if handled, err := s.fabledContestCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.extraCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.bmrCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.snvCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionOutsiderCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionMinionCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionTownDayCommand(actor, c); handled {
		return err
	}
	if handled, err := s.expansionHumanCommand(storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionCultCommand(actor, c); handled {
		return err
	}
	if handled, err := s.expansionWizardCommand(actor, c); handled {
		return err
	}
	if handled, err := s.expansionAmnesiacCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionAtheistCommand(actor, storyteller, c); handled {
		return err
	}
	if handled, err := s.expansionPsychopathCommand(actor, c); handled {
		return err
	}
	switch c.Kind {
	case "configure":
		if !storyteller {
			return ErrDenied
		}
		if s.Phase != "preparation" || dealReady && len(s.Deal.Taken) > 0 {
			return invalid("Подготовка уже завершена.")
		}
		if err := s.configure(c.Assignments, c.Bluffs, c.RedHerring); err != nil {
			return err
		}
		if s.Deal != nil && !dealReady {
			// Старые лобби могли записать выборы до назначения ролей.
			// Такие карты ещё никому не показывались.
			s.EnableRoleDeal()
		}
		return nil
	case "advance":
		if !storyteller {
			return ErrDenied
		}
		return s.advance()
	case "night_choice":
		return s.useManualNightAbility(actorID, c)
	case "night_resolve":
		if !storyteller {
			return ErrDenied
		}
		return s.resolveNight(c)
	case "nominate":
		if err := s.extraNomination(actor, storyteller, c); err != nil {
			return err
		}
		if actor == nil || !s.nominationOpen() || s.Pending != nil || !s.expansionCanNominate(actor) || s.Nominated[c.TargetID] || s.player(c.TargetID) == nil {
			return invalid("Номинация сейчас недоступна.")
		}
		if !s.expansionOutsiderNominationAllowed(actor) {
			return invalid("Лимит номинаций исчерпан.")
		}
		if err := s.snvBeforeNominate(actor); err != nil {
			return err
		}
		s.snvRecordNomination(actor)
		s.Nominators[actorID] = true
		if s.expansionBansheeAnnounced(actor) {
			s.extras().Daily["banshee-nomination|"+actor.ID]++
		}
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
		if s.CandidateVoting && s.Ballot != nil && s.Ballot.Kind != "exile" {
			return s.castCandidateVote(actor, c)
		}
		if actor == nil || s.Phase != "voting" || s.Ballot == nil {
			return invalid("Голосование сейчас недоступно.")
		}
		b := s.Ballot
		if c.Yes && b.Kind != "exile" && s.voudonActive() && actor.PublicAlive && actor.Role != "voudon" {
			return invalid("При Вудуисте живые держат руки опущенными.")
		}
		if c.Yes && b.Kind != "exile" && actor.Role == "beggar" && !s.voudonActive() && s.extras().Tokens[actor.ID] < 1 {
			return invalid("Нищему нужен жетон голоса.")
		}
		if _, ok := b.Counted[actorID]; ok {
			return invalid("Голос уже подсчитан.")
		}
		if c.Yes && s.Ballot.Kind != "exile" && !s.voudonActive() && !actor.PublicAlive && !actor.GhostVote && !s.expansionBansheeAnnounced(actor) {
			return invalid("Посмертный голос уже использован.")
		}
		b.Hands[actorID] = c.Yes
		return nil
	case "count_vote":
		if !storyteller {
			return ErrDenied
		}
		if s.CandidateVoting && s.Ballot != nil && s.Ballot.Kind != "exile" {
			return invalid("Голоса подсчитываются по истечении времени.")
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
	if err := s.extraBeforeAdvance(); err != nil {
		return err
	}
	if err := s.fabledBeforeAdvance(); err != nil {
		return err
	}
	if s.extraPending() || s.snvPending() {
		return invalid("Сначала разрешите немедленные последствия способностей.")
	}
	if s.Pending != nil {
		return invalid("Сначала разрешите публичное действие.")
	}
	switch s.Phase {
	case "preparation":
		a := []Assignment{}
		for _, p := range s.Players {
			entry := Assignment{PlayerID: p.ID, Role: p.Role, ShownRole: p.ShownRole, Alignment: p.Alignment}
			if s.expansionBabyConfigured() && s.Expansion.Targets["lilmonsta-setup-seat"] == p.ID {
				entry.Role, entry.ShownRole = "lilmonsta", "lilmonsta"
			}
			a = append(a, entry)
		}
		if err := s.configure(a, s.Bluffs, s.RedHerring); err != nil {
			return err
		}
		if s.expansionHasAtheist() {
			s.expansionState().Used["atheist-setup"] = true
		} else {
			s.expansionBountySetup()
		}
		s.expansionLycanthropeSetup()
		s.captureInitialEvil()
		s.Day = 1
		s.Phase = "first_night"
		s.buildNight(true)
	case "first_night", "night":
		s.skipDeadSteps()
		if s.NightIndex < len(s.NightQueue) {
			return invalid("Ночные действия ещё не разрешены.")
		}
		if err := s.expansionTownAfterNightStep(); err != nil {
			return err
		}
		if err := s.expansionBabyAttack(); err != nil {
			return err
		}
		if s.expansionFailedSummoning() {
			s.expansionState().Used["summoner-closed"] = true
			s.checkVictory()
		}
		if s.Winner != "" {
			return nil
		}
		s.beginDawn()
	case "dawn":
		s.beginDay()
	case "day":
		if s.CandidateVoting {
			s.Phase = "execution"
			if len(s.Nominees) > 0 {
				s.Phase = "vote_preparation"
			}
		} else {
			s.Phase = "nominations"
		}
	case "nominations":
		s.Phase = "execution"
	case "voting":
		return invalid("Сначала завершите подсчёт голосов.")
	case "execution":
		if s.Program != nil && s.Program.Timing != nil {
			s.discardDayAbilityChoices()
		}
		if s.BlockID != "" && !s.Tied {
			s.execute(s.player(s.BlockID))
		}
		if s.Winner == "" {
			s.Phase = "dusk"
		}
	case "dusk":
		if err := s.bmrDusk(); err != nil {
			return err
		}
		if s.Winner != "" {
			return nil
		}
		if err := s.snvDusk(); err != nil {
			return err
		}
		if s.Winner != "" {
			return nil
		}
		if s.ExecutedID == "" && s.aliveCount() == 3 {
			for _, p := range s.Players {
				if s.ability(&p) == "mayor" && s.active(&p) {
					s.finish(p.Alignment, "Способность Мэра сработала: день с тремя живыми закончился без казни.")
					return nil
				}
			}
		}
		s.beginNight()
	default:
		return invalid("Фаза ещё не завершена.")
	}
	return nil
}

func (s *State) beginDawn() {
	s.bmrDawn()
	s.expireStorytellerEffects("dawn")
	s.Phase = "dawn"
	for i := range s.Players {
		s.Players[i].Protected = false
	}
	s.checkVictory()
}

func (s *State) beginDay() {
	s.Phase = "day"
	s.ExecutedID, s.ExecutedDiedID = "", ""
	s.publishLifeChanges()
	s.expansionMinionDawn()
}

func (s *State) restoreGhostVote(p *Player) {
	if p.GhostVote {
		return
	}
	if s.isNight() {
		if s.NightGhostVotes == nil {
			s.NightGhostVotes = map[string]bool{}
		}
		s.NightGhostVotes[p.ID] = true
		return
	}
	p.GhostVote = true
}

func (s *State) publishLifeChanges() {
	var resurrected []string
	for i := range s.Players {
		p := &s.Players[i]
		if s.NightGhostVotes[p.ID] {
			p.GhostVote = true
		}
		alive := p.Alive && (s.BMR == nil || !s.BMR.ZombuulDead[p.ID])
		if p.PublicAlive == alive {
			continue
		}
		p.PublicAlive = alive
		if alive {
			resurrected = append(resurrected, p.ID)
		} else {
			s.event("death", p.ID, "", "")
			s.expansionBansheePublish(p)
		}
	}
	for _, id := range resurrected {
		s.event("resurrection", id, "", "")
	}
	s.NightGhostVotes = nil
}

func (s *State) beginNight() {
	s.expireStorytellerEffects("dusk")
	s.Day++
	s.extraDusk()
	s.Phase = "night"
	s.BlockID = ""
	s.BlockVotes = 0
	s.Tied = false
	s.Nominated = map[string]bool{}
	s.Nominators = map[string]bool{}
	s.Nominees = nil
	if s.Program != nil && s.Program.Timing != nil {
		s.Program.Timing.DayVotes = nil
	}
	s.Choices = map[string]Command{}
	s.RavenkeeperID = ""
	for i := range s.Players {
		s.Players[i].Poisoned = false
		s.Players[i].Protected = false
	}
	s.expansionPlagueNight()
	s.buildNight(false)
}
func (s *State) finish(winner, reason string) {
	if adjusted := s.expansionOutsiderWinner(winner); adjusted != winner {
		winner = adjusted
		reason += " Способность Еретика поменяла победившую сторону."
	}
	s.VictoryReason = reason
	if !s.suppressVictory && s.Script == "experimental" && s.Contest == nil {
		for i := range s.Players {
			p := &s.Players[i]
			if s.hasAbility(p, "politician") && s.healthy(p) && p.Alignment != winner {
				s.expansionStartContest("politician", 60*time.Second).Winner = winner
				s.publishLifeChanges()
				return
			}
		}
	}
	s.finalizeWinner(winner)
}

func (s *State) finalizeWinner(winner string) {
	s.Winner = winner
	s.Phase = "finished"
	// A terminal night has no next day. Include its announcements in the result.
	s.publishLifeChanges()
	s.event("victory", "", "", winner)
}
func (s *State) checkVictory() {
	s.checkVictoryAfterDeath("")
}

func (s *State) checkVictoryAfterDeath(executedDemonRole string) {
	if s.Winner != "" || s.suppressVictory || s.Contest != nil {
		return
	}
	if s.bmrVictory() {
		return
	}
	demon := false
	for _, p := range s.Players {
		if p.Alive && !p.Exiled && s.expansionIsDemon(&p) {
			demon = true
		}
	}
	if !demon && !s.snvBlocksGoodWin() && !s.expansionAwaitSummoning() && !s.expansionHasAtheist() &&
		(!s.expansionBabyConfigured() || s.Expansion.Targets["lilmonsta-holder"] != "") {
		reason := "За столом не осталось живых Демонов."
		if executedDemonRole != "" {
			reason = demonExecutionReason(executedDemonRole)
		}
		s.finish("good", reason)
	} else if s.aliveCount() <= 2 {
		s.finish("evil", "В живых осталось не больше двух игроков.")
	}
}

func demonExecutionReason(role string) string {
	return fmt.Sprintf("Казнён последний Демон — %s.", roleRussianName(role))
}

func (s *State) resultReason() string {
	if s.VictoryReason != "" {
		return s.VictoryReason
	}
	// Ранее сохранённые партии не содержат причины. В базовом сценарии
	// победу добра после казни Демона можно восстановить по состоянию.
	if s.Script == "trouble_brewing" && s.Winner == "good" {
		if p := s.player(s.ExecutedDiedID); p != nil && !p.Alive && RoleType(p.Role) == "demon" {
			for i := range s.Players {
				if q := &s.Players[i]; q.Alive && !q.Exiled && s.expansionIsDemon(q) {
					return ""
				}
			}
			return demonExecutionReason(p.Role)
		}
	}
	return ""
}

// Project builds an allow-list DTO. Life changes are published with the day or
// final result. Night order, choices and hidden statuses stay private.
// Only final roles and sides are declassified in Result after victory.
func Project(s *State, userID string, storyteller bool) View {
	if s.Program != nil {
		storyteller = false
	}
	v := View{RecoveryPaused: s.RecoveryPaused, Phase: s.Phase, Day: s.Day, Players: []PublicPlayer{}, History: append([]PublicEvent{}, s.History...), Ballot: s.Ballot, BlockID: s.BlockID, BlockVotes: s.BlockVotes, Tied: s.Tied, Winner: s.Winner, Pending: s.Pending}
	v.InterruptedReason = s.InterruptedReason
	v.StorytellerPaused = s.StorytellerPaused()
	v.ManualRulings = s.Storyteller != nil && s.Storyteller.ManualRulings
	v.StorytellerTimer = s.storytellerTimer(time.Now())
	v.Contest = s.expansionContestView(userID, storyteller)
	v.CandidateVoting = s.CandidateVoting
	v.VoteTimer = s.projectCandidateTimer(time.Now())
	if s.CandidateVoting && v.Phase == "nominations" {
		v.Phase = "day"
	}
	dealReady := s.Deal == nil || s.Phase != "preparation" || s.rolesAssigned()
	if s.Phase != "finished" && dealReady {
		v.Deal = s.Deal
		if s.Deal != nil && s.Deal.TurnID != "" {
			v.Phase = "role_deal"
		}
	}
	if v.Contest == nil {
		if s.Program != nil && userID != "" {
			v.NightTurnSeat = s.publicNightTurnSeat()
		} else if s.Program == nil && s.isNight() && !s.RecoveryPaused {
			call := s.currentNightCall()
			if step, ok := s.currentNightStep(); ok && s.validNightStep(step) &&
				(storyteller || call != nil && call.PlayerID == userID) {
				v.NightTurnSeat = s.player(step.PlayerID).Seat + 1
			}
		}
	}
	v.Nominees = append([]Nominee{}, s.Nominees...)
	if s.CandidateVoting && v.Phase == "day" && s.Pending != nil && s.Pending.Kind == "nomination" {
		v.Nominees = append(v.Nominees, Nominee{NominatorID: s.Pending.PlayerID, NomineeID: s.Pending.TargetID})
	}
	if s.candidateVotingActive() && s.Ballot != nil && s.Ballot.Hands[userID] {
		v.VoteTargetID = s.Ballot.NomineeID
	}
	// Stage 9: reveal only the final roles and sides to room members after victory.
	// Keep choices, private information and chat permissions unchanged.
	if s.Phase == "finished" && s.Winner != "" {
		v.Result = &Result{Players: []RevealedPlayer{}, Reason: s.resultReason()}
		for _, p := range s.Players {
			v.Result.Players = append(v.Result.Players, RevealedPlayer{ID: p.ID, Role: p.Role, ShownRole: p.ShownRole, Alignment: p.Alignment})
		}
	}
	if s.Program != nil {
		v.Arbitration = s.programView(userID)
		if s.CandidateVoting && v.Arbitration.Timer != nil && v.Arbitration.Timer.Kind == "nominations" {
			v.Arbitration.Timer.Kind = "discussion"
		}
	}
	for _, p := range s.Players {
		role := ""
		if RoleType(p.Role) == "traveller" {
			role = p.Role
		}
		v.Players = append(v.Players, PublicPlayer{ID: p.ID, Name: p.Name, Seat: p.Seat, ColorSeat: p.ColorSeat, Alive: p.PublicAlive, GhostVote: p.GhostVote, TravelerRole: role, Exiled: p.Exiled})
	}
	if !storyteller {
		s.expansionProjectSecretBallot(&v, userID)
	}
	if s.Extra != nil {
		v.Fabled = append([]string{}, s.Extra.Fabled...)
		v.Fiddler = append([]string{}, s.Extra.Fiddler...)
	}
	if p := s.player(userID); p != nil && p.Role != "" {
		v.Self = &Self{Role: p.ShownRole, Alignment: p.Alignment, Information: append([]Information{}, s.Information[userID]...)}
		if call := s.currentNightCall(); call != nil && call.PlayerID == userID {
			v.Self.NightCall = call
		}
		if p.Role == "lunatic" {
			v.Self.Alignment = "evil"
		}
		if p.Role == "marionette" || p.Role == "hermit" {
			v.Self.Alignment = "good"
		}
		if p.Role == "ogre" {
			v.Self.Alignment = ""
		}
		v.Self.AuraColor = shownRoleAura(v.Self.Role)
		v.Self.BansheeActivated = s.expansionBansheeAnnounced(p)
		v.Self.NightAction = s.availableNightAction(userID, time.Now())
		preview := s.expansionWidowPreview(p, time.Now())
		// Постоянные сведения добавляются в конец, а временный просмотр
		// Вдовы занимает промежуточную ревизию до сохранения её хода.
		v.Self.InformationRevision = 2*len(v.Self.Information) + len(preview)
		v.Self.Information = append(v.Self.Information, preview...)
		v.Self.DayAbility = s.dayAbility(p)
		if v.Contest != nil {
			v.Self.NightAction, v.Self.DayAbility = nil, ""
		}
		if s.Program != nil && v.Self.DayAbility == "artist" {
			v.Self.ArtistQuestions = artistQuestionOptions()
		}
		if c, ok := s.Choices[userID]; ok {
			cc := c
			v.Self.Choice = &cc
		}
	}
	if storyteller {
		v.Grimoire = &Grimoire{Players: s.Players, NightQueue: s.NightQueue, NightIndex: s.NightIndex, Choices: s.Choices, Bluffs: s.Bluffs, RedHerring: s.RedHerring, Information: s.Information}
		if step, ok := s.currentNightStep(); s.isNight() && ok && s.validNightStep(step) {
			if owner, action := s.nightAction(step); owner != "" {
				v.Grimoire.NightChoice = &StorytellerNightChoice{
					PlayerID: owner, Action: action, Automatic: nightChoiceResolvesStep(step.Role),
				}
			}
		}
		v.Grimoire.BMR = s.BMR
		v.Grimoire.SNV = s.SNV
		v.Grimoire.Extra = s.Extra
		v.Grimoire.ExpansionNotes = s.expansionStorytellerNotes()
		if s.Storyteller != nil {
			v.Grimoire.Desk = &s.Storyteller.Desk
			v.Grimoire.ManualEffects = s.Storyteller.Effects
		}
		if s.Phase == "preparation" && s.expansionBabyConfigured() {
			v.Grimoire.Players = append([]Player{}, s.Players...)
			for i := range v.Grimoire.Players {
				p := &v.Grimoire.Players[i]
				if p.ID == s.Expansion.Targets["lilmonsta-setup-seat"] {
					p.Role, p.ShownRole = "lilmonsta", "lilmonsta"
				}
			}
		}
	}
	if s.Deal != nil && (!dealReady || s.Deal.TurnID != "") {
		if _, picked := s.Deal.Taken[userID]; !dealReady || !picked {
			v.Self = nil
		}
	}
	// Detach nested maps and slices: a view cannot mutate authoritative state.
	data, _ := json.Marshal(v)
	var detached View
	_ = json.Unmarshal(data, &detached)
	return detached
}

// Цвет описывает тип карты, доступной владельцу, даже если роль или сторона скрыты.
func shownRoleAura(shownRole string) string {
	switch RoleType(shownRole) {
	case "townsfolk":
		return "#3f9d65"
	case "outsider":
		return "#528fc5"
	case "minion":
		return "#b14767"
	case "demon":
		return "#8341b4"
	case "traveller":
		return "#b98a42"
	case "fabled":
		return "#53b6ad"
	default:
		return ""
	}
}
