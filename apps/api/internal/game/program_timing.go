package game

import "time"

const (
	programNightTurn   = 15 * time.Second
	programDiscussion  = 15 * time.Minute
	programNominations = time.Minute
	programVoting      = 30 * time.Second
)

type ProgramTiming struct {
	Window      *ProgramWindow  `json:"window,omitempty"`
	Interrupted *ProgramWindow  `json:"interrupted,omitempty"`
	DayVotes    map[string]bool `json:"dayVotes,omitempty"`
}

type ProgramWindow struct {
	Kind      string    `json:"kind"`
	BallotID  string    `json:"ballotId,omitempty"`
	ExpiresAt time.Time `json:"expiresAt"`
	PausedAt  time.Time `json:"pausedAt"`
	PlayerID  string    `json:"playerId,omitempty"`
}

type PhaseTimerView struct {
	Kind      string `json:"kind"`
	ExpiresAt string `json:"expiresAt,omitempty"`
	PlayerID  string `json:"playerId,omitempty"`
}

func (s *State) StartProgramTiming(now time.Time) {
	if s.Program == nil {
		return
	}
	if s.Program.Timing == nil {
		s.Program.Timing = &ProgramTiming{}
	}
	s.settleTimedProgram(Command{}, now)
	s.syncCandidateWindow(now)
}

func (w *ProgramWindow) setPaused(paused bool, now time.Time) {
	if paused && w.PausedAt.IsZero() {
		w.PausedAt = now
	}
	if !paused && !w.PausedAt.IsZero() {
		w.ExpiresAt = w.ExpiresAt.Add(now.Sub(w.PausedAt))
		w.PausedAt = time.Time{}
	}
}

func (s *State) syncProgramWindow(now time.Time) {
	timing := s.Program.Timing
	if timing == nil || (s.Deal != nil && s.Deal.TurnID != "") {
		return
	}
	var kind, ballotID string
	var owner string
	var duration time.Duration
	switch s.Phase {
	case "first_night", "night":
		kind, duration = "night_turn", programNightTurn
		owner, _ = s.currentNightAction()
		if owner == "" && !s.RecoveryPaused {
			return
		}
	case "day":
		kind, duration = "discussion", programDiscussion
	case "nominations":
		kind, duration = "nominations", programNominations
	case "voting":
		if !s.candidateVotingActive() {
			kind, duration = "voting", programVoting
			if s.Ballot != nil {
				ballotID = s.Ballot.Kind + "/" + s.Ballot.NomineeID
			}
		}
	}
	if kind == "" {
		timing.Window, timing.Interrupted = nil, nil
		return
	}
	w := timing.Window
	if w == nil || w.Kind != kind || w.BallotID != ballotID || (owner != "" && w.PlayerID != owner) {
		if s.Ballot != nil && s.Ballot.Kind == "exile" && w != nil {
			w.setPaused(true, now)
			timing.Interrupted = w
		}
		w = timing.Interrupted
		if w == nil || w.Kind != kind {
			w = &ProgramWindow{Kind: kind, BallotID: ballotID, ExpiresAt: now.Add(duration), PlayerID: owner}
		} else {
			timing.Interrupted = nil
		}
		timing.Window = w
		if kind == "night_turn" || kind == "nominations" {
			timing.DayVotes = nil
		}
	}
	w.setPaused(s.Program.Paused || s.RecoveryPaused, now)
}

func (s *State) nightInputOpen(id string, now time.Time) bool {
	w := s.Program.Timing.Window
	player := s.player(id)
	if !s.isNight() || w == nil || w.Kind != "night_turn" || w.PlayerID != id || player == nil || player.Exiled || s.RecoveryPaused || s.activeProposal() != nil {
		return false
	}
	if s.Program.Paused {
		return s.Program.BlockedStep && len(s.Program.Clarifications) == 0
	}
	return now.Before(w.ExpiresAt)
}

func (s *State) endDayVotes() (votes, threshold int) {
	living := 0
	for _, player := range s.Players {
		if player.PublicAlive && !player.Exiled {
			living++
			if s.Program.Timing.DayVotes[player.ID] {
				votes++
			}
		}
	}
	return votes, living/2 + 1
}

func (s *State) voteEndDay(actor *Player, yes bool) error {
	timing := s.Program.Timing
	if timing == nil || s.Phase != "day" || !actor.PublicAlive || actor.Exiled {
		return ErrInvalid
	}
	if timing.DayVotes == nil {
		timing.DayVotes = map[string]bool{}
	}
	timing.DayVotes[actor.ID] = yes
	if votes, threshold := s.endDayVotes(); votes >= threshold {
		if err := s.programAdvance(); err != nil {
			return err
		}
		if s.Phase != "day" {
			s.event("day_end_vote", "", "", "Обсуждение завершено голосованием.")
		}
	}
	return nil
}

