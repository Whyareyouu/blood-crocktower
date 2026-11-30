package game

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/contracts"
)

var correctionTime = time.Date(2026, 11, 18, 12, 0, 0, 0, time.UTC)

func correctionFixture(t *testing.T) *State {
	t.Helper()
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
	s.Phase = "day"
	attachProgram(s)
	return s
}

func correctionOK(t *testing.T, s *State, id string, c Command, now time.Time) {
	t.Helper()
	if err := ApplyProgramAt(s, id, c, now); err != nil {
		t.Fatalf("%s: %v", c.Kind, err)
	}
}

func openCorrection(t *testing.T, s *State, kind string) string {
	t.Helper()
	correctionOK(t, s, "0", Command{Kind: "propose", Ability: kind, Text: "Публичное уточнение", Reason: "Ошибка в публичном заявлении"}, correctionTime)
	return s.Program.Proposals[len(s.Program.Proposals)-1].ID
}

func TestCorrectionEligibilityAndThreshold(t *testing.T) {
	for _, voters := range []int{4, 5} {
		t.Run(fmt.Sprint(voters), func(t *testing.T) {
			s := correctionFixture(t)
			if voters == 5 {
				s.Players = append(s.Players, Player{ID: "5", Name: "Странник", Role: "beggar", ShownRole: "beggar", PublicAlive: true, Alive: true})
			}
			// Hidden death does not remove a publicly living participant.
			s.Players[1].Alive = false
			s.Players[1].Poisoned = true
			s.Nominators["2"], s.Nominated["3"] = true, true
			s.Players[1].GhostVote = false
			before := programCopy(s)
			id := openCorrection(t, s, "review")
			q := s.activeProposal()
			if len(q.Eligible) != voters || q.Threshold != (voters+1)/2 || !s.Program.Paused {
				t.Fatalf("Неверный состав или порог: %+v", q)
			}
			if err := ApplyProgramAt(s, "0", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime); err != ErrDenied {
				t.Fatal("Создатель проголосовал", err)
			}
			for i := 1; i < (voters+1)/2; i++ {
				vote := Command{Kind: "proposal_vote", ProposalID: id, Yes: true}
				correctionOK(t, s, fmt.Sprint(i), vote, correctionTime.Add(time.Second))
				correctionOK(t, s, fmt.Sprint(i), vote, correctionTime.Add(time.Second))
				if s.activeProposal() == nil {
					t.Fatal("Повтор голоса изменил порог")
				}
			}
			correctionOK(t, s, fmt.Sprint((voters+1)/2), Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime.Add(2*time.Second))
			if s.Program.Proposals[0].Status != "accepted" || s.Program.Paused || s.activeProposal() != nil {
				t.Fatal("Порог не завершил голосование досрочно")
			}
			if !reflect.DeepEqual(before.Players, s.Players) || !reflect.DeepEqual(before.Nominators, s.Nominators) || !reflect.DeepEqual(before.Nominated, s.Nominated) || !reflect.DeepEqual(before.Information, s.Information) {
				t.Fatal("Голосование изменило роли, ресурсы, номинации или выданные сведения")
			}
			length := len(s.History)
			if err := ApplyProgramAt(s, "1", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime); err == nil || len(s.History) != length {
				t.Fatal("Исправление выполнено повторно")
			}
		})
	}
}

