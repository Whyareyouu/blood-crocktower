package game

import (
	"errors"
	"slices"
	"testing"
	"time"
)

func TestProgramClockNightPrivacyAndPass(t *testing.T) {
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
	if observer := Project(s, "0", false); observer.NightTurnSeat != 2 || observer.Arbitration.Timer != nil || observer.Self.NightAction != nil {
		t.Fatal("Участнику положен номер места, но не чужая способность или таймер")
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
	if !AdvanceProgramTimer(s, now) || s.Phase != "day" || s.Program.Paused || !s.healthy(s.player("3")) {
		t.Fatal("Пропущенный ход должен завершиться без отравления или остановки")
	}
	window = s.Program.Timing.Window
	if window.Kind != "discussion" || window.ExpiresAt.Sub(now) != 15*time.Minute {
		t.Fatal("Неверная длительность обсуждения", window)
	}
}

func TestProgramDrunkPoisonerRestoresSoldierProtection(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "courtier", "soldier", "chef")
	s.Phase, s.Day = "night", 2
	s.NightQueue = []NightStep{{"1", "poisoner"}, {"2", "courtier"}, {"0", "imp"}}
	attachProgram(s)
	s.StartProgramTiming(time.Now())
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"3"}})
	if s.healthy(s.player("3")) || !s.grimoirePlayerSnapshot()[3].Poisoned {
		t.Fatal("Солдат не был отравлен")
	}
	s = programCopy(s)
	programOK(t, s, "2", Command{Kind: "night_choice", Ability: "courtier", Role: "poisoner"})
	if s.healthy(s.player("1")) || !s.healthy(s.player("3")) || s.grimoirePlayerSnapshot()[3].Poisoned {
		t.Fatal("Опьянение Отравителя не приостановило его яд")
	}
	programOK(t, s, "0", Command{Kind: "night_choice", Ability: "imp", Targets: []string{"3"}})
	if !s.player("3").Alive {
		t.Fatal("Атака не учла восстановленную защиту Солдата")
	}
}

func TestProgramMonkProtectionFollowsSource(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "monk", "chef", "empath")
	s.Phase, s.Day = "night", 2
	s.NightQueue = []NightStep{{"2", "monk"}, {"1", "poisoner"}, {"0", "imp"}}
	attachProgram(s)
	s.StartProgramTiming(time.Now())
	programOK(t, s, "2", Command{Kind: "night_choice", Ability: "monk", Targets: []string{"3"}})
	if !s.protectedFromDemon(s.player("3")) || !s.grimoirePlayerSnapshot()[3].Protected {
		t.Fatal("Монах не защитил выбранного игрока")
	}

	t.Run("отравление после защиты", func(t *testing.T) {
		s := programCopy(s)
		programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"2"}})
		if s.protectedFromDemon(s.player("3")) || s.grimoirePlayerSnapshot()[3].Protected {
			t.Fatal("Защита сохранилась после отравления Монаха")
		}
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "imp", Targets: []string{"3"}})
		if s.player("3").Alive {
			t.Fatal("Защита отравленного Монаха остановила атаку")
		}
	})

	t.Run("возврат защиты до рассвета", func(t *testing.T) {
		s := programCopy(s)
		s.bmrEffect(s.player("0"), "2", "drunk", s.Day)
		if s.protectedFromDemon(s.player("3")) {
			t.Fatal("Защита сохранилась после опьянения Монаха")
		}
		s.clearBMRSourceEffects("0", "drunk")
		if !s.protectedFromDemon(s.player("3")) {
			t.Fatal("Защита не вернулась после отрезвления Монаха")
		}
		programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"4"}})
		programOK(t, s, "0", Command{Kind: "night_choice", Ability: "imp", Targets: []string{"3"}})
		if !s.player("3").Alive || s.Phase != "day" || s.bmrHas(s.player("3"), monkProtectionKind) {
			t.Fatal("Защита не остановила атаку или сохранилась после рассвета")
		}
	})

	t.Run("смерть источника", func(t *testing.T) {
		s := programCopy(s)
		if err := s.kill(s.player("2"), "assassin", false, ""); err != nil {
			t.Fatal(err)
		}
		s.bmrRevive(s.player("2"))
		if s.protectedFromDemon(s.player("3")) {
			t.Fatal("Воскрешение вернуло прежнюю защиту")
		}
	})

	t.Run("смена роли источника", func(t *testing.T) {
		s := programCopy(s)
		s.snvChange(s.player("2"), "soldier")
		s.snvChange(s.player("2"), "monk")
		if s.protectedFromDemon(s.player("3")) {
			t.Fatal("Возвращение роли восстановило прежнюю защиту")
		}
	})
}

