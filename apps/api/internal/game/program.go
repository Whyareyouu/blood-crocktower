package game

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	random "math/rand/v2"
	"slices"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

// ProgramState is persisted only in GameRecord. Neither seed, orders, decisions
// nor the internal pause cause are part of the participant projection.
type ProgramState struct {
	Seed           [32]byte             `json:"seed"`
	ModeratorID    string               `json:"moderatorId"`
	Paused         bool                 `json:"paused"`
	Unresolved     bool                 `json:"unresolved"`
	BlockedStep    bool                 `json:"blockedStep"`
	Ready          map[string]bool      `json:"ready"`
	Orders         map[string][]Command `json:"orders"`
	Decisions      map[string]Command   `json:"decisions"`
	Gossip         map[string]bool      `json:"gossip"`
	Proposals      []Proposal           `json:"proposals"`
	Notes          map[string]string    `json:"notes"`
	Clarifications map[string]string    `json:"clarifications"`
	Consents       map[string]bool      `json:"consents"`
	Requests       map[string][]Command `json:"requests"`
	Correction     *Correction          `json:"correction,omitempty"`
	Timing         *ProgramTiming       `json:"timing,omitempty"`
}

type Proposal struct {
	ID        string          `json:"id,omitempty"`
	Kind      string          `json:"kind"`
	Text      string          `json:"text"`
	Reason    string          `json:"reason,omitempty"`
	Status    string          `json:"status"`
	Eligible  []string        `json:"eligible,omitempty"`
	Threshold int             `json:"threshold,omitempty"`
	Votes     map[string]bool `json:"votes,omitempty"`
	StartedAt string          `json:"startedAt,omitempty"`
	ExpiresAt string          `json:"expiresAt,omitempty"`
}

type ArbitrationView struct {
	ServerTime      string            `json:"serverTime"`
	Paused          bool              `json:"paused"`
	Moderator       bool              `json:"moderator"`
	ResumeAllowed   *bool             `json:"resumeAllowed,omitempty"`
	Ready           bool              `json:"ready"`
	Message         string            `json:"message"`
	Proposals       []Proposal        `json:"proposals"`
	Orders          []Command         `json:"orders"`
	Note            string            `json:"note,omitempty"`
	Consents        map[string]bool   `json:"consents"`
	Timed           bool              `json:"timed,omitempty"`
	Durations       *ProgramDurations `json:"durations,omitempty"`
	NightInputOpen  bool              `json:"nightInputOpen,omitempty"`
	Timer           *PhaseTimerView   `json:"timer,omitempty"`
	EndDayVotes     int               `json:"endDayVotes,omitempty"`
	EndDayThreshold int               `json:"endDayThreshold,omitempty"`
	EndDayVoted     bool              `json:"endDayVoted,omitempty"`
}

const blindPause = "Партия на паузе. Проверьте свой ход или уточните формулировку. Неразрешимый вопрос требует согласованного исправления."
const blindRule = "Общая трактовка: способность действует при выполнении её условий; опьянение и отравление могут изменить результат. Условный пример: если персонаж получает число, оно относится к моменту срабатывания способности. Это не проверка обстоятельств текущей партии."

func (s *State) programView(id string) *ArbitrationView {
	p := s.Program
	message := "Программа ведёт партию. Ночью все участники сохраняют заявки и подтверждают готовность; модератор завершает общий шаг."
	if p.Paused || s.RecoveryPaused {
		message = blindPause
	}
	consents := map[string]bool{}
	for _, q := range s.Players {
		if yes, ok := p.Consents[id+"|"+q.ID]; ok {
			consents[q.ID] = yes
		}
	}
	now := time.Now()
	view := &ArbitrationView{ServerTime: now.UTC().Format(time.RFC3339Nano), Paused: p.Paused || s.RecoveryPaused, Moderator: id == p.ModeratorID, Ready: p.Ready[id], Message: message, Proposals: append([]Proposal{}, p.Proposals...), Orders: append([]Command{}, p.Orders[id]...), Note: p.Notes[id], Consents: consents}
	if view.Moderator && p.Paused && !s.RecoveryPaused && s.Winner == "" {
		allowed := s.programResumeAllowed()
		view.ResumeAllowed = &allowed
	}
	s.projectProgramTiming(view, id, now)
	return view
}

func (s *State) programResumeAllowed() bool {
	return !s.Program.Unresolved && s.activeProposal() == nil
}

