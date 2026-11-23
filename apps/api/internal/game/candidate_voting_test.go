package game

import (
	"encoding/json"
	"errors"
	"testing"
	"time"
)

func candidateFixture(t *testing.T) *State {
	t.Helper()
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.CandidateVoting = true
	s.Day = 1
	s.Phase = "day"
	return s
}

func nominateCandidate(t *testing.T, s *State, actor, target string) {
	t.Helper()
	applyOK(t, s, actor, false, Command{Kind: "nominate", TargetID: target})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
}

func expireCandidateWindow(t *testing.T, s *State) {
	t.Helper()
	if s.CandidateWindow == nil || !AdvanceCandidateTimer(s, s.CandidateWindow.ExpiresAt) {
		t.Fatal("сервер не перевёл голосование в следующее окно")
	}
}

func TestCandidateRoundOrderVotePersistenceAndTie(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "4")
	if err := Apply(s, "0", false, Command{Kind: "nominate", TargetID: "3"}); !errors.Is(err, ErrInvalid) {
		t.Fatal("принята повторная номинация", err)
	}
	nominateCandidate(t, s, "1", "2")
	if s.Ballot != nil || s.Phase != "day" {
		t.Fatal("сбор кандидатов преждевременно начал голосование")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if view := Project(s, "0", false); view.Phase != "vote_preparation" || view.Ballot != nil ||
		view.VoteTimer == nil || view.VoteTimer.DurationSeconds != 5 {
		t.Fatal("не начался пятисекундный отсчёт")
	}
	expires := s.CandidateWindow.ExpiresAt
	if AdvanceCandidateTimer(s, expires.Add(-time.Nanosecond)) {
		t.Fatal("голосование открылось до окончания отсчёта")
	}
	if err := Apply(s, "2", false, Command{Kind: "nominate", TargetID: "3"}); !errors.Is(err, ErrInvalid) {
		t.Fatal("принята номинация после обсуждения", err)
	}
	if err := Apply(s, "0", false, Command{Kind: "vote", TargetID: "2", Yes: true}); !errors.Is(err, ErrInvalid) {
		t.Fatal("принят голос до начала голосования", err)
	}
	expireCandidateWindow(t, s)
	if s.Ballot.NomineeID != "2" {
		t.Fatal("кандидаты идут не по местам")
	}
	applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "2", Yes: true})
	if got := s.CandidateWindow.ExpiresAt.Sub(expires); got != 5*time.Second {
		t.Fatalf("неверная длина окна кандидата: %s", got)
	}
	if err := ApplyAt(s, "2", false, Command{Kind: "vote", TargetID: "2", Yes: true}, s.CandidateWindow.ExpiresAt); !errors.Is(err, ErrInvalid) {
		t.Fatal("принят голос по истечении срока", err)
	}
	before, _ := json.Marshal(s)
	if Apply(s, "0", false, Command{Kind: "vote", TargetID: "2", Yes: true}) == nil {
		t.Fatal("принят повторный голос")
	}
	if Apply(s, "1", false, Command{Kind: "vote", TargetID: "4", Yes: true}) == nil {
		t.Fatal("принят запоздалый голос чужого окна")
	}
	if Apply(s, "st", false, Command{Kind: "advance"}) == nil {
		t.Fatal("посторонний закрыл окно")
	}
	after, _ := json.Marshal(s)
	if string(before) != string(after) {
		t.Fatal("отклонённая команда изменила состояние")
	}
	var restored State
	if err := json.Unmarshal(before, &restored); err != nil {
		t.Fatal(err)
	}
	s = &restored
	if Project(s, "0", false).VoteTargetID != "2" || Project(s, "1", false).VoteTargetID != "" ||
		!Project(s, "1", false).Ballot.Hands["0"] {
		t.Fatal("голос не восстановлен или не виден остальным игрокам")
	}
	expireCandidateWindow(t, s)
	if s.Ballot.NomineeID != "4" || !s.Nominees[0].Completed || s.Nominees[0].Votes != 1 {
		t.Fatal("не сохранён итог первого кандидата")
	}
	if view := Project(s, "0", false); view.VoteTargetID != "" || view.Ballot.Hands["0"] {
		t.Fatal("голос перенесён в следующее окно")
	}
	applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true})
	applyOK(t, s, "1", false, Command{Kind: "vote", TargetID: "4", Yes: true})
	expireCandidateWindow(t, s)
	if s.Phase != "execution" || s.Ballot != nil || s.BlockID != "" {
		t.Fatal("не завершён круг или проигнорирован порог")
	}
	if len(s.Nominees) != 2 || s.Nominees[1].Votes != 2 {
		t.Fatal("потеряны результаты")
	}
}

