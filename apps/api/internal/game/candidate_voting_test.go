package game

import (
	"encoding/json"
	"testing"
)

func candidateFixture(t *testing.T) *State {
	t.Helper()
	s := fixture(t, "chef", "empath", "soldier", "poisoner", "imp")
	s.CandidateVoting = true
	s.Day = 1
	s.Phase = "nominations"
	return s
}

func nominateCandidate(t *testing.T, s *State, actor, target string) {
	t.Helper()
	applyOK(t, s, actor, false, Command{Kind: "nominate", TargetID: target})
	applyOK(t, s, "st", true, Command{Kind: "resolve_nomination"})
}

func TestCandidateRoundOrderVotePersistenceAndTie(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "4")
	nominateCandidate(t, s, "1", "2")
	if s.Ballot != nil || s.Phase != "nominations" {
		t.Fatal("сбор кандидатов преждевременно начал голосование")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Ballot.NomineeID != "2" {
		t.Fatal("кандидаты идут не по местам")
	}
	applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "2", Yes: true})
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
	if Project(s, "0", false).VoteTargetID != "2" || Project(s, "1", false).VoteTargetID != "" {
		t.Fatal("личный выбор потерян или раскрыт другому")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Ballot.NomineeID != "4" || !s.Nominees[0].Completed || s.Nominees[0].Votes != 1 {
		t.Fatal("не сохранён итог первого кандидата")
	}
	if Apply(s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true}) == nil {
		t.Fatal("игрок проголосовал за двух кандидатов")
	}
	applyOK(t, s, "1", false, Command{Kind: "vote", TargetID: "4", Yes: true})
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.Phase != "execution" || s.Ballot != nil || s.BlockID != "" {
		t.Fatal("не завершён круг или проигнорирован порог")
	}
	if len(s.Nominees) != 2 || s.Nominees[1].Votes != 1 {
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
	for _, id := range []string{"0", "1"} {
		applyOK(t, s, id, false, Command{Kind: "vote", TargetID: "3", Yes: true})
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.player("0").GhostVote || s.BlockID != "3" {
		t.Fatal("посмертный голос или порог подсчитан неверно")
	}
	for _, id := range []string{"2", "3"} {
		applyOK(t, s, id, false, Command{Kind: "vote", TargetID: "4", Yes: true})
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if !s.Tied {
		t.Fatal("равенство не отменило казнь")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if s.ExecutedID != "" {
		t.Fatal("при равенстве произошла казнь")
	}
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	if len(s.RoundVotes) != 0 || len(s.Nominees) != 0 {
		t.Fatal("новый день сохранил расход голосов")
	}
}

func TestCandidateProgramRoundAndPublicProjection(t *testing.T) {
	s := candidateFixture(t)
	nominateCandidate(t, s, "0", "4")
	s.Program = &ProgramState{ModeratorID: "0"}
	if err := s.programAdvance(); err != nil {
		t.Fatal(err)
	}
	apply := func(actor string, c Command) {
		t.Helper()
		if err := ApplyProgram(s, actor, c); err != nil {
			t.Fatal(err)
		}
	}
	apply("1", Command{Kind: "vote", TargetID: "4", Yes: true})
	apply("0", Command{Kind: "advance"})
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
		applyOK(t, s, "0", false, Command{Kind: "vote", TargetID: "4", Yes: true})
		applyOK(t, s, "st", true, Command{Kind: "advance"})
		want := 1
		if poisoned {
			want = 0
		}
		if s.Nominees[0].Votes != want {
			t.Fatal("скрытое ограничение не применено при подсчёте")
		}
	}
}