func NewProgram(script string, players []Player, moderatorID string) (*State, error) {
	s, err := NewForScript(script, players, nil, nil, "")
	if err != nil {
		return nil, err
	}
	s.Program = &ProgramState{ModeratorID: moderatorID, Ready: map[string]bool{}, Orders: map[string][]Command{}, Decisions: map[string]Command{}, Gossip: map[string]bool{}, Notes: map[string]string{}, Clarifications: map[string]string{}, Consents: map[string]bool{}, Proposals: []Proposal{}}
	if s.player(moderatorID) == nil {
		return nil, ErrDenied
	}
	if _, err = rand.Read(s.Program.Seed[:]); err != nil {
		return nil, err
	}
	if err = s.programSetup(); err != nil {
		return nil, err
	}
	if err = s.advance(); err != nil {
		return nil, err
	}
	// Evil learns the team before selecting targets. These initial steps do not
	// depend on any player choice and reveal nothing to other participants.
	for s.NightIndex < len(s.NightQueue) {
		step := s.NightQueue[s.NightIndex]
		if step.Role != "minioninfo" && step.Role != "demoninfo" {
			break
		}
		c := Command{Kind: "night_resolve"}
		s.Program.Decisions[s.decisionKey()] = c
		if err = s.resolveNightStep(step, c); err != nil {
			return nil, err
		}
	}
	return s, nil
}

func (s *State) rng(key string) *random.Rand {
	data := append(append([]byte{}, s.Program.Seed[:]...), []byte(key)...)
	seed := sha256.Sum256(data)
	return random.New(random.NewChaCha8(seed))
}

func (s *State) roleAllowedInMode(role string) bool {
	return s.Program == nil || (role != "mutant" && role != "cerenovus" && roleCatalog[role].AdaptationLevel != "D")
}

func (s *State) pool(team string) []string {
	roles := []string{}
	for id, r := range roleCatalog {
		if r.Team == team && s.roleAllowedInMode(id) && (team == "traveller" || s.roleOnScript(id)) {
			roles = append(roles, id)
		}
	}
	sort.Strings(roles)
	return roles
}

