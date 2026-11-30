package game

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
)

func ruling(s *State, target, effect string) Command {
	return Command{
		Kind: "storyteller_ruling", TargetID: target, Reason: "закрытое основание",
		Ruling: &StorytellerRuling{Effect: effect, Phase: s.Phase, Day: s.Day, Alive: s.player(target).Alive},
	}
}

func TestStorytellerRulingsAndPrivacy(t *testing.T) {
	s := fixture(t, "chef", "monk", "soldier", "poisoner", "imp")
	if err := Apply(s, "st", true, ruling(s, "0", "death")); !errors.Is(err, ErrDenied) {
		t.Fatalf("ручное исключение по умолчанию доступно: %v", err)
	}
	applyOK(t, s, "st", true, Command{Kind: "storyteller_rules", Yes: true})
	s.Phase, s.Day = "day", 2
	if err := Apply(s, "0", true, ruling(s, "1", "death")); !errors.Is(err, ErrDenied) {
		t.Fatalf("игровое место получило ручную команду: %v", err)
	}
	execute := ruling(s, "0", "execute")
	execute.Ruling.Survives = true
	applyOK(t, s, "st", true, execute)
	if !s.player("0").Alive || s.ExecutedID != "0" || s.ExecutedDiedID != "" || s.Phase != "dusk" {
		t.Fatal("казнь с выживанием не сохранилась как завершённая казнь")
	}
	s.Phase, s.Day = "day", 3
	applyOK(t, s, "st", true, ruling(s, "0", "death"))
	if s.player("0").PublicAlive {
		t.Fatal("дневная смерть не объявлена")
	}

	nightAt(s, "1", "monk")
	applyOK(t, s, "st", true, ruling(s, "0", "revive"))
	stale := ruling(s, "0", "death")
	stale.Ruling.Alive = false
	if err := Apply(s, "st", true, stale); !errors.Is(err, ErrInvalid) || !s.player("0").Alive {
		t.Fatal("устаревший предпросмотр изменил состояние")
	}
	effect := ruling(s, "1", "poison")
	effect.Ruling.Until, effect.Ruling.Name = "dawn", "Проклятие колокола"
	applyOK(t, s, "st", true, effect)
	protect := ruling(s, "1", "protect")
	protect.Ruling.Until = "removed"
	applyOK(t, s, "st", true, protect)
	if s.healthy(s.player("1")) || !s.deathPrevented(s.player("1"), "demon") {
		t.Fatal("ручные эффекты не применены в движке")
	}
	applyOK(t, s, "st", true, Command{Kind: "storyteller_notes", Text: "скрытая заметка"})
	applyOK(t, s, "st", true, Command{Kind: "storyteller_marker", TargetID: "1", Text: "секретная метка"})
	applyOK(t, s, "st", true, Command{Kind: "storyteller_correct", Number: 1, Reason: "уточнение", TargetID: "0", Text: "адресный ответ"})
	if s.player("0").PublicAlive || Project(s, "3", false).Players[0].Alive {
		t.Fatal("ночное воскрешение опубликовано раньше рассвета")
	}
	closed := Project(s, "st", true)
	if closed.Grimoire == nil || len(closed.Grimoire.Desk.Journal) != 6 || len(closed.Grimoire.ManualEffects) != 2 {
		t.Fatal("потеряны закрытые решения")
	}
	for _, id := range []string{"", "1", "3"} {
		data, err := json.Marshal(Project(s, id, false))
		if err != nil {
			t.Fatal(err)
		}
		for _, secret := range []string{"закрытое основание", "Проклятие", "скрытая заметка", "секретная метка", "адресный ответ", "manualEffects"} {
			if strings.Contains(string(data), secret) {
				t.Fatalf("сведения %s доступны %q", secret, id)
			}
		}
	}
	self := Project(s, "0", false).Self
	if self == nil || self.Information[len(self.Information)-1].Text != "адресный ответ" {
		t.Fatal("получатель не увидел уточнение")
	}
	s.beginDawn()
	s.beginDay()
	if !s.player("0").PublicAlive || !s.healthy(s.player("1")) || !s.deathPrevented(s.player("1"), "demon") {
		t.Fatal("рассвет не опубликовал жизнь или неверно снял эффекты")
	}
}