func TestProgramPoisonerPoisonResumesOnlyBeforeDusk(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "soldier", "chef", "empath")
	s.Phase, s.Day = "night", 2
	s.NightQueue = []NightStep{{"1", "poisoner"}, {"0", "imp"}}
	attachProgram(s)
	s.StartProgramTiming(time.Now())
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"2"}})
	s.bmrEffect(s.player("0"), "1", "poison", s.Day)
	if !s.healthy(s.player("2")) {
		t.Fatal("Яд остался после отравления Отравителя")
	}
	s = programCopy(s)
	bmr := s.bmr()
	bmr.Effects = slices.DeleteFunc(bmr.Effects, func(e BMREffect) bool { return e.Kind == "poison" })
	if !s.healthy(s.player("1")) || s.healthy(s.player("2")) {
		t.Fatal("Яд не вернулся после выздоровления Отравителя")
	}
	s.bmrEffect(s.player("0"), "1", "drunk", s.Day)
	if err := s.bmrDusk(); err != nil {
		t.Fatal(err)
	}
	if !s.healthy(s.player("1")) || !s.healthy(s.player("2")) {
		t.Fatal("Истёкший яд вернулся на закате")
	}
}

func TestProgramPoisonEndsOnDeathOrCharacterChange(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "soldier", "chef", "empath")
	s.Phase, s.Day = "night", 2
	s.NightQueue = []NightStep{{"1", "poisoner"}, {"0", "imp"}}
	attachProgram(s)
	s.StartProgramTiming(time.Now())
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"2"}})

	t.Run("смерть", func(t *testing.T) {
		s := programCopy(s)
		if err := s.kill(s.player("1"), "assassin", false, ""); err != nil {
			t.Fatal(err)
		}
		if s.player("1").Alive || !s.healthy(s.player("2")) {
			t.Fatal("Смерть Отравителя не сняла яд")
		}
		s.bmrRevive(s.player("1"))
		if !s.healthy(s.player("2")) {
			t.Fatal("Воскрешение вернуло прежний яд")
		}
	})
	t.Run("смена роли", func(t *testing.T) {
		s := programCopy(s)
		s.snvChange(s.player("1"), "spy")
		if !s.healthy(s.player("2")) {
			t.Fatal("Смена роли Отравителя не сняла яд")
		}
		s.snvChange(s.player("1"), "poisoner")
		if !s.healthy(s.player("2")) {
			t.Fatal("Возвращение роли восстановило прежний яд")
		}
	})
}

func TestProgramImpNightChoiceAndSuccession(t *testing.T) {
	for _, target := range []string{"0", "3", "4"} {
		s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "slayer")
		s.Phase, s.Day = "night", 2
		s.NightQueue = []NightStep{{"0", "imp"}, {"2", "fortuneteller"}}
		attachProgram(s)
		now := time.Now()
		s.StartProgramTiming(now)
		if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "imp", Targets: []string{target}}, now); err != nil {
			t.Fatal(err)
		}
		if s.player(target).Alive != (target == "3") || !s.player(target).PublicAlive {
			t.Fatal("Удар Беса должен учесть защиту, а смерть объявляется на рассвете")
		}
		successor := Project(s, "1", false)
		if target == "0" {
			info := successor.Self.Information
			if successor.Self.Role != "imp" || len(info) != 1 || info[0].Role != "role_change" || info[0].LearnedRole != "imp" {
				t.Fatal("Преемник не получил новую роль и личное сообщение")
			}
		}
		other := Project(s, "2", false)
		if len(other.Self.Information) != 0 || other.Grimoire != nil || other.NightTurnSeat != 3 {
			t.Fatal("Следующий игрок должен увидеть номер хода без сведений о смерти или превращении")
		}
		if !AdvanceProgramTimer(s, now.Add(programNightTurn)) || s.Phase != "day" {
			t.Fatal("Ночь не завершилась после пропуска")
		}
		if s.player(target).PublicAlive != (target == "3") {
			t.Fatal("Публичное состояние не обновилось на рассвете")
		}
	}
}