// Reuse configure's count table and validation, including setup modifiers. The
// bounded retries vary compositions, never the already persisted seat order.
func (s *State) programSetup() error {
	rng := s.rng("setup")
	n := min(len(s.Players), 15)
	for attempt := 0; attempt < 500; attempt++ {
		pools := map[string][]string{}
		for _, team := range []string{"townsfolk", "outsider", "minion", "demon", "traveller"} {
			pools[team] = s.pool(team)
			rng.Shuffle(len(pools[team]), func(i, j int) { pools[team][i], pools[team][j] = pools[team][j], pools[team][i] })
		}
		m := startingMinions(n)
		o := (n - 7) % 3
		if n < 7 {
			o = n - 5
		}
		demon := pools["demon"][0]
		if demon == "fanggu" {
			o++
		}
		if demon == "vigormortis" && o > 0 {
			o--
		}
		minionRoles := pools["minion"][:m]
		if demon == "kazali" {
			minionRoles = nil
			o = rng.IntN(min(len(pools["outsider"]), n-m-2) + 1)
		}
		for _, role := range minionRoles {
			if role == "baron" {
				o += 2
			}
			if role == "godfather" {
				o += []int{-1, 1}[rng.IntN(2)]
			}
		}
		hasXaan := slices.Contains(minionRoles, "xaan")
		if hasXaan {
			o = rng.IntN(min(len(pools["outsider"]), n-m-2) + 1)
		}
		demons := []string{demon}
		if slices.Contains(minionRoles, "summoner") {
			demons = nil
		}
		t := n - len(minionRoles) - o - len(demons)
		if o < 0 || o > len(pools["outsider"]) || t < 0 || t > len(pools["townsfolk"]) {
			continue
		}
		townRoles := append([]string{}, pools["townsfolk"][:t]...)
		if at := slices.Index(townRoles, "balloonist"); at >= 0 && !hasXaan && demon != "kazali" {
			if o == len(pools["outsider"]) || len(townRoles) < 2 {
				continue
			}
			remove := len(townRoles) - 1
			if at == remove {
				remove--
			}
			townRoles = slices.Delete(townRoles, remove, remove+1)
			o++
		}
		if i := slices.Index(townRoles, "villageidiot"); i >= 0 && rng.IntN(2) == 0 {
			duplicates := min(1+rng.IntN(2), len(townRoles)-i-1)
			for j := range duplicates {
				townRoles[len(townRoles)-1-j] = "villageidiot"
			}
		}
		outsiderRoles := append([]string{}, pools["outsider"][:o]...)
		if i := slices.Index(townRoles, "huntsman"); i >= 0 && !slices.Contains(outsiderRoles, "damsel") {
			if len(townRoles) < 2 {
				continue
			}
			remove := len(townRoles) - 1
			if i == remove {
				remove--
			}
			townRoles = slices.Delete(townRoles, remove, remove+1)
			outsiderRoles = append(outsiderRoles, "damsel")
		}
		roles := append(demons, minionRoles...)
		roles = append(roles, outsiderRoles...)
		roles = append(roles, townRoles...)
		roles = append(roles, pools["traveller"][:len(s.Players)-n]...)
		rng.Shuffle(len(roles), func(i, j int) { roles[i], roles[j] = roles[j], roles[i] })
		if marionette := slices.Index(roles, "marionette"); marionette >= 0 {
			if len(demons) == 0 {
				continue
			}
			demonAt := slices.Index(roles, demon)
			neighbor := (demonAt + 1) % len(roles)
			roles[neighbor], roles[marionette] = roles[marionette], roles[neighbor]
		}
		// The creator receives an ordinary character, including at 16–20
		// participants; the extra Traveler slots belong to other participants.
		for i, p := range s.Players {
			if p.ID == s.Program.ModeratorID && RoleType(roles[i]) == "traveller" {
				ordinary := []int{}
				for j, r := range roles {
					if RoleType(r) != "traveller" {
						ordinary = append(ordinary, j)
					}
				}
				j := ordinary[rng.IntN(len(ordinary))]
				roles[i], roles[j] = roles[j], roles[i]
			}
		}
		used := map[string]bool{}
		for _, role := range roles {
			used[role] = true
		}
		a := []Assignment{}
		red := ""
		redCandidates := []string{}
		for i, role := range roles {
			entry := Assignment{PlayerID: s.Players[i].ID, Role: role}
			if role == "drunk" || role == "marionette" || role == "hermit" {
				for _, r := range pools["townsfolk"] {
					if !used[r] {
						entry.ShownRole = r
						used[r] = true
						break
					}
				}
			}
			if role == "lunatic" {
				entry.ShownRole = pools["demon"][rng.IntN(len(pools["demon"]))]
			}
			if RoleType(role) == "traveller" {
				entry.Alignment = []string{"good", "good", "evil"}[rng.IntN(3)]
			}
			if alignment(role) == "good" && RoleType(role) != "traveller" {
				redCandidates = append(redCandidates, entry.PlayerID)
			}
			a = append(a, entry)
		}
		if len(redCandidates) > 0 {
			red = redCandidates[rng.IntN(len(redCandidates))]
		}
		bluffs := []string{}
		for _, r := range append(pools["townsfolk"], pools["outsider"]...) {
			if !used[r] && len(bluffs) < 3 {
				bluffs = append(bluffs, r)
			}
		}
		if s.configure(a, bluffs, red) == nil {
			return nil
		}
	}
	return invalid("Не удалось подготовить допустимый состав.")
}

// ApplyProgram uses the same atomic copy boundary as the manual engine. Client
// commands can never invoke a Storyteller resolver or supply its secret inputs.
func ApplyProgram(s *State, actorID string, c Command) error {
	return ApplyProgramAt(s, actorID, c, time.Now())
}

// ApplyProgramAt accepts server time only; no timestamp from a command is used.
func ApplyProgramAt(s *State, actorID string, c Command, now time.Time) error {
	if s == nil || s.Program == nil {
		return ErrDenied
	}
	if s.Phase == "finished" {
		return ErrInvalid
	}
	data, err := json.Marshal(s)
	if err != nil {
		return err
	}
	var next State
	if err = json.Unmarshal(data, &next); err != nil {
		return err
	}
	if handled, err := next.programManagement(actorID, c, now); handled {
		if err == nil {
			*s = next
		}
		return err
	}
	if next.RecoveryPaused {
		if q := next.activeProposal(); q != nil && q.Kind == "end_game" {
			return ErrInvalid
		}
		if err := resumeRecovery(&next, actorID, actorID == next.Program.ModeratorID, c); err != nil {
			return err
		}
		next.restoreCandidateDiscussion()
		next.settleTimedProgram(Command{}, now)
		next.syncCandidateWindow(now)
		*s = next
		return nil
	}
	if next.Contest != nil && c.Kind != "pause" && c.Kind != "resume" {
		if err = next.expansionContestCommand(actorID, false, c, now); err == nil {
			next.settleTimedProgram(c, now)
			*s = next
		}
		return err
	}
	next.restoreCandidateDiscussion()
	if err := next.checkCandidateWindow(c, now); err != nil {
		return err
	}
	if err = next.programCommandAt(actorID, c, now); err != nil {
		return err
	}
	next.fabledAfterCommand()
	next.settleTimedProgram(c, now)
	next.syncCandidateWindow(now)
	*s = next
	return nil
}

