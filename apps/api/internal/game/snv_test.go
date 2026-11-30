package game

import (
	"encoding/json"
	"fmt"
	"testing"
)

func snvFixture(roles ...string) *State {
	s := &State{Phase: "night", Day: 2, Script: "sects_and_violets", Players: []Player{}, Choices: map[string]Command{}, Information: map[string][]Information{}, Nominated: map[string]bool{}, Nominators: map[string]bool{}}
	for i, r := range roles {
		s.Players = append(s.Players, Player{ID: fmt.Sprint(i), Name: fmt.Sprintf("Игрок %d", i), Seat: i, Role: r, ShownRole: r, Alignment: alignment(r), Alive: true, PublicAlive: true, GhostVote: true})
	}
	return s
}
func snvRun(t *testing.T, s *State, id, role string, c Command) {
	t.Helper()
	handled, err := s.snvNight(s.player(id), role, c)
	if !handled || err != nil {
		t.Fatalf("%s: handled=%v, err=%v", role, handled, err)
	}
}
func snvDo(t *testing.T, s *State, c Command) {
	t.Helper()
	handled, err := s.snvCommand(nil, true, c)
	if !handled || err != nil {
		t.Fatalf("%s: handled=%v, err=%v", c.Kind, handled, err)
	}
}
func snvLast(t *testing.T, s *State, id string) Information {
	t.Helper()
	v := s.Information[id]
	if len(v) == 0 {
		t.Fatal("Нет личной информации")
	}
	return v[len(v)-1]
}

