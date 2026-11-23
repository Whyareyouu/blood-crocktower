package game

import (
	"crypto/rand"
	"strings"
	"time"
	"unicode/utf8"
)

// StorytellerState хранится в закрытом снимке партии. Публичная проекция
// включает только режим ручных исключений, паузу и часы.
type StorytellerState struct {
	ManualRulings     bool                `json:"manualRulings,omitempty"`
	HandoffID         string              `json:"handoffId,omitempty"`
	SparedExecutionID string              `json:"sparedExecutionId,omitempty"`
	Paused            bool                `json:"paused,omitempty"`
	Timer             *ProgramWindow      `json:"timer,omitempty"`
	TimerSeconds      int                 `json:"timerSeconds,omitempty"`
	Effects           []StorytellerEffect `json:"effects,omitempty"`
	Desk              StorytellerDesk     `json:"desk"`
}

type StorytellerDesk struct {
	Notes        string                `json:"notes,omitempty"`
	Markers      map[string]string     `json:"markers,omitempty"`
	Journal      []StorytellerDecision `json:"journal,omitempty"`
	NightCall    *NightCall            `json:"nightCall,omitempty"`
	HandoffLogin string                `json:"handoffLogin,omitempty"`
}

type StorytellerDecision struct {
	ID       int    `json:"id"`
	Day      int    `json:"day"`
	Phase    string `json:"phase"`
	Kind     string `json:"kind"`
	TargetID string `json:"targetId,omitempty"`
	Name     string `json:"name,omitempty"`
	Reason   string `json:"reason,omitempty"`
	Outcome  string `json:"outcome,omitempty"`
	Corrects int    `json:"corrects,omitempty"`
}

type StorytellerEffect struct {
	TargetID string `json:"targetId"`
	Kind     string `json:"kind"`
	Until    string `json:"until"`
}

type NightCall struct {
	ID           string `json:"id"`
	PlayerID     string `json:"playerId"`
	Step         int    `json:"step"`
	Acknowledged bool   `json:"acknowledged,omitempty"`
}

type StorytellerRuling struct {
	Effect   string `json:"effect"`
	Phase    string `json:"phase"`
	Day      int    `json:"day"`
	Alive    bool   `json:"alive"`
	Name     string `json:"name,omitempty"`
	Until    string `json:"until,omitempty"`
	Role     string `json:"role,omitempty"`
	Side     string `json:"side,omitempty"`
	Survives bool   `json:"survives,omitempty"`
}

func (s *State) storyteller() *StorytellerState {
	if s.Storyteller == nil {
		s.Storyteller = &StorytellerState{}
	}
	return s.Storyteller
}

func (s *State) StorytellerPaused() bool {
	return s.Storyteller != nil && s.Storyteller.Paused
}

