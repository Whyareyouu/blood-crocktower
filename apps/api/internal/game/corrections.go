package game

import (
	"crypto/rand"
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

// Correction is private persisted context, never part of the public proposal.
// It binds approval to the exact unprocessed step or public action.
type Correction struct {
	ProposalID string        `json:"proposalId"`
	ProposerID string        `json:"proposerId,omitempty"`
	Phase      string        `json:"phase"`
	Day        int           `json:"day"`
	NightIndex int           `json:"nightIndex"`
	Pending    *PublicAction `json:"pending,omitempty"`
	WasPaused  bool          `json:"wasPaused"`
}

func (s *State) activeProposal() *Proposal {
	if s.Program == nil || s.Program.Correction == nil {
		return nil
	}
	for i := range s.Program.Proposals {
		q := &s.Program.Proposals[i]
		if q.ID == s.Program.Correction.ProposalID && q.Status == "pending" {
			return q
		}
	}
	return nil
}

func (s *State) proposeCorrection(id string, c Command, now time.Time) error {
	p := s.Program
	text, reason := strings.TrimSpace(c.Text), strings.TrimSpace(c.Reason)
	if c.Ability == "end_game" {
		text = "Предложено завершить партию."
	}
	if s.Winner != "" || s.activeProposal() != nil || text == "" || reason == "" || len(p.Proposals) >= 100 || len(reason) > 8000 || utf8.RuneCountInString(reason) > 2000 {
		return ErrInvalid
	}
	switch c.Ability {
	case "end_game":
	case "review", "rule_amendment":
		// A public clarification annotates the record, never overrides abilities
		// or evaluates hidden facts supplied in free text.
	case "retry":
		if !p.Paused {
			return ErrInvalid
		}
	case "cancel":
		if s.Pending == nil {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	q := Proposal{ID: rand.Text(), Kind: c.Ability, Text: text, Reason: reason, Status: "pending", Eligible: []string{}, Votes: map[string]bool{}, StartedAt: now.UTC().Format(time.RFC3339Nano), ExpiresAt: now.Add(time.Minute).UTC().Format(time.RFC3339Nano)}
	for _, player := range s.Players {
		eligible := player.PublicAlive
		if q.Kind == "end_game" {
			eligible = slices.Contains(c.Present, player.ID)
		}
		if player.ID != id && player.Role != "" && eligible && !player.Exiled {
			q.Eligible = append(q.Eligible, player.ID)
		}
	}
	q.Threshold = (len(q.Eligible) + 1) / 2
	if q.Kind == "end_game" {
		q.Threshold = len(q.Eligible)/2 + 1
	}
	var pending *PublicAction
	if s.Pending != nil {
		copy := *s.Pending
		pending = &copy
	}
	p.Correction = &Correction{ProposalID: q.ID, ProposerID: id, Phase: s.Phase, Day: s.Day, NightIndex: s.NightIndex, Pending: pending, WasPaused: p.Paused}
	p.Paused = true
	p.Proposals = append(p.Proposals, q)
	if q.Kind == "end_game" {
		text += " Причина: " + reason
	}
	s.event("correction_proposed", id, "", text)
	if len(q.Eligible) == 0 {
		s.finishCorrection(&p.Proposals[len(p.Proposals)-1], "rejected", "Нет допущенных голосующих.")
	}
	return nil
}

func (s *State) voteCorrection(id string, c Command, now time.Time) error {
	q := s.activeProposal()
	if q == nil || c.ProposalID != q.ID || !slices.Contains(q.Eligible, id) {
		return ErrDenied
	}
	deadline, err := time.Parse(time.RFC3339Nano, q.ExpiresAt)
	if err != nil || !now.Before(deadline) {
		return ErrInvalid
	}
	if q.Votes == nil {
		q.Votes = map[string]bool{}
	}
	q.Votes[id] = c.Yes
	yes := 0
	for _, voter := range q.Eligible {
		if q.Votes[voter] {
			yes++
		}
	}
	if q.Threshold <= 0 || yes < q.Threshold {
		if len(q.Votes) == len(q.Eligible) {
			s.finishCorrection(q, "rejected", "Все допущенные участники проголосовали; порог голосов не достигнут.")
		}
		return nil
	}
	// The effect is checked on a separate copy. A failed recheck commits the
	// ballot result and a generic failure, without partial effects or secrets.
	data, err := json.Marshal(s)
	if err != nil {
		return err
	}
	var next State
	if err = json.Unmarshal(data, &next); err != nil {
		return err
	}
	nextQ := next.activeProposal()
	if err = next.applyCorrection(nextQ); err != nil {
		s.finishCorrection(q, "failed", "Исправление не применено после повторной проверки. Партия остаётся на паузе.")
		s.Program.Paused = true
		return nil
	}
	*s = next
	return nil
}

func (s *State) applyCorrection(q *Proposal) error {
	p, context := s.Program, s.Program.Correction
	if context == nil || context.Phase != s.Phase || context.Day != s.Day || context.NightIndex != s.NightIndex || !reflect.DeepEqual(context.Pending, s.Pending) || s.Winner != "" {
		return ErrInvalid
	}
	// Close voting before reusing the existing command policy.
	kind := q.Kind
	message := "Предложение принято. Исправление применено."
	switch kind {
	case "retry":
		message = "Предложение принято. Повтор шага разрешён."
	case "end_game":
		message = "Партия прервана по решению стола."
	}
	s.finishCorrection(q, "accepted", message)
	switch kind {
	case "end_game":
		s.InterruptedReason = q.Reason
		s.finishWithoutWinner()
	case "review", "rule_amendment":
		s.event("correction", p.ModeratorID, "", q.Text)
	case "cancel":
		if s.Pending == nil {
			return ErrInvalid
		}
		s.event("correction", p.ModeratorID, s.Pending.TargetID, "По голосованию отменена неразрешённая публичная заявка. Исходная запись и ограничения номинаций сохранены.")
		s.Pending = nil
	case "retry":
		p.Paused = true
		if err := s.programCommand(p.ModeratorID, Command{Kind: "retry_step"}); err != nil {
			return err
		}
	default:
		return ErrInvalid
	}
	return nil
}

func (s *State) finishCorrection(q *Proposal, status, text string) {
	p := s.Program
	q.Status = status
	actor := p.ModeratorID
	if p.Correction != nil {
		p.Paused = p.Correction.WasPaused || p.Unresolved
		if p.Correction.ProposerID != "" {
			actor = p.Correction.ProposerID
		}
	}
	p.Correction = nil
	s.event("correction_"+status, actor, "", text)
}

// ExpireCorrection is called under the same room transaction as player commands.
// The persisted deadline survives disconnects and process restarts.
func ExpireCorrection(s *State, now time.Time) bool {
	if s == nil {
		return false
	}
	q := s.activeProposal()
	if q == nil {
		return false
	}
	deadline, err := time.Parse(time.RFC3339Nano, q.ExpiresAt)
	if err == nil && now.Before(deadline) {
		return false
	}
	s.finishCorrection(q, "rejected", "За 60 секунд порог голосов не достигнут.")
	s.syncProgramWindow(now)
	s.syncCandidateWindow(now)
	s.expansionPauseContest(s.RecoveryPaused || s.Program.Paused, now)
	return true
}