func (s *State) programManagement(id string, c Command, now time.Time) (bool, error) {
	q := s.activeProposal()
	endProposal := c.Kind == "propose" && c.Ability == "end_game"
	endVote := c.Kind == "proposal_vote" && q != nil && q.Kind == "end_game"
	if !endProposal && !endVote && c.Kind != "moderator_leave" && c.Kind != "program_timer" {
		return false, nil
	}
	if s.player(id) == nil || (!endVote && id != s.Program.ModeratorID) {
		return true, ErrDenied
	}
	var err error
	switch {
	case endProposal:
		err = s.proposeCorrection(id, c, now)
	case endVote:
		err = s.voteCorrection(id, c, now)
	case c.Kind == "program_timer":
		err = s.setProgramDurations(id, c.Durations, now)
	case c.Kind == "moderator_leave":
		err = s.transferProgramModerator(id, c.Present)
	}
	if err == nil && s.Phase != "finished" {
		s.syncProgramWindow(now)
		s.syncCandidateWindow(now)
		s.expansionPauseContest(s.RecoveryPaused || s.Program.Paused, now)
	}
	return true, err
}

func (s *State) transferProgramModerator(id string, present []string) error {
	var next *Player
	for i := range s.Players {
		p := &s.Players[i]
		if p.ID != id && slices.Contains(present, p.ID) && (next == nil || p.Seat < next.Seat) {
			next = p
		}
	}
	if next == nil {
		return invalid("Для передачи полномочий нужен другой игрок, подключённый к комнате.")
	}
	s.Program.ModeratorID = next.ID
	s.event("moderator_transferred", id, next.ID, "Полномочия модератора переданы игроку "+next.Name+".")
	return nil
}

func (s *State) pauseProgram() {
	s.Program.Paused = true
	s.Program.Unresolved = true
	s.Program.BlockedStep = true
}

func (s *State) pauseQuestion(id, kind string) {
	s.Program.Paused = true
	s.Program.Unresolved = true
	if s.Program.Clarifications[id] == "" {
		s.Program.Clarifications[id] = kind
	}
}

func (s *State) recordRequest(id string, c Command) {
	if s.Program.Requests == nil {
		s.Program.Requests = map[string][]Command{}
	}
	s.Program.Requests[id] = append(s.Program.Requests[id], c)
}

func (s *State) programCommand(id string, c Command) error {
	return s.programCommandAt(id, c, time.Now())
}

