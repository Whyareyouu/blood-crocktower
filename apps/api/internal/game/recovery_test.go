package game

import (
	"encoding/json"
	"reflect"
	"testing"
	"time"
)

func TestRecoveryPausePreservesPendingActionsAndPermissions(t *testing.T) {
	for _, program := range []bool{false, true} {
		s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
		nightAt(s, "1", "poisoner")
		if program {
			attachProgram(s)
			programOK(t, s, "0", Command{Kind: "pause"})
			programOK(t, s, "0", Command{Kind: "propose", Ability: "review", Text: "Проверка", Reason: "Уточнение"})
		}
		before := programCopy(s)
		if !PauseForRecovery(s) || PauseForRecovery(s) {
			t.Fatal("Пауза восстановления не идемпотентна")
		}
		apply := func(id string, st bool, c Command) error {
			if program {
				return ApplyProgram(s, id, c)
			}
			return Apply(s, id, st, c)
		}
		paused, _ := json.Marshal(s)
		for _, c := range []Command{{Kind: "advance"}, {Kind: "night_choice", Role: "poisoner", Targets: []string{"2"}}, {Kind: "retry_step"}} {
			if apply("0", true, c) == nil {
				t.Fatal("Действие выполнено до возобновления", c.Kind)
			}
		}
		if apply("1", false, Command{Kind: "resume"}) == nil {
			t.Fatal("Игрок снял паузу")
		}
		after, _ := json.Marshal(s)
		if string(paused) != string(after) {
			t.Fatal("Отклонённые команды изменили состояние")
		}
		if !Project(s, "1", false).RecoveryPaused {
			t.Fatal("Участник не видит паузу")
		}
		if program && Project(s, "0", false).Arbitration.ResumeAllowed != nil {
			t.Fatal("Действия программной паузы опубликованы до восстановления")
		}
		if err := apply("0", true, Command{Kind: "resume"}); err != nil {
			t.Fatal(err)
		}
		s.History = before.History
		if !reflect.DeepEqual(before, programCopy(s)) {
			t.Fatal("Возобновление изменило фазу, роли, выборы или исходную паузу")
		}
	}
}

func TestDisconnectedPlayerIsNeverGivenMandatoryChoice(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
	attachProgram(s)
	nightAt(s, "1", "poisoner")
	// Присутствие не входит в движок. Нет готовности отсутствующего игрока.
	for _, p := range s.Players {
		if p.ID != "1" {
			programOK(t, s, p.ID, Command{Kind: "night_ready", Yes: true})
		}
	}
	before := programCopy(s)
	if ApplyProgram(s, "0", Command{Kind: "advance"}) == nil || !reflect.DeepEqual(before, s) {
		t.Fatal("Готовность отсутствующего игрока подменена")
	}
	// Даже ранее сохранённая готовность не позволяет придумать обязательную цель.
	programOK(t, s, "1", Command{Kind: "night_ready", Yes: true})
	programOK(t, s, "0", Command{Kind: "advance"})
	if s.NightIndex != 0 || !s.Program.Paused || !s.Program.Unresolved || len(s.Choices) != 0 || len(s.Program.Decisions) != 0 {
		t.Fatal("Обязательный выбор сделан программой")
	}
	if PauseForRecovery(s) {
		programOK(t, s, "0", Command{Kind: "resume"})
	}
	programOK(t, s, "1", Command{Kind: "night_ready", Yes: false})
	programOK(t, s, "1", Command{Kind: "night_choice", Ability: "poisoner", Targets: []string{"2"}})
	programOK(t, s, "1", Command{Kind: "night_ready", Yes: true})
	programOK(t, s, "0", Command{Kind: "retry_step"})
	if !s.bmrImpaired(s.player("2")) || s.NightIndex != 1 {
		t.Fatal("Сохранённый выбор вернувшегося игрока не выполнен")
	}
}

func TestRecoveryDoesNotExtendCorrectionDeadlineOrRemovePause(t *testing.T) {
	s := fixture(t, "imp", "poisoner", "chef", "soldier", "mayor")
	attachProgram(s)
	now := time.Now().UTC()
	if err := ApplyProgramAt(s, "0", Command{Kind: "propose", Ability: "review", Text: "Проверка", Reason: "Уточнение"}, now); err != nil {
		t.Fatal(err)
	}
	deadline := s.Program.Proposals[0].ExpiresAt
	PauseForRecovery(s)
	if ExpireCorrection(s, now.Add(59*time.Second)) || s.Program.Proposals[0].ExpiresAt != deadline {
		t.Fatal("Срок изменён после восстановления")
	}
	if !ExpireCorrection(s, now.Add(time.Minute)) || !s.RecoveryPaused || !Project(s, "1", false).Arbitration.Paused {
		t.Fatal("Таймаут снял паузу восстановления")
	}
	programOK(t, s, "0", Command{Kind: "resume"})
	if s.RecoveryPaused || s.Program.Proposals[0].Status != "rejected" {
		t.Fatal("Результат таймера потерян")
	}
}