func TestProgramPoTimeoutDoesNotChargeOrKill(t *testing.T) {
	s := bmrFixture()
	s.NightQueue = []NightStep{{"7", "po"}}
	s.bmr()
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if !AdvanceProgramTimer(s, now.Add(programNightTurn)) || s.Phase != "day" || s.BMR.PoCharged["7"] {
		t.Fatal("Пропущенный ход По не должен задерживать рассвет или заряжать способность")
	}
	for _, player := range s.Players {
		if !player.Alive {
			t.Fatal("При пропуске хода По произошла смерть")
		}
	}
}

func TestProgramFortuneTellerAfterImpAttack(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "slayer")
	s.Phase, s.Day = "dusk", 1
	s.beginNight()
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if !AdvanceProgramTimer(s, now.Add(programNightTurn)) {
		t.Fatal("Не пропущен ход Отравителя")
	}
	now = now.Add(programNightTurn)
	if err := ApplyProgramAt(s, "0", Command{Kind: "night_choice", Ability: "imp", Targets: []string{"4"}}, now); err != nil {
		t.Fatal(err)
	}
	night := Project(s, "2", false)
	if night.Phase != "night" || !night.Players[4].Alive || s.player("4").Alive || len(night.History) != 0 {
		t.Fatal("Атака Беса должна примениться сразу и оставаться закрытой до дня")
	}

	choice := Command{Kind: "night_choice", Ability: "fortuneteller", Targets: []string{"4", "3"}}
	if err := ApplyProgramAt(s, "2", choice, now); err != nil {
		t.Fatal(err)
	}
	day := Project(s, "2", false)
	if day.Phase != "day" || day.Players[4].Alive || !day.Players[3].Alive ||
		len(day.History) != 1 || day.History[0].Kind != "death" || day.History[0].PlayerID != "4" {
		t.Fatalf("Днём должна объявиться только смерть от предшествующей атаки Беса: %+v", day.History)
	}
	info := day.Self.Information
	if len(info) != 1 || info[0].Role != choice.Ability || !slices.Equal(info[0].Targets, choice.Targets) ||
		info[0].Yes == nil || *info[0].Yes {
		t.Fatalf("Гадалка должна получить ответ «нет» для двух переданных целей: %+v", info)
	}
}

func TestNightLifeChangesPublishOnDay(t *testing.T) {
	s := bmrFixture("professor", "pacifist", "chambermaid")
	s.NightQueue = []NightStep{{"7", "po"}, {"0", "professor"}}
	s.player("1").Alive, s.player("1").PublicAlive, s.player("1").GhostVote = false, false, false
	applyOK(t, s, "st", true, Command{Kind: "night_resolve", Targets: []string{"2"}})
	applyOK(t, s, "0", false, Command{Kind: "night_choice", Ability: "professor", Targets: []string{"1"}})
	applyOK(t, s, "st", true, Command{Kind: "night_resolve"})
	if !s.player("1").Alive || s.player("2").Alive {
		t.Fatal("Движок должен учитывать смерть и воскрешение сразу")
	}
	s = programCopy(s)
	for _, phase := range []string{"night", "dawn"} {
		for _, viewer := range []string{"1", "2", ""} {
			view := Project(s, viewer, false)
			if view.Phase != phase || view.Players[1].Alive || view.Players[1].GhostVote ||
				!view.Players[2].Alive || len(view.History) != 0 {
				t.Fatalf("Изменения жизни раскрылись в фазе %s для %q: %+v %+v", phase, viewer, view.Players, view.History)
			}
		}
		applyOK(t, s, "st", true, Command{Kind: "advance"})
	}
	view := Project(s, "2", false)
	want := []PublicEvent{{Kind: "death", PlayerID: "2", Day: 2}, {Kind: "resurrection", PlayerID: "1", Day: 2}}
	if view.Phase != "day" || !view.Players[1].Alive || !view.Players[1].GhostVote ||
		view.Players[2].Alive || !slices.Equal(view.History, want) {
		t.Fatalf("В начале дня должны быть объявлены смерть и воскрешение: %+v %+v", view.Players, view.History)
	}
}

