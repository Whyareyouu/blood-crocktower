package game

import "time"

// FinishDevGame closes a test game without declaring a winner or revealing roles.
// The room policy authorizes the command before calling the engine.
func FinishDevGame(s *State) error {
	if s == nil || s.Phase == "finished" || s.Winner != "" {
		return ErrInvalid
	}
	if q := s.activeProposal(); q != nil {
		s.finishCorrection(q, "rejected", "Голосование закрыто при завершении тестовой партии.")
	}
	s.finishWithoutWinner()
	s.event("dev_finish_game", "", "", "Тестовая партия завершена принудительно.")
	return nil
}

func (s *State) finishWithoutWinner() {
	s.Phase = "finished"
	s.RecoveryPaused = false
	s.Pending, s.Ballot, s.CandidateWindow = nil, nil, nil
	s.Contest = nil
	if s.Program != nil {
		s.Program.Paused, s.Program.Unresolved, s.Program.BlockedStep = false, false, false
		s.Program.Timing = nil
	}
}

// SkipDevPhase advances the test clock without resolving outstanding player
// choices. Authorization is enforced by the room policy before calling it.
func SkipDevPhase(s *State, kind string, now time.Time) error {
	if s == nil || s.Winner != "" || s.extraPending() ||
		(s.Deal != nil && s.Deal.TurnID != "") {
		return ErrInvalid
	}
	switch kind {
	case "dev_skip_day":
		if !s.isDay() && s.Phase != "dusk" {
			return ErrInvalid
		}
		s.Pending, s.Ballot = nil, nil
		s.discardDayAbilityChoices()
		if s.BMR != nil {
			s.bmrRolloverDay()
		}
		s.beginNight()
	case "dev_skip_night":
		if !s.isNight() && s.Phase != "dawn" {
			return ErrInvalid
		}
		s.NightIndex = len(s.NightQueue)
		if s.SNV != nil {
			for id, role := range s.SNV.Reactions {
				if role == "barber" || role == "sweetheart" || role == "sage" {
					delete(s.SNV.Reactions, id)
					delete(s.SNV.DeathImpaired, id)
				}
			}
			s.SNV.ArbitraryNight = 0
		}
		if s.isNight() {
			s.beginDawn()
		}
		if s.Winner == "" {
			s.beginDay()
		}
	default:
		return ErrInvalid
	}

	if q := s.activeProposal(); q != nil {
		s.finishCorrection(q, "rejected", "Голосование закрыто при принудительном завершении фазы.")
	}
	s.RecoveryPaused = false
	if p := s.Program; p != nil {
		p.Paused, p.Unresolved, p.BlockedStep = false, false, false
		clear(p.Clarifications)
		clear(p.Ready)
		clear(p.Orders)
		clear(p.Consents)
		if p.Timing != nil {
			p.Timing.Window, p.Timing.Interrupted = nil, nil
			clear(p.Timing.DayVotes)
			s.settleTimedProgram(Command{}, now)
		}
	}
	s.syncCandidateWindow(now)
	return nil
}