func TestSNVRoles(t *testing.T) {
	t.Run("clockmaker", func(t *testing.T) {
		s := snvFixture("clockmaker", "witch", "dreamer", "sage", "vortox")
		s.player("4").Role = "fanggu"
		snvRun(t, s, "0", "clockmaker", Command{})
		if n := snvLast(t, s, "0").Number; n == nil || *n != 2 {
			t.Fatal("Нужно кратчайшее расстояние 2")
		}
	})
	t.Run("dreamer", func(t *testing.T) {
		s := snvFixture("dreamer", "witch", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "dreamer", Command{Targets: []string{"2"}, Bluffs: []string{"artist", "witch"}})
		info := snvLast(t, s, "0")
		if len(info.Bluffs) != 2 || info.Targets[0] != "2" {
			t.Fatal(info)
		}
		if _, err := s.snvNight(s.player("0"), "dreamer", Command{Targets: []string{"2"}, Bluffs: []string{"savant", "witch"}}); err == nil {
			t.Fatal("Принята ложная пара здорового Сновидца")
		}
	})
	t.Run("snakecharmer", func(t *testing.T) {
		s := snvFixture("snakecharmer", "witch", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "snakecharmer", Command{Targets: []string{"4"}})
		if s.player("0").Role != "fanggu" || s.player("0").Alignment != "evil" || s.player("4").Role != "snakecharmer" || s.player("4").Alignment != "good" || s.healthy(s.player("4")) {
			t.Fatal("Обмен и постоянное отравление не применены")
		}
		for id, role := range map[string]string{"0": "fanggu", "4": "snakecharmer"} {
			self := Project(s, id, false).Self
			if self.Role != role || len(self.Information) == 0 || self.Information[0].Role != "role_change" || self.Information[0].LearnedRole != role {
				t.Fatal("Игрок не получил личное извещение о смене роли")
			}
		}
		if len(Project(s, "2", false).Self.Information) != 0 {
			t.Fatal("Обмен раскрыт другому игроку")
		}
	})
	t.Run("mathematician", func(t *testing.T) {
		s := snvFixture("mathematician", "witch", "dreamer", "sage", "fanggu")
		s.snvAbnormal("1")
		s.snvAbnormal("1")
		s.snvAbnormal("2")
		snvRun(t, s, "0", "mathematician", Command{})
		if *snvLast(t, s, "0").Number != 2 {
			t.Fatal("Нужно считать игроков, не срабатывания")
		}
	})
	t.Run("flowergirl", func(t *testing.T) {
		s := snvFixture("flowergirl", "witch", "artist", "sage", "fanggu")
		s.Day = 1
		s.snvRecordVote(s.player("4"), true)
		s.player("4").Role = "artist"
		s.Day = 2
		snvRun(t, s, "0", "flowergirl", Command{})
		if !*snvLast(t, s, "0").Yes {
			t.Fatal("Голос Демона потерян при смене роли")
		}
	})
	t.Run("towncrier", func(t *testing.T) {
		s := snvFixture("towncrier", "witch", "artist", "sage", "fanggu")
		s.Day = 1
		s.snvRecordNomination(s.player("1"))
		s.player("1").Role = "artist"
		s.Day = 2
		snvRun(t, s, "0", "towncrier", Command{})
		if !*snvLast(t, s, "0").Yes {
			t.Fatal("Номинация Приспешника потеряна")
		}
	})
	t.Run("oracle", func(t *testing.T) {
		s := snvFixture("oracle", "witch", "artist", "sage", "fanggu")
		s.player("1").Alive = false
		snvRun(t, s, "0", "oracle", Command{})
		if *snvLast(t, s, "0").Number != 1 {
			t.Fatal("Не подсчитан мёртвый злой")
		}
	})
	t.Run("seamstress", func(t *testing.T) {
		s := snvFixture("seamstress", "witch", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "seamstress", Command{Targets: []string{"2", "3"}})
		if !*snvLast(t, s, "0").Yes {
			t.Fatal("Одинаковые стороны не определены")
		}
		if _, err := s.snvNight(s.player("0"), "seamstress", Command{Targets: []string{"2", "3"}}); err == nil {
			t.Fatal("Допущено повторное использование")
		}
	})
	t.Run("philosopher", func(t *testing.T) {
		s := snvFixture("philosopher", "witch", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "philosopher", Command{Role: "artist"})
		if s.player("0").Role != "philosopher" || s.snvAbility(s.player("0")) != "artist" || s.healthy(s.player("2")) {
			t.Fatal("Не сохранена роль или не опьянён оригинал")
		}
		s.player("0").Poisoned = true
		if !s.healthy(s.player("2")) {
			t.Fatal("Отравленный Философ продолжает опьянять")
		}
	})
	t.Run("juggler", func(t *testing.T) {
		s := snvFixture("juggler", "witch", "artist", "sage", "fanggu")
		s.Day = 1
		s.Phase = "day"
		handled, err := s.snvCommand(s.player("0"), false, Command{Kind: "juggle", Assignments: []Assignment{{PlayerID: "1", Role: "witch"}, {PlayerID: "2", Role: "artist"}, {PlayerID: "4", Role: "nodashii"}}})
		if !handled || err != nil {
			t.Fatal(err)
		}
		s.Day = 2
		s.Phase = "night"
		snvRun(t, s, "0", "juggler", Command{})
		if *snvLast(t, s, "0").Number != 2 {
			t.Fatal("Неверный подсчёт догадок")
		}
	})
	t.Run("artist", func(t *testing.T) {
		s := snvFixture("artist", "witch", "dreamer", "sage", "fanggu")
		s.Phase = "day"
		snvDo(t, s, Command{Kind: "resolve_ability", PlayerID: "0", Role: "artist", Text: "Жив ли Демон?", Registration: map[string]string{"truth": "true"}})
		if !*snvLast(t, s, "0").Yes {
			t.Fatal("Не выдан верный ответ")
		}
		if _, err := s.snvCommand(nil, true, Command{Kind: "resolve_ability", PlayerID: "0", Role: "artist", Text: "Повтор", Registration: map[string]string{"truth": "true"}}); err == nil {
			t.Fatal("Художник повторил способность")
		}
	})
	t.Run("savant", func(t *testing.T) {
		s := snvFixture("savant", "witch", "artist", "sage", "fanggu")
		s.Phase = "day"
		snvDo(t, s, Command{Kind: "resolve_ability", PlayerID: "0", Role: "savant", Text: "Первое утверждение\nВторое утверждение", Registration: map[string]string{"first": "true", "second": "false"}})
		if snvLast(t, s, "0").Text == "" {
			t.Fatal("Утверждения не отправлены")
		}
	})
	t.Run("sage", func(t *testing.T) {
		s := snvFixture("sage", "witch", "artist", "dreamer", "fanggu")
		s.player("0").Alive = false
		if err := s.snvAfterDeath(s.player("0"), "demon"); err != nil {
			t.Fatal(err)
		}
		if !s.snvPending() {
			t.Fatal("Потеряно немедленное последствие")
		}
		snvDo(t, s, Command{Kind: "reaction", PlayerID: "0", Targets: []string{"1", "4"}})
		if len(snvLast(t, s, "0").Targets) != 2 || s.snvPending() {
			t.Fatal("Пара Мудреца не разрешена")
		}
	})
	t.Run("mutant", func(t *testing.T) {
		s := snvFixture("mutant", "witch", "artist", "sage", "fanggu")
		s.Phase = "day"
		snvDo(t, s, Command{Kind: "madness", PlayerID: "0", Yes: true, Text: "Убеждал остальных, что является Изгоем."})
		if s.player("0").Alive || s.ExecutedID != "0" || s.Phase != "dusk" {
			t.Fatal("Нарушение помешательства не казнило Мутанта")
		}
	})
	t.Run("sweetheart", func(t *testing.T) {
		s := snvFixture("sweetheart", "witch", "artist", "sage", "fanggu")
		s.player("0").Alive = false
		_ = s.snvAfterDeath(s.player("0"), "demon")
		snvDo(t, s, Command{Kind: "reaction", PlayerID: "0", Targets: []string{"2"}})
		if s.healthy(s.player("2")) {
			t.Fatal("Красотка не опьянила цель после смерти")
		}
		s.snvChange(s.player("0"), "mutant")
		if !s.healthy(s.player("2")) {
			t.Fatal("Эффект не исчез после смены роли источника")
		}
	})
	t.Run("barber", func(t *testing.T) {
		s := snvFixture("barber", "witch", "artist", "sage", "fanggu")
		s.player("0").Alive = false
		_ = s.snvAfterDeath(s.player("0"), "demon")
		snvDo(t, s, Command{Kind: "reaction", PlayerID: "0", TargetID: "4", Targets: []string{"1", "2"}})
		if s.player("1").Role != "artist" || s.player("1").Alignment != "evil" || s.player("2").Role != "witch" || s.player("2").Alignment != "good" {
			t.Fatal("Обмен изменил стороны или не поменял роли")
		}
	})
	t.Run("klutz", func(t *testing.T) {
		s := snvFixture("klutz", "witch", "artist", "sage", "fanggu")
		s.player("0").Alive = false
		s.player("0").PublicAlive = false
		_ = s.snvAfterDeath(s.player("0"), "execution")
		snvDo(t, s, Command{Kind: "reaction", PlayerID: "0", Targets: []string{"1"}})
		if s.Winner != "evil" {
			t.Fatal("Олух не проиграл при выборе злого")
		}
	})
	t.Run("eviltwin", func(t *testing.T) {
		s := snvFixture("eviltwin", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "eviltwin", Command{Targets: []string{"1"}})
		if !s.snvBlocksGoodWin() || snvLast(t, s, "1").LearnedRole != "eviltwin" {
			t.Fatal("Близнецы не узнали друг друга или не блокируют добро")
		}
		s.Phase = "day"
		s.execute(s.player("1"))
		if s.Winner != "evil" {
			t.Fatal("Казнь доброго близнеца не завершила игру")
		}
	})
	t.Run("witch", func(t *testing.T) {
		s := snvFixture("witch", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "witch", Command{Targets: []string{"1"}})
		s.Phase = "nominations"
		if err := s.snvBeforeNominate(s.player("1")); err != nil {
			t.Fatal(err)
		}
		if s.player("1").Alive {
			t.Fatal("Проклятый номинатор не умер")
		}
	})
	t.Run("cerenovus", func(t *testing.T) {
		s := snvFixture("cerenovus", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "cerenovus", Command{Targets: []string{"1"}, Role: "artist"})
		if snvLast(t, s, "1").LearnedRole != "artist" {
			t.Fatal("Не выдана обязательная роль")
		}
		s.Phase = "day"
		snvDo(t, s, Command{Kind: "madness", PlayerID: "1", Yes: true, Text: "Наблюдался отказ поддерживать заявленную роль."})
		if s.player("1").Alive {
			t.Fatal("Не выполнена дискреционная казнь")
		}
	})
	t.Run("pithag", func(t *testing.T) {
		s := snvFixture("pithag", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "pithag", Command{Targets: []string{"1"}, Role: "witch"})
		if s.player("1").Role != "witch" || s.player("1").Alignment != "good" {
			t.Fatal("Превращение изменило сторону")
		}
		snvRun(t, s, "0", "pithag", Command{Targets: []string{"2"}, Role: "witch"})
		if s.player("2").Role != "artist" {
			t.Fatal("Создан дубликат роли")
		}
	})
	t.Run("fanggu", func(t *testing.T) {
		s := snvFixture("fanggu", "witch", "sweetheart", "sage", "artist")
		snvRun(t, s, "0", "fanggu", Command{Targets: []string{"2"}})
		if s.player("0").Alive || !s.player("2").Alive || s.player("2").Role != "fanggu" || s.player("2").Alignment != "evil" || !s.SNV.FangGuJumped || s.snvPending() {
			t.Fatal("Переход Фан Гу ошибочно убил Изгоя или вызвал Красотку")
		}
		self := Project(s, "2", false).Self
		if self.Role != "fanggu" || self.Alignment != "evil" || len(self.Information) != 2 ||
			self.Information[0].LearnedRole != "fanggu" || self.Information[1].Role != "alignment_change" ||
			len(Project(s, "4", false).Self.Information) != 0 {
			t.Fatal("Новый Фан Гу должен лично узнать роль и сторону")
		}
		for _, step := range s.NightQueue {
			if step.PlayerID == "2" && step.Role == "fanggu" {
				t.Fatal("Новый Фан Гу атакует повторно той же ночью")
			}
		}
	})
	t.Run("nodashii", func(t *testing.T) {
		s := snvFixture("nodashii", "witch", "mutant", "dreamer", "artist", "barber", "sage")
		if s.healthy(s.player("3")) || s.healthy(s.player("6")) || !s.healthy(s.player("4")) {
			t.Fatal("Не найдены ближайшие Горожане с пропуском ролей других типов")
		}
		s.player("0").Poisoned = true
		if !s.healthy(s.player("3")) {
			t.Fatal("Отравление Но Даси не отключило соседское отравление")
		}
		s.player("0").Poisoned = false
		snvRun(t, s, "0", "nodashii", Command{Targets: []string{"4"}})
		if s.player("4").Alive {
			t.Fatal("Атака Но Даси не убила")
		}
	})
	t.Run("vigormortis", func(t *testing.T) {
		s := snvFixture("vigormortis", "witch", "dreamer", "artist", "sage")
		snvRun(t, s, "0", "vigormortis", Command{Targets: []string{"1"}, TargetID: "2"})
		if s.player("1").Alive || !s.snvCanActDead(s.player("1")) || s.healthy(s.player("2")) {
			t.Fatal("Мёртвому Приспешнику не сохранена способность или не отравлён сосед")
		}
		snvRun(t, s, "1", "witch", Command{Targets: []string{"3"}})
		if s.SNV.Curses["1"].Target != "3" {
			t.Fatal("Мёртвая Ведьма не действует")
		}
		s.player("0").Poisoned = true
		if s.snvCanActDead(s.player("1")) || !s.healthy(s.player("2")) {
			t.Fatal("Отравленный Вигормортис продолжил эффекты")
		}
	})
	t.Run("vortox", func(t *testing.T) {
		s := snvFixture("vortox", "witch", "artist", "sage", "seamstress")
		snvRun(t, s, "4", "seamstress", Command{Targets: []string{"2", "3"}})
		if *snvLast(t, s, "4").Yes {
			t.Fatal("Вортокс выдал истинную информацию")
		}
		s.Phase = "dusk"
		if err := s.snvDusk(); err != nil {
			t.Fatal(err)
		}
		if s.Winner != "evil" {
			t.Fatal("Отсутствие казни не привело к победе зла")
		}
	})
}

