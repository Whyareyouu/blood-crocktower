package game

import (
	"encoding/json"
	"strings"
	"testing"
)

func fabledFixture(role string) *State {
	s := snvFixture("artist", "witch", "dreamer", "savant", "fanggu")
	s.Script = ""
	s.Phase = "day"
	s.extras().Fabled = []string{role}
	return s
}
func fabledOK(t *testing.T, s *State, c Command) {
	t.Helper()
	if err := s.fabledAction(c); err != nil {
		t.Fatal(err)
	}
}

func TestFabledRoles(t *testing.T) {
	t.Run("angel", func(t *testing.T) {
		s := fabledFixture("angel")
		if err := s.fabledAction(Command{Role: "angel", TargetID: "0", Yes: true}); err == nil {
			t.Fatal("Нет причины наказания")
		}
		fabledOK(t, s, Command{Role: "angel", TargetID: "0", Yes: true, Text: "Наблюдалась ответственность за смерть защищённого новичка."})
		if s.player("0").Alive {
			t.Fatal("Не применено решение Ангела")
		}
	})
	t.Run("hellslibrarian", func(t *testing.T) {
		s := fabledFixture("hellslibrarian")
		fabledOK(t, s, Command{Role: "hellslibrarian", TargetID: "0", Yes: true, Text: "Игрок продолжал говорить после просьбы о тишине."})
		if s.player("0").Alive {
			t.Fatal("Не применено решение Библиотекаря")
		}
	})
	t.Run("buddhist", func(t *testing.T) {
		s := fabledFixture("buddhist")
		text := "Опытные игроки с их согласия молчат первые две минуты каждого дня."
		fabledOK(t, s, Command{Role: "buddhist", Text: text})
		if s.History[len(s.History)-1].Text != text {
			t.Fatal("Не опубликовано социальное правило")
		}
	})
	t.Run("djinn", func(t *testing.T) {
		s := fabledFixture("djinn")
		text := "Объявлены специальные взаимодействия персонажей сценария."
		fabledOK(t, s, Command{Role: "djinn", Text: text})
		if s.History[len(s.History)-1].Kind != "fabled_rule" {
			t.Fatal("Особое правило не объявлено")
		}
	})
	t.Run("sentinel", func(t *testing.T) {
		s := fabledFixture("sentinel")
		s.Phase = "preparation"
		fabledOK(t, s, Command{Role: "sentinel", Number: 1})
		if err := s.fabledAction(Command{Role: "sentinel", Number: 2}); err == nil {
			t.Fatal("Приняты два дополнительных Изгоя")
		}
		s.Phase = "day"
		if err := s.fabledAction(Command{Role: "sentinel"}); err == nil {
			t.Fatal("Страж изменил подготовку после старта")
		}
	})
	t.Run("spiritofivory", func(t *testing.T) {
		s := fabledFixture("spiritofivory")
		s.Phase = "preparation"
		s.captureInitialEvil()
		s.Phase = "day"
		if !s.allowEvilChange(s.player("0")) {
			t.Fatal("Запрещён первый дополнительный злой")
		}
		s.player("0").Alignment = "evil"
		if s.allowEvilChange(s.player("2")) {
			t.Fatal("Разрешён второй дополнительный злой")
		}
		s.player("0").Alignment = "good"
		if !s.allowEvilChange(s.player("2")) {
			t.Fatal("Лимит не освободился после возвращения в добро")
		}
	})
	t.Run("revolutionary", func(t *testing.T) {
		s := fabledFixture("revolutionary")
		s.Phase = "preparation"
		fabledOK(t, s, Command{Role: "revolutionary", Targets: []string{"2", "3"}, Yes: true})
		c := Command{Registration: map[string]string{"2": "witch"}}
		r, a, ok, err := s.fabledRegistration(s.player("2"), c)
		if err != nil || !ok || r != "witch" || a != "evil" {
			t.Fatal("Не разрешена единственная ложная регистрация")
		}
		s.fabledAfterCommand()
		if _, _, _, err = s.fabledRegistration(s.player("2"), c); err == nil {
			t.Fatal("Регистрация Революционера повторена")
		}
		s.player("2").Alignment = "evil"
		s.fabledAfterCommand()
		if s.player("2").Alignment != "good" || s.player("3").Alignment != "good" {
			t.Fatal("Стороны связанной пары разошлись")
		}
	})
	t.Run("toymaker", func(t *testing.T) {
		s := fabledFixture("toymaker")
		s.Phase = "preparation"
		s.buildNight(true)
		infos := 0
		for _, step := range s.NightQueue {
			if step.Role == "minioninfo" || step.Role == "demoninfo" {
				infos++
			}
		}
		if infos != 2 {
			t.Fatalf("При пяти игроках должны быть оба шага злой команды, получено %d", infos)
		}
		s.Phase = "night"
		handled, err := s.extraNight(s.player("4"), "fanggu", Command{})
		if !handled || err != nil || !s.Extra.ToymakerSkipped {
			t.Fatal("Пропуск атаки не запомнен")
		}
	})
	t.Run("fibbin", func(t *testing.T) {
		s := fabledFixture("fibbin")
		fabledOK(t, s, Command{Role: "fibbin", TargetID: "0", Number: 2, Registration: map[string]string{"kind": "number"}})
		if len(s.Information["0"]) != 0 {
			t.Fatal("Выдана добавочная ложь рядом с настоящими сведениями")
		}
		n := 1
		got := s.fabledInformation("0", Information{Role: "oracle", Number: &n})
		if got.Number == nil || *got.Number != 2 || !s.Extra.Used["fibbin"] {
			t.Fatal("Не заменён единственный результат способности")
		}
		n = 3
		got = s.fabledInformation("0", Information{Role: "oracle", Number: &n})
		if *got.Number != 3 {
			t.Fatal("Выдумщик изменил второй результат")
		}
		for _, h := range s.History {
			if strings.Contains(h.Text, "2") {
				t.Fatal("Ложное число опубликовано всем")
			}
		}
	})
	t.Run("doomsayer", func(t *testing.T) {
		s := fabledFixture("doomsayer")
		fabledOK(t, s, Command{Role: "doomsayer", PlayerID: "0", TargetID: "2"})
		if s.player("2").Alive {
			t.Fatal("Не умер выбранный Рассказчиком игрок нужной стороны")
		}
		if err := s.fabledAction(Command{Role: "doomsayer", PlayerID: "0", TargetID: "3"}); err == nil {
			t.Fatal("Игрок повторил призыв Прорицателя")
		}
	})
	t.Run("duchess", func(t *testing.T) {
		s := fabledFixture("duchess")
		s.Day = 1
		fabledOK(t, s, Command{Role: "duchess", Targets: []string{"0", "1", "2"}})
		if len(s.Information["0"]) != 0 {
			t.Fatal("Герцогиня выдала число днём")
		}
		s.Day = 2
		s.Phase = "night"
		if s.fabledBeforeAdvance() == nil {
			t.Fatal("Разрешён рассвет без обязательной ночной выдачи")
		}
		fabledOK(t, s, Command{Role: "duchess", PlayerID: "0", Number: 0})
		if *snvLast(t, s, "0").Number != 0 || *snvLast(t, s, "1").Number != 1 || *snvLast(t, s, "2").Number != 1 {
			t.Fatal("Нужны две правды и одна ложь")
		}
		if err := s.fabledBeforeAdvance(); err != nil {
			t.Fatal("Ночная выдача не завершила обязательство")
		}
	})
	t.Run("fiddler", func(t *testing.T) {
		s := fabledFixture("fiddler")
		s.player("0").Alive = false
		s.player("0").PublicAlive = false
		s.player("0").GhostVote = false
		fabledOK(t, s, Command{Role: "fiddler", Targets: []string{"4", "0"}})
		if s.Extra.Fiddler[0] != "0" || s.History[len(s.History)-1].PlayerID != "0" {
			t.Fatal("Порядок кандидатов раскрывает слот Демона")
		}
		for _, id := range []string{"0", "1", "2"} {
			handled, err := s.fabledContestCommand(s.player(id), false, Command{Kind: "fiddler_vote", TargetID: "0", Yes: true})
			if !handled || err != nil {
				t.Fatal(err)
			}
		}
		_, err := s.fabledContestCommand(nil, true, Command{Kind: "fiddler_resolve"})
		if err != nil || s.Winner != "good" {
			t.Fatal("Не подсчитано голосование всей группы, включая мёртвого без жетона")
		}
	})
}