func TestCandidateRoundGhostThresholdAndReset(t *testing.T) {
	s := candidateFixture(t)
	s.player("0").Alive = false
	s.player("0").PublicAlive = false
	nominateCandidate(t, s, "1", "3")
	nominateCandidate(t, s, "2", "4")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	expireCandidateWindow(t, s)
	for _, id := range []string{"0", "1"} {
		applyOK(t, s, id, false, Command{Kind: "vote", TargetID: "3", Yes: true})
	}
	expireCandidateWindow(t, s)
	if s.player("0").GhostVote || s.BlockID != "3" {
		t.Fatal("посмертный голос или порог подсчитан неверно")
	}
	if err := Apply(s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true}); !errors.Is(err, ErrInvalid) {
		t.Fatal("принят второй посмертный голос", err)
	}
	for _, id := range []string{"2", "3"} {
		applyOK(t, s, id, false, Command{Kind: "vote", TargetID: "4", Yes: true})
	}
	expireCandidateWindow(t, s)
	if !s.Tied {
		t.Fatal("равенство не отменило казнь")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.ExecutedID != "" {
		t.Fatal("при равенстве произошла казнь")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Ballot != nil || len(s.Nominees) != 0 {
		t.Fatal("новая ночь сохранила дневное голосование")
	}
}

func TestCandidateProgramRoundAndPublicProjection(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "4")
	s.Program = &ProgramState{ModeratorID: "0"}
	apply := func(actor string, c Command) {
		t.Helper()
		if err := ApplyProgram(s, actor, c); err != nil {
			t.Fatal(err)
		}
	}
	apply("0", Command{Kind: "advance"})
	expireCandidateWindow(t, s)
	apply("1", Command{Kind: "vote", TargetID: "4", Yes: true})
	expireCandidateWindow(t, s)
	if s.Ballot != nil || !s.Nominees[0].Completed {
		t.Fatal("программа не закрыла общее окно")
	}
	view := Project(s, "", false)
	if view.Self != nil || view.Grimoire != nil || view.VoteTargetID != "" {
		t.Fatal("публичная проекция раскрыла личные данные")
	}
}

func TestCandidateVoudonInputDoesNotRevealImpairment(t *testing.T) {
	for _, poisoned := range []bool{false, true} {
		s := candidateFixture(t)
		s.Players = append(s.Players, Player{ID: "5", Seat: 5, Name: "Вудуист", Role: "voudon", ShownRole: "voudon", PublicAlive: true, Alive: true, Poisoned: poisoned})
		s.player("0").Alive = false
		s.player("0").PublicAlive = false
		s.player("0").GhostVote = false
		s.Nominees = []Nominee{{NominatorID: "1", NomineeID: "4"}}
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		expireCandidateWindow(t, s)
		applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true})
		expireCandidateWindow(t, s)
		want := 1
		if poisoned {
			want = 0
		}
		if s.Nominees[0].Votes != want {
			t.Fatal("скрытое ограничение не применено при подсчёте")
		}
	}
}

func TestCandidateTimerPreservesRemainingAfterPause(t *testing.T) {
	s := candidateFixture(t)
	attachProgram(s)
	now := time.Now()
	s.StartProgramTiming(now)
	if err := ApplyProgramAt(s, "1", Command{Kind: "nominate", TargetID: "2"}, now); err != nil {
		t.Fatal(err)
	}
	if !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) || s.Phase != "vote_preparation" {
		t.Fatal("обсуждение не перешло к отсчёту")
	}
	expires := s.CandidateWindow.ExpiresAt
	if err := ApplyProgramAt(s, s.Program.ModeratorID, Command{Kind: "pause"}, expires.Add(-3*time.Second)); err != nil {
		t.Fatal(err)
	}
	resumedAt := expires.Add(time.Hour)
	if AdvanceProgramTimer(s, resumedAt) || Project(s, "1", false).VoteTimer.ExpiresAt != "" {
		t.Fatal("отсчёт не остановился на паузе")
	}
	s = programCopy(s)
	if err := ApplyProgramAt(s, s.Program.ModeratorID, Command{Kind: "resume"}, resumedAt); err != nil {
		t.Fatal(err)
	}
	deadline := resumedAt.Add(3 * time.Second)
	if !s.CandidateWindow.ExpiresAt.Equal(deadline) || !AdvanceProgramTimer(s, deadline) {
		t.Fatal("не восстановился остаток времени")
	}
	if s.Phase != "voting" || s.Ballot.NomineeID != "2" ||
		s.CandidateWindow.ExpiresAt.Sub(deadline) != 5*time.Second {
		t.Fatal("не открыто полное окно первого кандидата")
	}
}