func (s *State) programCommandAt(id string, c Command, now time.Time) error {
	p := s.Program
	actor := s.player(id)
	moderator := id == p.ModeratorID
	if actor == nil || (actor.Exiled && !moderator) {
		return ErrDenied
	}
	if s.Deal != nil && s.Deal.TurnID != "" && c.Kind != "pause" && c.Kind != "resume" {
		if p.Paused {
			return ErrInvalid
		}
		return s.takeRoleCard(id, c)
	}
	if s.activeProposal() != nil {
		switch c.Kind {
		case "proposal_vote":
			return s.voteCorrection(id, c, now)
		case "rule_query", "voice_claim", "pause":
		default:
			return ErrInvalid
		}
	}
	if actor.Exiled {
		switch c.Kind {
		case "pause", "resume", "advance", "retry_step", "propose", "rule_query", "admit_traveler":
		default:
			return ErrDenied
		}
	}
	if !(c.Kind == "expansion_ability" && c.Ability == "cult_join") && !s.canUseDayAbilityCommand(actor, c.Kind) {
		return invalid("Способность недоступна после смерти.")
	}
	if len(c.Text) > 8000 || utf8.RuneCountInString(c.Text) > 2000 || len(c.Statements) > 2 {
		return ErrInvalid
	}
	for _, st := range c.Statements {
		if err := s.validateStatement(st); err != nil {
			return err
		}
	}
	if timing := p.Timing; timing != nil {
		switch c.Kind {
		case "reaction_choice":
			if !s.isDay() {
				return ErrInvalid
			}
			fallthrough
		case "end_day_vote", "nominate", "vote", "exile", "slayer", "ability", "expansion_ability", "traveler_action", "donate_vote", "gossip", "moonchild", "juggle", "fiddler_vote", "duchess_visit":
			if w := timing.Window; w != nil && !p.Paused && !now.Before(w.ExpiresAt) {
				return ErrInvalid
			}
		}
	}
	switch c.Kind {
	case "visit_consent":
		visitor := s.player(c.TargetID)
		if !s.isNight() || (p.Timing == nil && p.Ready[id]) || visitor == nil || visitor.Role != "harlot" || visitor.Exiled || visitor.ID == id {
			return ErrInvalid
		}
		if p.Consents == nil {
			p.Consents = map[string]bool{}
		}
		p.Consents[id+"|"+c.TargetID] = c.Yes
		return nil
	case "admit_traveler":
		if !moderator {
			return ErrDenied
		}
		return s.apply("", true, Command{Kind: c.Kind, PlayerID: c.PlayerID, Role: c.Role, Text: c.Text, Yes: s.rng("traveler/"+c.PlayerID).IntN(3) == 0})
	case "retry_step":
		if !moderator {
			return ErrDenied
		}
		if !p.Paused || len(p.Clarifications) > 0 {
			return ErrInvalid
		}
		if s.isNight() && p.Timing == nil {
			for _, q := range s.Players {
				if !q.Exiled && !p.Ready[q.ID] {
					return ErrInvalid
				}
			}
		}
		if s.isNight() {
			// Use the same seed and key when retrying the unprocessed step.
			delete(p.Decisions, s.decisionKey())
			if p.BlockedStep && p.Timing != nil {
				p.Timing.Window = nil
			}
		}
		blocked := p.BlockedStep
		p.BlockedStep = false
		p.Paused = false
		p.Unresolved = false
		if !blocked {
			s.event("correction", id, "", "Партия возобновлена.")
			return nil
		}
		if err := s.programAdvance(); err != nil {
			return err
		}
		message := "Повторная обработка завершена. Ранее выданная информация сохранена."
		if s.Program.Paused {
			message = "После повторной обработки партия остаётся на паузе."
		}
		s.event("correction", id, "", message)
		return nil
	case "rule_query":
		p.Notes[id] = blindRule
		return nil
	case "pause":
		if !moderator {
			return ErrDenied
		}
		p.Paused = true
		if p.Correction != nil {
			p.Correction.WasPaused = true
		}
		s.event("technical_pause", id, "", "Объявлена техническая пауза.")
		return nil
	case "resume":
		if !moderator {
			return ErrDenied
		}
		if !s.programResumeAllowed() {
			return ErrInvalid
		}
		p.Paused = false
		s.event("technical_resume", id, "", "Техническая пауза завершена.")
		return nil
	case "propose":
		if !moderator {
			return ErrDenied
		}
		return s.proposeCorrection(id, c, now)
	case "proposal_vote":
		return ErrInvalid
	case "cancel_pending":
		if s.Pending == nil || s.Pending.PlayerID != id {
			return ErrInvalid
		}
		// The public declaration remains in history. No consumed resources or
		// nomination limits are refunded; changing them requires an amendment.
		s.event("correction", id, s.Pending.TargetID, "Отозвана ещё не разрешённая публичная заявка. Исходное заявление сохранено; ограничения не восстановлены.")
		s.Pending = nil
		return nil
	case "voice_claim":
		if strings.TrimSpace(c.Text) == "" {
			return ErrInvalid
		}
		text := c.Text
		for _, st := range c.Statements {
			text += "\n" + s.statementText(st)
		}
		s.event("voice_claim", id, "", text)
		return nil
	}
	if s.Winner != "" {
		return ErrInvalid
	}
	if p.Paused && c.Kind != "night_choice" && c.Kind != "night_ready" && c.Kind != "ability" && c.Kind != "claim" && c.Kind != "clear_orders" && c.Kind != "reaction_choice" && c.Kind != "gossip" && c.Kind != "moonchild" {
		return ErrInvalid
	}
	switch c.Kind {
	case "night_choice":
		if p.Timing != nil {
			action := s.availableNightAction(id, now)
			if action == nil {
				return ErrInvalid
			}
			choice, err := s.playerNightChoice(id, c, *action)
			if err != nil {
				return err
			}
			return s.useProgramNightAbility(choice)
		}
		if !s.isNight() || p.Ready[id] || len(c.Targets) > 5 || len(p.Orders[id]) >= 8 {
			return ErrInvalid
		}
		if !actor.PublicAlive {
			owner, _ := s.currentNightAction()
			if !s.retainsAbilityAfterDeath(actor) && owner != id {
				return ErrInvalid
			}
		}
		if c.Ability == "" {
			c.Ability = c.Role
		}
		if c.Ability != actor.ShownRole && c.Ability != s.shownAbility(actor) {
			owner, action := s.currentNightAction()
			if id != owner || c.Ability != action.Ability {
				return ErrDenied
			}
		}
		if (c.Ability == "pithag" || c.Ability == "philosopher") && !s.roleAllowedInMode(c.Role) {
			return ErrInvalid
		}
		if err := s.targets(c.Targets, -1, false, ""); err != nil {
			return err
		}
		// Do not accept registration, information, successor or setup from a player.
		order := Command{Kind: c.Kind, Ability: c.Ability, Role: c.Role, Targets: append([]string{}, c.Targets...), Yes: c.Yes, Text: c.Text}
		p.Orders[id] = append(p.Orders[id], order)
		return nil
	case "reaction_choice":
		if c.Ability != "klutz" || len(c.Targets) != 1 {
			return ErrInvalid
		}
		if p.Timing != nil {
			if s.pendingDeathChoice(actor) != "klutz" {
				return ErrInvalid
			}
			return s.snvReaction(actor, "klutz", Command{Targets: c.Targets})
		}
		if len(p.Orders[id]) >= 8 {
			return ErrInvalid
		}
		if err := s.targets(c.Targets, 1, false, ""); err != nil {
			return err
		}
		p.Orders[id] = append(p.Orders[id], Command{Ability: c.Ability, Targets: c.Targets})
		return nil
	case "clear_orders":
		if !s.isNight() || p.Ready[id] || p.Timing != nil {
			return ErrInvalid
		}
		p.Orders[id] = []Command{}
		return nil
	case "night_ready":
		if !s.isNight() || p.Timing != nil {
			return ErrInvalid
		}
		p.Ready[id] = c.Yes
		return nil
	case "advance":
		if !moderator {
			return ErrDenied
		}
		if p.Timing != nil {
			return ErrInvalid
		}
		return s.programAdvance()
	case "end_day_vote":
		return s.voteEndDay(actor, c.Yes)
	case "ability":
		return s.programAbility(actor, c)
	case "vote":
		if s.CandidateVoting && s.Ballot != nil && s.Ballot.Kind != "exile" {
			return s.castCandidateVote(actor, c)
		}
		if s.Phase != "voting" || s.Ballot == nil {
			return ErrInvalid
		}
		if _, ok := s.Ballot.Counted[id]; ok {
			return ErrInvalid
		}
		// Accept the hand uniformly. Hidden ability restrictions are applied
		// only at actual counting, never as an input-validation oracle.
		s.Ballot.Hands[id] = c.Yes
		return nil
	case "nominate":
		if !s.nominationOpen() || s.Pending != nil || !s.expansionCanNominate(actor) || s.Nominated[c.TargetID] {
			return ErrInvalid
		}
		target := s.player(c.TargetID)
		if target == nil || target.Exiled || RoleType(target.Role) == "traveller" {
			return ErrInvalid
		}
		if s.hasActiveRole("bishop") {
			if s.CandidateVoting {
				s.Nominators[id] = true
			}
			s.event("nomination_request", id, c.TargetID, "Сохранена публичная заявка на номинацию. Порядок номинаций определяется действующими правилами.")
			return nil
		}
		return s.apply(id, false, c)
	case "gossip":
		c = Command{Kind: "gossip", Text: c.Text, Statements: append([]Statement{}, c.Statements...)}
		if !s.isDay() || (len(c.Statements) == 0 && strings.TrimSpace(c.Text) == "") {
			return ErrInvalid
		}
		s.recordRequest(id, c)
		if len(c.Statements) == 0 {
			s.pauseQuestion(id, "gossip")
			s.Choices[id] = c
			p.Notes[id] = blindPause
			return nil
		}
		if p.Clarifications[id] == "gossip" {
			delete(p.Clarifications, id)
		}
		s.Choices[id] = c
		truth := true
		parts := make([]string, 0, len(c.Statements))
		for _, statement := range c.Statements {
			truth = s.statementTruth(statement) && truth
			parts = append(parts, s.statementText(statement))
		}
		c.Text = strings.Join(parts, "\nи\n")
		alreadySubmitted := s.BMR != nil && s.BMR.Gossip[id]
		if err := s.apply(id, false, c); err != nil {
			return err
		}
		if s.ability(actor) == "gossip" && !alreadySubmitted {
			p.Gossip[id] = truth
		}
		return nil
	case "traveler_action":
		// The participant may act only for themselves. The published traveler
		// identity is public; failure/success acknowledgement is uniform even
		// when impairment or the hidden alignment prevents an effect.
		if !s.isDay() || len(c.Targets) > 2 {
			return ErrInvalid
		}
		if err := s.targets(c.Targets, -1, true, ""); err != nil {
			return err
		}
		if c.TargetID != "" && s.player(c.TargetID) == nil {
			return ErrInvalid
		}
		if actor.Role == "deviant" {
			s.pauseQuestion(id, "deviant")
			return nil
		}
		if actor.Role == "bishop" || actor.Role == "scapegoat" {
			return nil
		}
		data, _ := json.Marshal(s)
		var next State
		_ = json.Unmarshal(data, &next)
		if next.travelerAction(Command{PlayerID: id, Targets: c.Targets, TargetID: c.TargetID, Yes: c.Yes}) == nil {
			*s = next
		}
		return nil
	case "claim", "slayer", "exile", "donate_vote", "moonchild", "juggle", "fiddler_vote", "duchess_visit", "expansion_ability":
		// These commands already have public-only validation in the manual engine.
		c.Registration = nil
		return s.apply(id, false, c)
	default:
		return ErrDenied
	}
}

