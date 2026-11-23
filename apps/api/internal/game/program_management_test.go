package game

import (
	"errors"
	"reflect"
	"testing"
	"time"
)

func TestProgramInterruptedDuringRecoveryAndDeal(t *testing.T) {
	s := correctionFixture(t)
	s.EnableRoleDeal()
	s.StartProgramTiming(correctionTime)
	s.RecoveryPaused = true
	s.Players[1].Alive, s.Players[1].PublicAlive = false, false
	s.Players[3].Exiled = true
	proposal := Command{Kind: "propose", Ability: "end_game", Reason: "  Потеряна связь с участниками.  ", Present: []string{"0", "1", "2", "2", "3", "spectator"}}
	if err := ApplyProgramAt(s, "1", proposal, correctionTime); !errors.Is(err, ErrDenied) {
		t.Fatalf("Игрок без полномочий смог предложить завершение: %v", err)
	}
	correctionOK(t, s, "0", proposal, correctionTime)
	q := s.activeProposal()
	if q == nil || !reflect.DeepEqual(q.Eligible, []string{"1", "2"}) || q.Threshold != 2 {
		t.Fatalf("Неверный состав голосующих: %+v", q)
	}
	vote := Command{Kind: "proposal_vote", ProposalID: q.ID, Yes: true}
	if err := ApplyProgramAt(s, "4", vote, correctionTime); !errors.Is(err, ErrDenied) {
		t.Fatalf("Игрок вне списка смог проголосовать: %v", err)
	}
	correctionOK(t, s, "1", vote, correctionTime)
	if !s.RecoveryPaused || !s.Program.Paused || s.activeProposal() == nil {
		t.Fatal("После первого голоса игра должна ждать большинства")
	}
	correctionOK(t, s, "0", Command{Kind: "moderator_leave", Present: []string{"0", "2"}}, correctionTime)
	correctionOK(t, s, "2", vote, correctionTime)
	v := Project(s, "2", true)
	if v.Phase != "finished" || v.Winner != "" || v.InterruptedReason != "Потеряна связь с участниками." ||
		v.Result != nil || v.Grimoire != nil || v.Self != nil || v.RecoveryPaused || v.Arbitration.Paused {
		t.Fatalf("Неверный итог прерванной раздачи: %+v", v)
	}
	if AdvanceProgramTimer(s, correctionTime.Add(time.Hour)) || ExpireCorrection(s, correctionTime.Add(time.Hour)) {
		t.Fatal("Таймер изменил уже прерванную партию")
	}
}

func TestProgramEndVoteTimeoutPreservesExistingPause(t *testing.T) {
	s := correctionFixture(t)
	s.StartProgramTiming(correctionTime)
	pauseTime := correctionTime.Add(time.Minute)
	correctionOK(t, s, "0", Command{Kind: "pause"}, pauseTime)
	correctionOK(t, s, "0", Command{Kind: "propose", Ability: "end_game", Reason: "Требуется решение стола.", Present: []string{"0", "1", "2"}}, pauseTime)
	if !ExpireCorrection(s, pauseTime.Add(time.Minute)) || !s.Program.Paused ||
		!s.Program.Timing.Window.PausedAt.Equal(pauseTime) || s.Phase != "day" ||
		s.Program.Proposals[0].Status != "rejected" {
		t.Fatal("Отклонение предложения должно сохранить исходную паузу и обсуждение")
	}
}

func TestProgramTimerSettingsApplyToDiscussionAndFutureNightTurns(t *testing.T) {
	s := correctionFixture(t)
	s.StartProgramTiming(correctionTime)
	now := correctionTime.Add(2 * time.Minute)
	cmd := Command{Kind: "program_timer", Durations: &ProgramDurations{DiscussionMinutes: 20, NightTurnSeconds: 30}}
	if err := ApplyProgramAt(s, "1", cmd, now); !errors.Is(err, ErrDenied) {
		t.Fatalf("Настройки доступны только модератору: %v", err)
	}
	correctionOK(t, s, "0", Command{Kind: "pause"}, now)
	correctionOK(t, s, "0", cmd, now)
	correctionOK(t, s, "0", Command{Kind: "program_timer", Durations: &ProgramDurations{DiscussionMinutes: 15, NightTurnSeconds: 30}}, now)
	correctionOK(t, s, "0", cmd, now)
	correctionOK(t, s, "0", Command{Kind: "resume"}, now.Add(time.Minute))
	if expiresAt := s.Program.Timing.Window.ExpiresAt; !expiresAt.Equal(correctionTime.Add(21 * time.Minute)) {
		t.Fatalf("Продление применилось повторно или потеряло время паузы: %v", expiresAt)
	}

	s = fixture(t, "imp", "poisoner", "fortuneteller", "chef", "mayor")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	attachProgram(s)
	s.StartProgramTiming(correctionTime)
	correctionOK(t, s, "0", cmd, correctionTime.Add(time.Second))
	w := s.Program.Timing.Window
	if w.ExpiresAt.Sub(correctionTime) != 15*time.Second || Project(s, "0", false).Arbitration.Timer != nil {
		t.Fatalf("Чужое открытое ночное окно изменилось или раскрылось: %+v", w)
	}
	correctionOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"3"}}, correctionTime.Add(2*time.Second))
	w = s.Program.Timing.Window
	if w.PlayerID != "2" || w.ExpiresAt.Sub(correctionTime) != 32*time.Second {
		t.Fatalf("Следующий ночной ход не получил новый срок: %+v", w)
	}
}
