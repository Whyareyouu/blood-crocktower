package game

import "time"

// PauseForRecovery не продвигает фазу и не меняет роли, готовность, решения
// и сроки. Это политика приложения из этапа 8, а не способность персонажа.
func PauseForRecovery(s *State) bool {
	if s == nil || s.Winner != "" || s.RecoveryPaused {
		return false
	}
	s.RecoveryPaused = true
	now := time.Now()
	s.expansionPauseContest(true, now)
	s.syncCandidateWindow(now)
	s.syncStoryteller(now, s.Phase, s.Day)
	if s.Program != nil {
		s.syncProgramWindow(now)
	}
	s.event("recovery_pause", "", "", "Партия восстановлена после перезапуска сервера и ожидает возобновления ведущим.")
	return true
}

func resumeRecovery(s *State, actorID string, allowed bool, c Command) error {
	if !allowed {
		return ErrDenied
	}
	if c.Kind != "resume" {
		return ErrInvalid
	}
	s.RecoveryPaused = false
	s.expansionPauseContest(s.StorytellerPaused() || s.Program != nil && s.Program.Paused, time.Now())
	s.event("recovery_resume", actorID, "", "Ведущий возобновил восстановленную партию. Сохранённые действия не исполнялись повторно.")
	return nil
}