func TestFabledInteractions(t *testing.T) {
	t.Run("fiddler_tie_evil_and_frozen_abilities", func(t *testing.T) {
		s := fabledFixture("fiddler")
		fabledOK(t, s, Command{Role: "fiddler", Targets: []string{"4", "0"}})
		if handled, err := s.fabledContestCommand(s.player("0"), false, Command{Kind: "ability", Role: "artist", Text: "Вопрос"}); !handled || err == nil {
			t.Fatal("Во время состязания работают способности")
		}
		_, err := s.fabledContestCommand(nil, true, Command{Kind: "fiddler_resolve"})
		if err != nil || s.Winner != "evil" {
			t.Fatal("Равенство не дало победу злу")
		}
	})
	t.Run("fibbin_ignores_role_changes", func(t *testing.T) {
		s := fabledFixture("fibbin")
		fabledOK(t, s, Command{Role: "fibbin", TargetID: "0", Text: "witch", Registration: map[string]string{"kind": "role"}})
		got := s.fabledInformation("0", Information{Role: "role_change", LearnedRole: "artist"})
		if got.LearnedRole != "artist" || s.Extra.Used["fibbin"] {
			t.Fatal("Выдумщик исказил известие о смене роли")
		}
	})
	t.Run("fibbin_same_answer_not_consumed", func(t *testing.T) {
		s := fabledFixture("fibbin")
		fabledOK(t, s, Command{Role: "fibbin", TargetID: "0", Number: 1, Registration: map[string]string{"kind": "number"}})
		n := 1
		_ = s.fabledInformation("0", Information{Role: "oracle", Number: &n})
		if s.Extra.Used["fibbin"] {
			t.Fatal("Выдумщик потрачен без изменения информации")
		}
	})
	t.Run("duchess_exactly_three_volunteers", func(t *testing.T) {
		s := fabledFixture("duchess")
		s.Day = 1
		for _, id := range []string{"0", "1", "2", "3"} {
			if err := s.duchessVisit(s.player(id), true); err != nil {
				t.Fatal(err)
			}
		}
		s.Phase = "night"
		s.Day = 2
		if err := s.fabledBeforeAdvance(); err != nil {
			t.Fatal("Четыре посетителя не должны давать ночные сведения")
		}
		if err := s.fabledAction(Command{Role: "duchess", PlayerID: "0", Number: 0}); err == nil {
			t.Fatal("Четыре посетителя получили сведения")
		}
	})
	t.Run("revolutionary_one_player_only", func(t *testing.T) {
		s := fabledFixture("revolutionary")
		s.Phase = "preparation"
		fabledOK(t, s, Command{Role: "revolutionary", Targets: []string{"2", "3"}, Yes: true})
		_, _, _, err := s.fabledRegistration(s.player("2"), Command{Registration: map[string]string{"2": "witch"}})
		if err != nil {
			t.Fatal(err)
		}
		if _, _, _, err = s.fabledRegistration(s.player("3"), Command{Registration: map[string]string{"3": "witch"}}); err == nil {
			t.Fatal("Оба соседа изменили регистрацию в одной способности")
		}
	})
	t.Run("fabled_secrets_json", func(t *testing.T) {
		s := fabledFixture("fibbin")
		fabledOK(t, s, Command{Role: "fibbin", TargetID: "0", Text: "Секретный ложный ответ", Registration: map[string]string{"kind": "text"}})
		data, _ := json.Marshal(Project(s, "2", false))
		if strings.Contains(string(data), "Секретный ложный ответ") || strings.Contains(string(data), "fibbinAnswer") {
			t.Fatal("Приватное решение Рассказчика попало игроку")
		}
	})
}