func TestCorrectionPublicRosterFrozenAndProgressBlocked(t *testing.T) {
	s := correctionFixture(t)
	s.Players[1].PublicAlive = false
	s.Players[2].Exiled = true
	s.Players[3].Role = ""
	id := openCorrection(t, s, "rule_amendment")
	if allowed := Project(s, "0", false).Arbitration.ResumeAllowed; allowed == nil || *allowed {
		t.Fatal("Команда resume предложена во время голосования")
	}
	if !reflect.DeepEqual(s.activeProposal().Eligible, []string{"4"}) {
		t.Fatal("Допущены мёртвый, изгнанный или участник без роли")
	}
	s.Players[1].PublicAlive = true
	for _, kind := range []string{"advance", "resume", "retry_step", "cancel_pending", "admit_traveler", "propose", "nominate", "vote", "slayer", "night_choice", "ability"} {
		before, _ := json.Marshal(s)
		if err := ApplyProgramAt(s, "0", Command{Kind: kind}, correctionTime); err == nil {
			t.Fatal("Продвижение во время голосования", kind)
		}
		after, _ := json.Marshal(s)
		if string(before) != string(after) {
			t.Fatal("Отклонённая команда изменила состояние")
		}
	}
	if err := ApplyProgramAt(s, "1", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime); err != ErrDenied {
		t.Fatal("Состав голосующих не зафиксирован")
	}
	correctionOK(t, s, "4", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
}

func TestCorrectionAllVotesRejectEarlyAndCanChangeVote(t *testing.T) {
	s := correctionFixture(t)
	id := openCorrection(t, s, "review")
	for _, voter := range []string{"1", "2", "3"} {
		correctionOK(t, s, voter, Command{Kind: "proposal_vote", ProposalID: id}, correctionTime.Add(time.Second))
	}
	if s.activeProposal() == nil {
		t.Fatal("Воздержавшийся участник ошибочно посчитан проголосовавшим")
	}
	correctionOK(t, s, "4", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime.Add(2*time.Second))
	if s.Program.Proposals[0].Status != "rejected" || s.Program.Paused {
		t.Fatal("Все проголосовали, но голосование ждёт таймер")
	}
	id = openCorrection(t, s, "review")
	correctionOK(t, s, "1", Command{Kind: "proposal_vote", ProposalID: id}, correctionTime)
	correctionOK(t, s, "1", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
	correctionOK(t, s, "2", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
	if s.Program.Proposals[1].Status != "accepted" {
		t.Fatal("Изменение голоса не учтено")
	}
}

func TestCorrectionDeadlineZeroVotersAndPause(t *testing.T) {
	for _, offset := range []time.Duration{60 * time.Second, 61 * time.Second} {
		s := correctionFixture(t)
		s.Program.Paused = true
		id := openCorrection(t, s, "review")
		correctionOK(t, s, "1", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime.Add(59*time.Second))
		if ExpireCorrection(s, correctionTime.Add(59*time.Second)) {
			t.Fatal("Голосование завершено до срока")
		}
		if err := ApplyProgramAt(s, "2", Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime.Add(offset)); err == nil {
			t.Fatal("Просроченный голос принят")
		}
		if !ExpireCorrection(s, correctionTime.Add(offset)) || !s.Program.Paused || s.Program.Proposals[0].Status != "rejected" || ExpireCorrection(s, correctionTime.Add(offset)) {
			t.Fatal("Таймер не идемпотентен или потеряна исходная пауза")
		}
	}
	s := correctionFixture(t)
	for i := 1; i < len(s.Players); i++ {
		s.Players[i].PublicAlive = false
	}
	openCorrection(t, s, "review")
	if s.Program.Proposals[0].Status != "rejected" || s.activeProposal() != nil {
		t.Fatal("Предложение принято без голосующих")
	}
}

func TestCorrectionCancelRecheckAndPrivacy(t *testing.T) {
	for _, stale := range []bool{false, true} {
		s := correctionFixture(t)
		s.Pending = &PublicAction{Kind: "nomination", PlayerID: "1", TargetID: "2"}
		s.Nominators["1"], s.Nominated["2"] = true, true
		id := openCorrection(t, s, "cancel")
		view := Project(s, "0", true)
		data, _ := json.Marshal(view)
		if err := contracts.Validate("GameView", data); err != nil {
			t.Fatal(err)
		}
		for _, secret := range []string{"nightIndex", "correction", "wasPaused", "poisoned", "seed", "grimoire"} {
			if strings.Contains(string(data), `"`+secret+`"`) {
				t.Fatal("Секрет в предложении", secret)
			}
		}
		if stale {
			s.Pending.TargetID = "3"
		}
		for _, voter := range []string{"1", "2"} {
			correctionOK(t, s, voter, Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
		}
		if stale {
			if s.Program.Proposals[0].Status != "failed" || !s.Program.Paused || s.Pending.TargetID != "3" {
				t.Fatal("Применена устаревшая поправка")
			}
		} else if s.Pending != nil || s.Program.Proposals[0].Status != "accepted" {
			t.Fatal("Заявка не отменена")
		}
		if !s.Nominators["1"] || !s.Nominated["2"] {
			t.Fatal("Отмена восстановила ограничения")
		}
	}
}

func TestCorrectionRetryUsesExistingEngine(t *testing.T) {
	s := correctionFixture(t)
	s.Program.Paused = true
	id := openCorrection(t, s, "retry")
	for _, voter := range []string{"1", "2"} {
		correctionOK(t, s, voter, Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
	}
	if s.Program.Paused || s.Program.Proposals[0].Status != "accepted" {
		t.Fatal("Одобренный повтор не выполнен")
	}
	s.Program.Paused = true
	s.Program.Clarifications["1"] = "artist"
	id = openCorrection(t, s, "retry")
	for _, voter := range []string{"1", "2"} {
		correctionOK(t, s, voter, Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
	}
	if !s.Program.Paused || s.Program.Proposals[1].Status != "failed" {
		t.Fatal("Голосование обошло обязательное уточнение")
	}
}

func TestCorrectionRetryReportsWhenGameIsStillPaused(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
	applyOK(t, s, "st", true, Command{Kind: "advance"})
	attachProgram(s)
	readyProgram(t, s)
	programOK(t, s, "0", Command{Kind: "advance"})
	if !s.Program.BlockedStep {
		t.Fatal("Ночь не остановилась")
	}
	index := s.NightIndex
	id := openCorrection(t, s, "retry")
	for _, voter := range []string{"1", "2"} {
		correctionOK(t, s, voter, Command{Kind: "proposal_vote", ProposalID: id, Yes: true}, correctionTime)
	}
	if s.Program.Proposals[0].Status != "accepted" || !s.Program.Paused || s.NightIndex != index {
		t.Fatal("Одобренный повтор продвинул шаг без обязательного выбора")
	}
	v := Project(s, "2", false)
	approval, retry := v.History[len(v.History)-2], v.History[len(v.History)-1]
	if approval.Kind != "correction_accepted" || approval.Text != "Предложение принято. Повтор шага разрешён." ||
		retry.Kind != "correction" || retry.Text != "После повторной обработки партия остаётся на паузе." {
		t.Fatalf("Журнал сообщает неверный итог повтора: %+v, %+v", approval, retry)
	}
}