func TestStorytellerPauseTimerAndNightCall(t *testing.T) {
	s := fixture(t, "chef", "monk", "soldier", "poisoner", "imp")
	nightAt(s, "1", "monk")
	now := time.Date(2026, 11, 23, 12, 0, 0, 0, time.UTC)
	apply := func(actor string, storyteller bool, command Command, elapsed time.Duration) {
		t.Helper()
		if err := ApplyAt(s, actor, storyteller, command, now.Add(elapsed)); err != nil {
			t.Fatal(err)
		}
	}
	apply("st", true, Command{Kind: "storyteller_timer", Number: 60}, 0)
	if Project(s, "1", false).NightTurnSeat != 0 {
		t.Fatal("Игрок увидел место до адресного вызова")
	}
	apply("st", true, Command{Kind: "storyteller_call", TargetID: "1"}, 0)
	if Project(s, "0", false).Self.NightCall != nil || Project(s, "1", false).Self.NightCall == nil {
		t.Fatal("ночной вызов не адресован владельцу шага")
	}
	if Project(s, "0", false).NightTurnSeat != 0 || Project(s, "", false).NightTurnSeat != 0 ||
		Project(s, "1", false).NightTurnSeat != 2 || Project(s, "st", true).NightTurnSeat != 2 {
		t.Fatal("Номер ночного места раскрылся вне адресного вызова и Гримуара")
	}
	if choice := Project(s, "st", true).Grimoire.NightChoice; choice == nil || !choice.Automatic ||
		choice.PlayerID != "1" || choice.Action.Targets != 1 {
		t.Fatalf("Ведущий не получил параметры выбора Монаха: %+v", choice)
	}
	ack := Command{Kind: "storyteller_call_ack", CallID: s.currentNightCall().ID}
	if err := Apply(s, "0", false, ack); !errors.Is(err, ErrDenied) {
		t.Fatalf("чужое подтверждение принято: %v", err)
	}
	apply("st", true, Command{Kind: "storyteller_call", TargetID: "1"}, 0)
	if err := Apply(s, "1", false, ack); !errors.Is(err, ErrDenied) {
		t.Fatalf("ответ на предыдущий вызов принят: %v", err)
	}
	ack.CallID = s.currentNightCall().ID
	apply("1", false, ack, 0)
	if !Project(s, "st", true).Grimoire.Desk.NightCall.Acknowledged {
		t.Fatal("Рассказчик не получил подтверждение")
	}
	apply("st", true, Command{Kind: "storyteller_pause"}, 10*time.Second)
	if timer := s.storytellerTimer(now); timer == nil || timer.ExpiresAt != "" || !s.StorytellerPaused() {
		t.Fatal("публичные часы не остановлены")
	}
	if err := Apply(s, "1", false, Command{Kind: "night_choice", Targets: []string{"0"}}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("игровой ход на паузе не остановлен: %v", err)
	}
	apply("st", true, Command{Kind: "storyteller_resume"}, 30*time.Second)
	if s.StorytellerPaused() || !s.Storyteller.Timer.ExpiresAt.Equal(now.Add(80*time.Second)) {
		t.Fatal("остаток таймера изменился во время паузы")
	}
	apply("st", true, Command{Kind: "night_resolve", PlayerID: "1", Targets: []string{"0"}}, 40*time.Second)
	if Project(s, "1", false).Self.NightCall != nil {
		t.Fatal("вызов пережил разрешение шага")
	}
}

func TestStorytellerDeathSkipsCurrentNightStep(t *testing.T) {
	s := fixture(t, "chef", "monk", "soldier", "poisoner", "imp")
	applyOK(t, s, "st", true, Command{Kind: "storyteller_rules", Yes: true})
	nightAt(s, "1", "monk")
	applyOK(t, s, "st", true, Command{Kind: "storyteller_call", TargetID: "1"})
	applyOK(t, s, "st", true, ruling(s, "1", "death"))
	if s.NightIndex != len(s.NightQueue) || s.currentNightCall() != nil {
		t.Fatal("мёртвый игрок блокирует ночную очередь")
	}
}