func TestCandidateNominationExecutesPubliclyDeadPlayer(t *testing.T) {
	for _, program := range []bool{false, true} {
		s := candidateFixture(t)
		s.player("2").Alive, s.player("2").PublicAlive = false, false
		command := Command{Kind: "nominate", TargetID: "2"}
		apply := func(actor string, c Command) {
			applyOK(t, s, actor, actor == "st", c)
		}
		moderator := "st"
		if program {
			attachProgram(s)
			moderator = s.Program.ModeratorID
			apply = func(actor string, c Command) { programOK(t, s, actor, c) }
		}
		apply("0", command)
		if !s.Nominators["0"] || !s.Nominated["2"] {
			t.Fatal("номинация мёртвого не использовала дневные лимиты")
		}
		if program {
			apply(moderator, Command{Kind: "advance"})
		} else {
			apply(moderator, Command{Kind: "resolve_nomination"})
		}
		apply(moderator, Command{Kind: "advance"})
		expireCandidateWindow(t, s)
		for _, voter := range []string{"0", "1"} {
			apply(voter, Command{Kind: "vote", TargetID: "2", Yes: true})
		}
		expireCandidateWindow(t, s)
		apply(moderator, Command{Kind: "advance"})
		if s.ExecutedID != "2" || s.ExecutedDiedID != "" || s.player("2").Alive {
			t.Fatal("казнь мёртвого не учтена или записана как новая смерть")
		}
	}
}

func TestCandidateSecretVoteMarksOnlyOwnSeat(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "4")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	expireCandidateWindow(t, s)
	s.expansionState().Used[expansionSecretBallotKey(s.Day)] = true
	applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true})
	if own := Project(s, "0", false); !own.Ballot.Hands["0"] || own.VoteTargetID != "4" {
		t.Fatal("игрок не видит свой тайный голос")
	}
	for _, viewer := range []string{"1", ""} {
		if other := Project(s, viewer, false); len(other.Ballot.Hands) != 0 || other.VoteTargetID != "" {
			t.Fatal("чужой тайный голос раскрыт")
		}
	}
	expireCandidateWindow(t, s)
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	for _, viewer := range []struct {
		id          string
		storyteller bool
		secret      bool
		votes       int
	}{{"1", false, true, 0}, {"", false, true, 0}, {"st", true, false, 1}} {
		view := Project(s, viewer.id, viewer.storyteller)
		last := view.History[len(view.History)-1]
		if view.Phase != "night" || last.Kind != "ballot" || last.Secret != viewer.secret || last.Number != viewer.votes {
			t.Fatalf("неверная проекция завершённого тайного голосования: %+v", last)
		}
	}
}

func TestTimedCandidateRoundKeepsTotalsAfterExecution(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "1")
	nominateCandidate(t, s, "1", "3")
	attachProgram(s)
	s.StartProgramTiming(time.Now())
	if !AdvanceProgramTimer(s, s.Program.Timing.Window.ExpiresAt) {
		t.Fatal("голосование не началось после обсуждения")
	}
	expireCandidateWindow(t, s)
	for _, votes := range []struct {
		nominee string
		voters  []string
	}{{"1", []string{"0"}}, {"3", []string{"0", "1", "2"}}} {
		for _, voter := range votes.voters {
			at := s.CandidateWindow.ExpiresAt.Add(-time.Second)
			if err := ApplyProgramAt(s, voter, Command{Kind: "vote", TargetID: votes.nominee, Yes: true}, at); err != nil {
				t.Fatal(err)
			}
		}
		expireCandidateWindow(t, s)
	}

	view := Project(s, "0", false)
	if view.Phase != "night" || s.ExecutedID != "3" || s.player("3").Alive || len(view.Nominees) != 0 {
		t.Fatalf("после голосования не проведена казнь и не началась ночь: фаза %s, казнён %q", view.Phase, s.ExecutedID)
	}
	totals := map[string]int{}
	for _, event := range view.History {
		if event.Day == view.Day-1 && event.Kind == "ballot" && !event.Secret {
			totals[event.TargetID] = event.Number
		}
	}
	if len(totals) != 2 || totals["1"] != 1 || totals["3"] != 3 {
		t.Fatalf("итоги голосования не сохранились ночью: %v", totals)
	}
}

func TestCandidateDiscussionWithoutNominees(t *testing.T) {
	s := candidateFixture(t)
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Phase != "execution" || Project(s, "0", false).VoteTimer != nil {
		t.Fatal("пустой список запустил голосование")
	}
}