func (s *State) resolveProgramPending() {
	var err error
	if s.Pending.Kind == "nomination" {
		err = s.resolveNomination(Command{})
	} else {
		err = s.resolveSlayer(Command{})
	}
	if err != nil {
		s.pauseProgram()
	}
}

func (s *State) settleTimedProgram(c Command, now time.Time) {
	if s.Contest != nil {
		s.expansionPauseContest(s.RecoveryPaused || s.Program.Paused, now)
		return
	}
	if s.Program.Timing == nil || s.RecoveryPaused || (s.Deal != nil && s.Deal.TurnID != "") {
		return
	}
	p := s.Program
	// Older saves could pause when an obligatory choice expired.
	if w := p.Timing.Window; p.Paused && p.BlockedStep && w != nil && w.Kind == "night_turn" &&
		!w.PausedAt.IsZero() && !w.PausedAt.Before(w.ExpiresAt) &&
		len(p.Clarifications) == 0 && s.activeProposal() == nil {
		if owner, _ := s.currentNightAction(); owner != "" && owner == w.PlayerID {
			if err := s.passNightTurn(); err == nil {
				p.Paused, p.Unresolved, p.BlockedStep = false, false, false
			}
		}
	}
	if p.BlockedStep && len(p.Clarifications) == 0 && s.activeProposal() == nil {
		switch c.Kind {
		case "reaction_choice", "moonchild":
			p.Paused, p.Unresolved, p.BlockedStep = false, false, false
			if err := s.programAdvance(); err != nil {
				s.pauseProgram()
			}
		}
	}
	if !s.Program.Paused && s.Winner == "" {
		if s.Pending != nil {
			s.resolveProgramPending()
			s.fabledAfterCommand()
		}
		if !s.Program.Paused && (s.Phase == "execution" || s.Phase == "dusk" || s.Phase == "dawn") {
			if err := s.programAdvance(); err != nil {
				s.pauseProgram()
			}
		}
		w := p.Timing.Window
		if !s.Program.Paused && s.isNight() && (w == nil || w.Kind != "night_turn" || w.PlayerID == "") {
			if err := s.programAdvance(); err != nil {
				s.pauseProgram()
			}
		}
	}
	s.syncProgramWindow(now)
}

// AdvanceProgramTimer runs under the room lock. A late tick still gives the
// next player a full window to act.
func AdvanceProgramTimer(s *State, now time.Time) bool {
	if s != nil && s.Contest != nil {
		if s.RecoveryPaused || !s.Contest.PausedAt.IsZero() || now.Before(s.Contest.ExpiresAt) {
			return false
		}
		phase, day := s.Phase, s.Day
		s.expansionResolveContest()
		s.syncStoryteller(now, phase, day)
		if s.Program != nil {
			s.settleTimedProgram(Command{}, now)
		}
		return true
	}
	if s != nil && s.candidateVotingActive() {
		return AdvanceCandidateTimer(s, now)
	}
	if s == nil || s.Program == nil || s.Program.Timing == nil ||
		s.Program.Paused || s.RecoveryPaused || s.Winner != "" {
		return false
	}
	w := s.Program.Timing.Window
	if w == nil || !w.PausedAt.IsZero() || now.Before(w.ExpiresAt) {
		return false
	}
	s.restoreCandidateDiscussion()
	if w.Kind == "night_turn" {
		owner, _ := s.currentNightAction()
		if w.PlayerID != "" && owner == w.PlayerID {
			if err := s.passNightTurn(); err != nil {
				s.pauseProgram()
			}
		} else {
			s.Program.Timing.Window = nil
		}
	} else if s.Ballot != nil && s.Ballot.Kind == "exile" {
		for s.Ballot != nil && !s.Program.Paused {
			if err := s.programAdvance(); err != nil {
				s.pauseProgram()
			}
		}
	} else if err := s.programAdvance(); err != nil {
		s.pauseProgram()
	}
	s.fabledAfterCommand()
	s.settleTimedProgram(Command{}, now)
	s.syncCandidateWindow(now)
	return true
}

func (s *State) projectProgramTiming(view *ArbitrationView, id string, now time.Time) {
	timing := s.Program.Timing
	if timing == nil {
		return
	}
	view.Timed = true
	view.NightInputOpen = s.nightInputOpen(id, now)
	view.Message = ""
	if view.Paused {
		view.Message = blindPause
	}
	if w := timing.Window; w != nil && (w.Kind != "night_turn" || (w.PlayerID != "" && w.PlayerID == id)) {
		view.Timer = &PhaseTimerView{Kind: w.Kind, PlayerID: w.PlayerID}
		if !view.Paused {
			view.Timer.ExpiresAt = w.ExpiresAt.UTC().Format(time.RFC3339Nano)
		}
	}
	if s.Phase == "day" {
		view.EndDayVotes, view.EndDayThreshold = s.endDayVotes()
		view.EndDayVoted = timing.DayVotes[id]
	}
}
