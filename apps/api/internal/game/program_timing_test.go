package game

import (
	"errors"
	"testing"
	"time"
)

func TestProgramClockNightPrivacyAndRetry(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "slayer")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	attachProgram(s)
	now := time.Now()
	s.EnableRoleDeal()
	s.StartProgramTiming(now)
	if s.Program.Timing.Window != nil {
		t.Fatal("Таймер начался до выбора карт")
	}
	for i, p := range s.Players {
		if err := ApplyProgramAt(s, p.ID, Command{Kind: "take_card", Number: i}, now); err != nil {
			t.Fatal(err)
		}
	}
	order := Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"3"}}
	if err := ApplyProgramAt(s, "1", order, now); !errors.Is(err, ErrInvalid) {
		t.Fatal("Игрок отправил выбор вне своего окна", err)
	}
	for i, p := range s.Players {
		window := s.Program.Timing.Window
		if window.playerID() != p.ID || window.ExpiresAt.Sub(now) != 15*time.Second {
			t.Fatal("Игроку не выделено полное окно", window)
		}
		if AdvanceProgramTimer(s, now.Add(14*time.Second)) {
			t.Fatal("Таймер завершился досрочно")
		}
		now = window.ExpiresAt
		if i == 1 {
			if err := ApplyProgramAt(s, p.ID, order, now); !errors.Is(err, ErrInvalid) {
				t.Fatal("Выбор принят после окончания окна", err)
			}
		}
		if !AdvanceProgramTimer(s, now) {
			t.Fatal("Таймер не перешёл к следующему окну")
		}
		if i != 4 && s.Program.Paused {
			t.Fatal("Пауза раскрыла пропуск до завершения круга")
		}
	}
	if !s.Program.Paused || !s.Program.BlockedStep || s.Program.Timing.Window.playerID() != "" {
		t.Fatal("Пропущенный обязательный выбор не остановил рассвет")
	}
	if err := ApplyProgramAt(s, "1", order, now); err != nil {
		t.Fatal(err)
	}
	if s.Phase != "day" || s.Program.Paused || !s.player("3").Poisoned {
		t.Fatal("Исправленная заявка не разрешилась автоматически")
	}
	window := s.Program.Timing.Window
	if window.Kind != "discussion" || window.ExpiresAt.Sub(now) != 15*time.Minute {
		t.Fatal("Неверная длительность обсуждения", window)
	}
}

func TestProgramDiscussionVoteAndImmediateAbility(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "slayer")
	s.Phase = "day"
	s.CandidateVoting = true
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	s.player("2").Alive, s.player("2").PublicAlive = false, false
	vote := Command{Kind: "end_day_vote", Yes: true}
	if err := ApplyProgramAt(s, "2", vote, now); !errors.Is(err, ErrInvalid) {
		t.Fatal("Мёртвый игрок проголосовал за закрытие обсуждения", err)
	}
	for _, id := range []string{"0", "1", "1"} {
		if err := ApplyProgramAt(s, id, vote, now); err != nil || s.Phase != "day" {
			t.Fatal("Равенство или повтор голоса завершили обсуждение", err)
		}
	}
	if err := ApplyProgramAt(s, "3", vote, now); err != nil || s.Phase != "nominations" ||
		s.Program.Timing.Window.ExpiresAt.Sub(now) != time.Minute {
		t.Fatal("Большинство не открыло номинации", err)
	}
	if err := ApplyProgramAt(s, "4", Command{Kind: "slayer", TargetID: "0"}, now); err != nil ||
		s.Pending != nil || s.Winner != "good" {
		t.Fatal("Выстрел не разрешился без модератора", err)
	}
}

func TestProgramDiscussionTimerPreservesRemainingAfterPause(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "slayer")
	s.Phase = "day"
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if err := ApplyProgramAt(s, "0", Command{Kind: "pause"}, now.Add(5*time.Minute)); err != nil {
		t.Fatal(err)
	}
	resumeAt := now.Add(time.Hour)
	if AdvanceProgramTimer(s, resumeAt) {
		t.Fatal("Пауза не остановила таймер")
	}
	s = programCopy(s)
	if err := ApplyProgramAt(s, "0", Command{Kind: "resume"}, resumeAt); err != nil {
		t.Fatal(err)
	}
	deadline := resumeAt.Add(10 * time.Minute)
	if !s.Program.Timing.Window.ExpiresAt.Equal(deadline) ||
		!AdvanceProgramTimer(s, deadline) || s.Phase != "nominations" {
		t.Fatal("Обсуждение не сохранило оставшееся время после паузы")
	}
}