func (s *State) programAdvance() error {
	if s.Contest != nil {
		return nil
	}
	p := s.Program
	if s.isNight() {
		if p.Timing == nil {
			for _, q := range s.Players {
				if !q.Exiled && !p.Ready[q.ID] {
					return ErrInvalid
				}
			}
		}
		if !s.programNight() {
			return nil
		}
		if s.Winner != "" {
			return nil
		}
		if err := s.advance(); err != nil {
			s.pauseProgram()
			return nil
		}
		if s.Winner == "" {
			if err := s.advance(); err != nil {
				s.pauseProgram()
			}
		}
		return nil
	}
	if !s.programConsequences() {
		return nil
	}
	if s.programBishop() {
		if !s.CandidateVoting || p.Paused {
			return nil
		}
		s.resolveProgramPending()
		if p.Paused || s.Phase != "day" {
			return nil
		}
	}
	if s.Pending != nil {
		s.resolveProgramPending()
		return nil
	}
	if s.Phase == "voting" {
		if s.CandidateVoting && s.Ballot != nil && s.Ballot.Kind != "exile" {
			return ErrInvalid
		}
		b := s.Ballot
		if b != nil && b.Index < len(b.Order) && b.Kind != "exile" {
			voter := s.player(b.Order[b.Index])
			if voter != nil {
				voudon := s.voudonActive()
				if (voudon && voter.PublicAlive && voter.Role != "voudon") || (!voudon && !voter.PublicAlive && !voter.GhostVote && !s.expansionBansheeVote(voter)) || (!voudon && voter.Role == "beggar" && s.extras().Tokens[voter.ID] < 1) {
					b.Hands[voter.ID] = false
				}
			}
		}
		if err := s.countVote(); err != nil {
			s.pauseProgram()
		}
		return nil
	}
	if s.SNV != nil {
		for _, q := range s.Players {
			if s.SNV.Reactions[q.ID] == "klutz" {
				found := false
				for _, order := range p.Orders[q.ID] {
					if order.Ability == "klutz" {
						if err := s.snvReaction(s.player(q.ID), "klutz", Command{Targets: order.Targets}); err == nil {
							found = true
						}
						break
					}
				}
				if !found && p.Timing == nil {
					s.pauseProgram()
					return nil
				}
			}
		}
	}
	if s.snvPending() {
		s.pauseProgram()
		return nil
	}
	if p.Timing == nil && s.BMR != nil {
		for _, pending := range s.BMR.MoonchildPending {
			if pending {
				s.pauseProgram()
				return nil
			}
		}
	}
	if err := s.advance(); err != nil {
		s.pauseProgram()
		return nil
	}
	// Execution and dusk contain no human pacing choice. Resolve them together.
	for (s.Phase == "execution" || s.Phase == "dusk" || s.Phase == "dawn") && s.Winner == "" && s.Contest == nil {
		if err := s.advance(); err != nil {
			s.pauseProgram()
			break
		}
	}
	if s.isNight() {
		p.Ready = map[string]bool{}
		p.Orders = map[string][]Command{}
		p.Consents = map[string]bool{}
	}
	s.programBishop()
	return nil
}