func (s *State) storytellerCommand(actorID string, allowed bool, c Command, now time.Time) (bool, error) {
	switch c.Kind {
	case "storyteller_pause", "storyteller_resume", "storyteller_timer", "storyteller_rules",
		"storyteller_notes", "storyteller_marker", "storyteller_call", "storyteller_ruling", "storyteller_correct":
		if !allowed || s.player(actorID) != nil {
			return true, ErrDenied
		}
	case "storyteller_call_ack":
		call := s.currentNightCall()
		if call == nil || call.PlayerID != actorID || c.CallID == "" || c.CallID != call.ID || s.StorytellerPaused() {
			return true, ErrDenied
		}
		call.Acknowledged = true
		return true, nil
	default:
		return false, nil
	}
	if s.Winner != "" || s.Phase == "finished" {
		return true, ErrInvalid
	}
	desk := s.storyteller()
	switch c.Kind {
	case "storyteller_pause", "storyteller_resume":
		if desk.Paused == (c.Kind == "storyteller_pause") {
			return true, ErrInvalid
		}
		desk.Paused = c.Kind == "storyteller_pause"
		s.expansionPauseContest(desk.Paused, now)
		if desk.Paused {
			s.event("storyteller_pause", "", "", "Рассказчик поставил партию на техническую паузу.")
		} else {
			desk.HandoffID, desk.Desk.HandoffLogin = "", ""
			s.event("storyteller_resume", "", "", "Рассказчик продолжил партию.")
		}
	case "storyteller_rules":
		if s.Phase != "preparation" || s.Deal != nil && len(s.Deal.Taken) != 0 {
			return true, invalid("Ручные исключения выбираются до раздачи ролей.")
		}
		desk.ManualRulings = c.Yes
	case "storyteller_timer":
		if !s.isDay() && !s.isNight() || c.Number < 0 || c.Number > 900 {
			return true, invalid("Таймер доступен днём и ночью на срок до 15 минут.")
		}
		desk.Timer, desk.TimerSeconds = nil, c.Number
		if c.Number > 0 {
			desk.Timer = &ProgramWindow{Kind: s.Phase, ExpiresAt: now.Add(time.Duration(c.Number) * time.Second)}
		}
	case "storyteller_notes":
		if utf8.RuneCountInString(c.Text) > 4000 {
			return true, ErrInvalid
		}
		desk.Desk.Notes = strings.TrimSpace(c.Text)
	case "storyteller_marker":
		if s.player(c.TargetID) == nil || utf8.RuneCountInString(c.Text) > 240 {
			return true, ErrInvalid
		}
		if desk.Desk.Markers == nil {
			desk.Desk.Markers = map[string]string{}
		}
		if text := strings.TrimSpace(c.Text); text != "" {
			desk.Desk.Markers[c.TargetID] = text
		} else {
			delete(desk.Desk.Markers, c.TargetID)
		}
	case "storyteller_call":
		step, ok := s.currentNightStep()
		if !s.isNight() || desk.Paused || !ok || !s.validNightStep(step) ||
			step.PlayerID != c.TargetID || c.Number != s.NightIndex {
			return true, invalid("Можно позвать только владельца текущего ночного шага.")
		}
		desk.Desk.NightCall = &NightCall{ID: rand.Text(), PlayerID: c.TargetID, Step: s.NightIndex}
	case "storyteller_ruling":
		return true, s.applyStorytellerRuling(c)
	case "storyteller_correct":
		reason, message := strings.TrimSpace(c.Reason), strings.TrimSpace(c.Text)
		if c.Number < 1 || c.Number > len(desk.Desk.Journal) || !validStorytellerReason(reason) ||
			utf8.RuneCountInString(message) > 2000 || message != "" && s.player(c.TargetID) == nil {
			return true, ErrInvalid
		}
		if message != "" {
			s.info(c.TargetID, Information{Role: "storyteller", Text: message})
		}
		s.recordStorytellerDecision(StorytellerDecision{Kind: c.Kind, TargetID: c.TargetID, Reason: reason, Corrects: c.Number})
	}
	return true, nil
}

func validStorytellerReason(reason string) bool {
	return reason != "" && utf8.RuneCountInString(reason) <= 500
}