func TestDevPhaseSkipsPendingEffectsAndShowsNightDeaths(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "fortuneteller", "soldier", "slayer")
	s.Phase, s.Day = "voting", 1
	s.BlockID = "3"
	s.Ballot = &Ballot{NomineeID: "3"}
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if err := SkipDevPhase(s, "dev_skip_day", now); err != nil || s.Phase != "night" || s.Day != 2 ||
		s.Ballot != nil || s.BlockID != "" || !s.player("3").Alive {
		t.Fatal("Пропуск дня должен отменить незавершённое голосование и казнь", err)
	}
	if err := s.kill(s.player("4"), "demon", false, ""); err != nil || !s.player("4").PublicAlive {
		t.Fatal("Смерть должна оставаться скрытой до рассвета", err)
	}
	if err := SkipDevPhase(s, "dev_skip_night", now); err != nil || s.Phase != "day" ||
		s.player("4").PublicAlive || s.Program.Timing.Window.Kind != "discussion" {
		t.Fatal("Пропуск ночи должен объявить произошедшие смерти и запустить обсуждение", err)
	}
}

func TestDeadPlayerCannotSubmitDayAbilityButKeepsDeathReaction(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "slayer")
	s.Phase = "day"
	s.player("4").Alive, s.player("4").PublicAlive = false, false
	shot := Command{Kind: "slayer", TargetID: "0"}
	if err := Apply(s, "4", false, shot); !errors.Is(err, ErrInvalid) || s.Pending != nil {
		t.Fatal("Мёртвый игрок заявил Выстрел в ручной партии", err)
	}
	attachProgram(s)
	if err := ApplyProgram(s, "4", shot); !errors.Is(err, ErrInvalid) || s.Pending != nil {
		t.Fatal("Мёртвый игрок заявил Выстрел в программной партии", err)
	}

	b := bmrFixture("moonchild")
	b.Phase = "day"
	b.player("0").Alive, b.player("0").PublicAlive = false, false
	b.bmr().MoonchildPending["0"] = true
	attachProgram(b)
	if err := ApplyProgram(b, "0", Command{Kind: "moonchild", TargetID: "1"}); err != nil || b.BMR.Moonchild["0"] != "1" {
		t.Fatal("Законный посмертный выбор Дитя луны недоступен", err)
	}
}

func TestProgramDeathChoicesRemainOpenThroughNominations(t *testing.T) {
	for _, submits := range []bool{false, true} {
		s := snvFixture("fanggu", "witch", "klutz", "sage", "artist")
		s.Phase = "day"
		attachProgram(s)
		now := time.Now()
		s.StartProgramTiming(now)
		if err := s.kill(s.player("2"), "ability", false, ""); err != nil {
			t.Fatal(err)
		}
		timing := s.Program.Timing
		if !AdvanceProgramTimer(s, timing.Window.ExpiresAt) || s.Phase != "nominations" ||
			Project(s, "2", false).Self.DayAbility != "klutz" {
			t.Fatal("Олух должен сохранить посмертный выбор во время номинаций")
		}
		if submits {
			choice := Command{Kind: "reaction_choice", Ability: "klutz", Targets: []string{"3"}}
			if err := ApplyProgramAt(s, "2", choice, timing.Window.ExpiresAt.Add(-time.Second)); err != nil ||
				s.SNV.Reactions["2"] != "" || Project(s, "2", false).Self.DayAbility != "" {
				t.Fatal("Посмертный выбор должен примениться один раз", err)
			}
			timing = s.Program.Timing
		}
		if !AdvanceProgramTimer(s, timing.Window.ExpiresAt) || s.Phase != "night" ||
			s.SNV.Reactions["2"] != "" || s.Program.Paused || s.Winner != "" {
			t.Fatal("После закрытия дня незавершённый выбор должен быть пропущен без эффекта")
		}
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
	if err := ApplyProgramAt(s, "1", Command{Kind: "nominate", TargetID: "3"}, now); err != nil ||
		s.Phase != "day" || s.Pending != nil || len(s.Nominees) != 1 {
		t.Fatal("Номинация не сохранилась во время обсуждения", err)
	}
	for _, id := range []string{"0", "1", "1"} {
		if err := ApplyProgramAt(s, id, vote, now); err != nil || s.Phase != "day" {
			t.Fatal("Равенство или повтор голоса завершили обсуждение", err)
		}
	}
	if err := ApplyProgramAt(s, "3", vote, now); err != nil || s.Phase != "vote_preparation" ||
		s.CandidateWindow == nil || s.CandidateWindow.ExpiresAt.Sub(now) != 5*time.Second {
		t.Fatal("Большинство не запустило отсчёт до голосования", err)
	}
	expireCandidateWindow(t, s)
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