// The Bishop's nominees are Storyteller choices. A participant cannot use
// success/failure of a chosen target as an alignment oracle.
func (s *State) programBishop() bool {
	if !s.nominationOpen() || s.Pending != nil || s.Ballot != nil {
		return false
	}
	for _, p := range s.Players {
		if p.Role != "bishop" || !s.active(s.player(p.ID)) || s.extras().Daily[p.ID] != 0 {
			continue
		}
		options := []string{}
		for _, q := range s.Players {
			if !q.Exiled && RoleType(q.Role) != "traveller" && q.Alignment != p.Alignment && !s.Nominated[q.ID] {
				options = append(options, q.ID)
			}
		}
		if len(options) == 0 {
			s.pauseProgram()
			return true
		}
		key := fmt.Sprintf("bishop/%d/%s", s.Day, p.ID)
		c, ok := s.Program.Decisions[key]
		if !ok {
			c = Command{PlayerID: p.ID, TargetID: options[s.rng(key).IntN(len(options))]}
			s.Program.Decisions[key] = c
		}
		if err := s.travelerAction(c); err != nil {
			s.pauseProgram()
		}
		return true
	}
	return false
}

func (s *State) decisionKey() string { return fmt.Sprintf("%d/%s/%d", s.Day, s.Phase, s.NightIndex) }