func TestSNVInteractions(t *testing.T) {
	t.Run("vortox_even_drunk", func(t *testing.T) {
		s := snvFixture("vortox", "witch", "oracle", "sage", "artist")
		s.player("2").Poisoned = true
		s.player("1").Alive = false
		if _, err := s.snvNight(s.player("2"), "oracle", Command{Number: 1}); err == nil {
			t.Fatal("Вортокс допустил истинное число пьяного")
		}
		snvRun(t, s, "2", "oracle", Command{Number: 0})
		if *snvLast(t, s, "2").Number != 0 {
			t.Fatal("Не выдано ложное число")
		}
	})
	t.Run("witch_three_alive", func(t *testing.T) {
		s := snvFixture("witch", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "witch", Command{Targets: []string{"1"}})
		s.player("2").Alive = false
		s.player("3").Alive = false
		s.Phase = "nominations"
		_ = s.snvBeforeNominate(s.player("1"))
		if !s.player("1").Alive {
			t.Fatal("Ведьма действует при трёх живых")
		}
	})
	t.Run("fanggu_once_survives_json", func(t *testing.T) {
		s := snvFixture("fanggu", "witch", "sweetheart", "barber", "artist", "sage")
		snvRun(t, s, "0", "fanggu", Command{Targets: []string{"2"}})
		data, _ := json.Marshal(s)
		var restored State
		_ = json.Unmarshal(data, &restored)
		snvRun(t, &restored, "2", "fanggu", Command{Targets: []string{"3"}})
		if restored.player("3").Alive || restored.player("3").Role != "barber" || restored.player("2").Role != "fanggu" {
			t.Fatal("Повторён однократный переход Фан Гу после восстановления")
		}
	})
	t.Run("evil_good_twin_character", func(t *testing.T) {
		s := snvFixture("eviltwin", "witch", "artist", "sage", "fanggu")
		s.player("0").Alignment = "good"
		snvRun(t, s, "0", "eviltwin", Command{Targets: []string{"1"}})
		s.Phase = "day"
		s.execute(s.player("0"))
		if s.Winner != "evil" {
			t.Fatal("Казнь доброго обладателя роли Evil Twin должна дать победу злу")
		}
	})
	t.Run("artist_truth_attestation_required", func(t *testing.T) {
		s := snvFixture("artist", "witch", "dreamer", "sage", "fanggu")
		s.Phase = "day"
		if _, err := s.snvCommand(nil, true, Command{Kind: "resolve_ability", PlayerID: "0", Role: "artist", Text: "Вопрос"}); err == nil {
			t.Fatal("Произвольному тексту выдумана истинность")
		}
	})
	t.Run("savant_vortox_both_false", func(t *testing.T) {
		s := snvFixture("savant", "witch", "artist", "sage", "vortox")
		s.Phase = "day"
		c := Command{Kind: "resolve_ability", PlayerID: "0", Role: "savant", Text: "А\nБ", Registration: map[string]string{"first": "true", "second": "false"}}
		if _, err := s.snvCommand(nil, true, c); err == nil {
			t.Fatal("При Вортоксе принят истинный факт Учёного")
		}
		c.Registration["first"] = "false"
		snvDo(t, s, c)
	})
	t.Run("pit_hag_arbitrary_atomic_deaths", func(t *testing.T) {
		s := snvFixture("pithag", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "pithag", Command{Targets: []string{"1"}, Role: "vortox"})
		if s.SNV.ArbitraryNight != s.Day {
			t.Fatal("Не включены произвольные смерти")
		}
		snvDo(t, s, Command{Kind: "arbitrary_deaths", Targets: []string{"4", "2"}})
		if s.player("4").Alive || s.player("2").Alive || s.Winner != "" {
			t.Fatal("Промежуточная смерть старого Демона завершила игру при живом новом")
		}
	})
	t.Run("state_secrets", func(t *testing.T) {
		s := snvFixture("witch", "dreamer", "artist", "sage", "fanggu")
		snvRun(t, s, "0", "witch", Command{Targets: []string{"1"}})
		view := Project(s, "2", false)
		data, _ := json.Marshal(view)
		var raw map[string]any
		_ = json.Unmarshal(data, &raw)
		if raw["snv"] != nil || view.Grimoire != nil {
			t.Fatal("Игроку отправлены скрытые метки")
		}
	})
	t.Run("storyteller_commands_denied", func(t *testing.T) {
		s := snvFixture("artist", "witch", "dreamer", "sage", "fanggu")
		for _, kind := range []string{"resolve_ability", "reaction", "madness", "arbitrary_deaths", "abnormal"} {
			_, err := s.snvCommand(s.player("0"), false, Command{Kind: kind})
			if err != ErrDenied {
				t.Fatalf("%s не запрещена", kind)
			}
		}
	})
}