func (s *State) applyStorytellerRuling(c Command) error {
	r := c.Ruling
	target := s.player(c.TargetID)
	reason := strings.TrimSpace(c.Reason)
	if !s.Storyteller.ManualRulings || s.StorytellerPaused() {
		return ErrDenied
	}
	if r == nil || target == nil || target.Exiled || r.Phase != s.Phase || r.Day != s.Day || r.Alive != target.Alive ||
		!validStorytellerReason(reason) || (!s.isDay() && !s.isNight()) || s.Contest != nil {
		return invalid("Проверьте фазу и состояние цели заново.")
	}
	name := strings.TrimSpace(r.Name)
	if utf8.RuneCountInString(name) > 100 {
		return ErrInvalid
	}
	wasAlive := target.Alive
	var outcome string
	switch r.Effect {
	case "execute":
		if !s.isDay() || s.Ballot != nil || s.Pending != nil || s.Phase == "vote_preparation" ||
			s.ExecutedID != "" || s.extraPending() || s.snvPending() {
			return invalid("Ручная казнь сейчас недоступна.")
		}
		if r.Survives && target.Alive {
			s.Storyteller.SparedExecutionID = target.ID
		}
		s.execute(target)
		if s.Winner == "" && s.Contest == nil {
			s.Phase = "dusk"
		}
		outcome = "execution"
	case "death":
		if !target.Alive || s.Ballot != nil || s.Pending != nil || s.Phase == "vote_preparation" {
			return ErrInvalid
		}
		if err := s.kill(target, "storyteller", false, ""); err != nil {
			return err
		}
	case "revive":
		if target.Alive || s.Ballot != nil || s.Pending != nil || s.Phase == "vote_preparation" {
			return ErrInvalid
		}
		s.bmrRevive(target)
	case "poison", "drunk", "protect":
		if r.Until != "dawn" && r.Until != "dusk" && r.Until != "removed" {
			return ErrInvalid
		}
		s.setStorytellerEffect(target.ID, r.Effect, r.Until)
	case "clear_poison", "clear_drunk", "clear_protect":
		s.setStorytellerEffect(target.ID, strings.TrimPrefix(r.Effect, "clear_"), "")
	case "character":
		if r.Role == "" && r.Side == "" || r.Side != "" && r.Side != "good" && r.Side != "evil" ||
			r.Role != "" && (!s.roleOnScript(r.Role) || RoleType(r.Role) == "" || RoleType(r.Role) == "fabled" ||
				RoleType(r.Role) == "traveller" || RoleType(target.Role) == "traveller" || r.Role == "drunk" || r.Role == "lunatic" || r.Role == "marionette") {
			return invalid("Выберите допустимого персонажа сценария или сторону.")
		}
		if r.Role != "" && r.Role != target.Role {
			s.snvChange(target, r.Role)
		}
		if r.Side != "" && r.Side != target.Alignment {
			target.Alignment = r.Side
			s.info(target.ID, Information{Role: "alignment_change", Text: "Ваша сторона: " + fabledAlignmentRu(r.Side)})
		}
		s.checkVictory()
	case "information":
		message := strings.TrimSpace(c.Text)
		if message == "" || utf8.RuneCountInString(message) > 2000 {
			return ErrInvalid
		}
		s.info(target.ID, Information{Role: "storyteller", Text: message})
	case "note":
		if name == "" {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	switch {
	case wasAlive && !target.Alive:
		outcome = "death"
	case !wasAlive && target.Alive:
		outcome = "revived"
	}
	s.recordStorytellerDecision(StorytellerDecision{Kind: r.Effect, TargetID: target.ID, Phase: r.Phase, Reason: reason, Name: name, Outcome: outcome})
	return nil
}

func (s *State) recordStorytellerDecision(entry StorytellerDecision) {
	desk := &s.storyteller().Desk
	entry.ID, entry.Day = len(desk.Journal)+1, s.Day
	if entry.Phase == "" {
		entry.Phase = s.Phase
	}
	desk.Journal = append(desk.Journal, entry)
}

func (s *State) recordStorytellerCommand(c Command, phase string) {
	switch c.Kind {
	case "configure", "advance", "night_resolve", "count_vote", "resolve_nomination", "resolve_slayer",
		"traveler_action", "fabled_action", "reaction", "madness", "bmr_resolve", "resolve_ability",
		"fiddler_resolve", "expansion_resolve", "abnormal", "arbitrary_deaths":
		target := c.TargetID
		if target == "" {
			target = c.PlayerID
		}
		s.recordStorytellerDecision(StorytellerDecision{Kind: c.Kind, TargetID: target, Phase: phase})
	}
}

func (s *State) setStorytellerEffect(target, kind, until string) {
	desk := s.Storyteller
	kept := desk.Effects[:0]
	for _, effect := range desk.Effects {
		if effect.TargetID != target || effect.Kind != kind {
			kept = append(kept, effect)
		}
	}
	desk.Effects = kept
	if until != "" {
		desk.Effects = append(desk.Effects, StorytellerEffect{TargetID: target, Kind: kind, Until: until})
	}
}

func (s *State) storytellerEffect(p *Player, kind string) bool {
	if s.Storyteller == nil {
		return false
	}
	for _, effect := range s.Storyteller.Effects {
		if effect.TargetID == p.ID && effect.Kind == kind {
			return true
		}
	}
	return false
}

func (s *State) expireStorytellerEffects(until string) {
	if s.Storyteller == nil {
		return
	}
	kept := s.Storyteller.Effects[:0]
	for _, e := range s.Storyteller.Effects {
		if e.Until != until {
			kept = append(kept, e)
		}
	}
	s.Storyteller.Effects = kept
}

func (s *State) currentNightCall() *NightCall {
	if s.Storyteller == nil || !s.isNight() || s.NightIndex >= len(s.NightQueue) {
		return nil
	}
	call := s.Storyteller.Desk.NightCall
	if call != nil && call.Step == s.NightIndex && call.PlayerID == s.NightQueue[s.NightIndex].PlayerID {
		return call
	}
	return nil
}

func (s *State) syncStoryteller(now time.Time, phase string, day int) {
	if s.Storyteller == nil {
		return
	}
	desk := s.Storyteller
	if phase != s.Phase || day != s.Day {
		desk.Timer = nil
		desk.Desk.NightCall = nil
		if s.Phase == "dusk" {
			s.expireStorytellerEffects("dusk")
		}
	}
	if s.Contest == nil {
		desk.SparedExecutionID = ""
	}
	if s.currentNightCall() == nil {
		desk.Desk.NightCall = nil
	}
	if desk.Timer != nil {
		desk.Timer.setPaused(desk.Paused || s.RecoveryPaused, now)
	}
}

func (s *State) storytellerTimer(now time.Time) *VoteTimerView {
	if s.Storyteller == nil || s.Storyteller.Timer == nil || s.Winner != "" {
		return nil
	}
	desk, timer := s.Storyteller, s.Storyteller.Timer
	view := &VoteTimerView{ServerTime: now.UTC().Format(time.RFC3339Nano), DurationSeconds: desk.TimerSeconds}
	if timer.PausedAt.IsZero() {
		view.ExpiresAt = timer.ExpiresAt.UTC().Format(time.RFC3339Nano)
	}
	return view
}