func (s *State) programNight() bool {
	for limit := 0; limit < 200; limit++ {
		if !s.programConsequences() {
			return false
		}
		s.skipDeadSteps()
		if s.Winner != "" || s.NightIndex >= len(s.NightQueue) {
			return true
		}
		step := s.NightQueue[s.NightIndex]
		s.programShabalothRevival(step)
		if s.Phase == "first_night" && step.Role == "lunatic" {
			s.programLunaticIntro(s.player(step.PlayerID))
		}
		key := s.decisionKey()
		c, ok := s.Program.Decisions[key]
		if !ok {
			if s.Program.Timing != nil {
				if owner, action := s.nightAction(step); owner != "" {
					if _, exists := s.programNightOrder(step, owner, action.Ability); !exists {
						return false
					}
				}
			}
			var valid bool
			c, valid = s.programDecision(step, key)
			if !valid {
				s.pauseProgram()
				return false
			}
			s.Program.Decisions[key] = c
		}
		// Resolve on a copy: an invalid/incomplete order cannot partially apply
		// effects or disclose a fragment of information before the pause.
		data, _ := json.Marshal(s)
		var next State
		_ = json.Unmarshal(data, &next)
		if err := next.resolveNightStep(step, c); err != nil {
			s.pauseProgram()
			return false
		}
		*s = next
	}
	s.pauseProgram()
	return false
}

func (s *State) programReactionKey(id, role string) string {
	return fmt.Sprintf("reaction/%d/%s/%s", s.Day, id, role)
}

func (s *State) programConsequences() bool {
	if s.SNV == nil || s.Winner != "" {
		return true
	}
	if s.SNV.ArbitraryNight == s.Day && s.isNight() {
		key := fmt.Sprintf("arbitrary/%d/%d", s.Day, s.NightIndex)
		c, ok := s.Program.Decisions[key]
		if !ok {
			demons := []string{}
			for _, q := range s.Players {
				if q.Alive && RoleType(q.Role) == "demon" {
					demons = append(demons, q.ID)
				}
			}
			c = Command{Kind: "arbitrary_deaths"}
			if len(demons) > 1 {
				keep := s.rng(key).IntN(len(demons))
				for i, id := range demons {
					if i != keep {
						c.Targets = append(c.Targets, id)
					}
				}
			}
			s.Program.Decisions[key] = c
		}
		if _, err := s.snvCommand(nil, true, c); err != nil {
			s.pauseProgram()
			return false
		}
	}
	for _, q := range s.Players {
		role := s.SNV.Reactions[q.ID]
		if role != "sweetheart" && role != "sage" && !(role == "barber" && s.isNight()) {
			continue
		}
		key := s.programReactionKey(q.ID, role)
		c, ok := s.Program.Decisions[key]
		if !ok {
			var valid bool
			owner, action := s.nightAction(NightStep{q.ID, role})
			if role == "barber" && owner == "" {
				c = Command{Kind: "night_resolve"}
				valid = true
			} else {
				if role == "barber" && s.Program.Timing != nil {
					if _, exists := s.programNightOrder(NightStep{q.ID, role}, owner, action.Ability); !exists {
						return false
					}
				}
				c, valid = s.programDecision(NightStep{q.ID, role}, key)
			}
			if !valid {
				s.pauseProgram()
				return false
			}
			s.Program.Decisions[key] = c
		}
		if err := s.snvReaction(s.player(q.ID), role, c); err != nil {
			s.pauseProgram()
			return false
		}
	}
	return true
}
