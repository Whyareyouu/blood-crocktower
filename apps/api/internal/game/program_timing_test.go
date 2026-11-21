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
	window := s.Program.Timing.Window
	if window.PlayerID != "1" || window.ExpiresAt.Sub(now) != 15*time.Second {
		t.Fatal("Не открыто окно Отравителя", window)
	}
	if observer := Project(s, "0", false); observer.Arbitration.Timer != nil || observer.Self.NightAction != nil {
		t.Fatal("Чужой ночной ход попал в проекцию")
	}
	if owner := Project(s, "1", false); owner.Self.NightAction == nil || owner.Self.NightAction.Ability != "poisoner" {
		t.Fatal("Отравителю недоступен его ход")
	}
	if err := ApplyProgramAt(s, "0", order, now); !errors.Is(err, ErrInvalid) {
		t.Fatal("Игрок использовал способность вне своего хода", err)
	}
	if err := ApplyProgramAt(s, "1", Command{Kind: "night_choice", Ability: "monk", Targets: order.Targets}, now); !errors.Is(err, ErrDenied) {
		t.Fatal("Игрок использовал чужую способность", err)
	}
	if AdvanceProgramTimer(s, now.Add(14*time.Second)) {
		t.Fatal("Таймер завершился досрочно")
	}
	now = window.ExpiresAt
	if err := ApplyProgramAt(s, "1", order, now); !errors.Is(err, ErrInvalid) {
		t.Fatal("Выбор принят после окончания окна", err)
	}
	if !AdvanceProgramTimer(s, now) || !s.Program.Paused || !s.Program.BlockedStep {
		t.Fatal("Пропущенный обязательный выбор не остановил ночь")
	}
	if err := ApplyProgramAt(s, "0", order, now); !errors.Is(err, ErrInvalid) {
		t.Fatal("Чужой игрок получил повтор пропущенного хода", err)
	}
	if err := ApplyProgramAt(s, "1", order, now); err != nil {
		t.Fatal(err)
	}
	if s.Phase != "day" || s.Program.Paused || !s.player("3").Poisoned {
		t.Fatal("Выбор не применился сразу")
	}
	window = s.Program.Timing.Window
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
	if view := Project(s, "1", false); view.Self.NightAction != nil || view.Self.DayAbility != "" {
		t.Fatal("Ночная способность доступна во время обсуждения")
	}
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

func TestProgramExorcismSkipsDemonChoice(t *testing.T) {
	s := bmrFixture("exorcist")
	s.NightQueue = []NightStep{{"0", "exorcist"}, {"7", "po"}}
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "exorcist", Targets: []string{"7"}}, now); err != nil {
		t.Fatal(err)
	}
	if s.Phase != "day" || s.Program.Paused || s.BMR.PoCharged["7"] {
		t.Fatal("Экзорцист не закрыл ночной ход Демона")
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
