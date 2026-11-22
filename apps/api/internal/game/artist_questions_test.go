package game

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
)

func TestProgramArtistQuestions(t *testing.T) {
	for _, test := range []struct {
		question string
		player   string
		role     string
		yes      bool
	}{
		{question: "player_evil", player: "1", yes: false},
		{question: "player_demon", player: "3", yes: true},
		{question: "player_minion", player: "1", yes: true},
		{question: "player_role", player: "1", role: "witch", yes: true},
		{question: "player_role", player: "1", role: "sage", yes: false},
		{question: "role_in_play", role: "mutant", yes: true},
		{question: "role_in_play", role: "barber", yes: false},
		{question: "living_outsider", yes: false},
		{question: "multiple_living_evil", yes: true},
		{question: "dead_evil", yes: true},
	} {
		t.Run(fmt.Sprintf("%s/%t", test.question, test.yes), func(t *testing.T) {
			s := snvFixture("artist", "witch", "mutant", "fanggu", "sage", "barber")
			s.Phase = "day"
			s.player("1").Alignment = "good"
			s.player("2").Alignment = "evil"
			s.player("2").Alive = false
			s.player("4").Alignment = "evil"
			s.player("5").Exiled = true
			if options := Project(s, "0", false).Self.ArtistQuestions; len(options) != 0 {
				t.Fatal("Список вопросов выдан в ручной партии")
			}
			attachProgram(s)
			s.Program.ModeratorID = "1"

			options := Project(s, "0", false).Self.ArtistQuestions
			index := slices.IndexFunc(options, func(q ArtistQuestionOption) bool { return q.ID == test.question })
			if index < 0 {
				t.Fatal("Вопрос отсутствует в списке")
			}
			c := Command{
				Kind: "ability", Role: "artist", QuestionID: test.question, TargetID: test.player,
				QuestionRole: test.role, Registration: map[string]string{"truth": fmt.Sprint(!test.yes)},
			}
			programOK(t, s, "0", c)
			self := Project(s, "0", false).Self
			if s.Program.Paused || len(self.Information) != 1 {
				t.Fatalf("Ответ не выдан сразу: %+v", self.Information)
			}
			info := self.Information[0]
			if info.Role != "artist" || info.Yes == nil || *info.Yes != test.yes || !strings.HasPrefix(info.Text, options[index].Label) {
				t.Fatalf("Неверный ответ: %+v", info)
			}
			if self.Choice == nil || self.Choice.QuestionID != test.question || self.Choice.Registration != nil {
				t.Fatalf("Неверно сохранён вопрос: %+v", self.Choice)
			}
			programOK(t, s, "0", c)
			if len(s.Information["0"]) != 1 || len(s.History) != 0 {
				t.Fatal("Повтор выдал второй ответ или попал в публичную историю")
			}
			moderator := Project(s, "1", false)
			if moderator.Grimoire != nil || moderator.Self.Choice != nil ||
				len(moderator.Self.Information) != 0 || len(moderator.Self.ArtistQuestions) != 0 {
				t.Fatal("Выбор или ответ раскрыт модератору")
			}
		})
	}
}

func TestProgramArtistQuestionValidation(t *testing.T) {
	s := snvFixture("artist", "drunk", "savant", "witch", "vortox")
	s.Phase = "day"
	s.player("1").ShownRole = "artist"
	attachProgram(s)
	for _, c := range []Command{
		{Role: "artist", QuestionID: "unknown"},
		{Role: "artist", QuestionID: "player_role", TargetID: "1"},
		{Role: "artist", QuestionID: "player_demon", TargetID: "unknown"},
		{Role: "artist", QuestionID: "role_in_play", QuestionRole: "unknown"},
		{Role: "artist", QuestionID: "role_in_play", QuestionRole: "fibbin"},
		{Role: "artist", QuestionID: "dead_evil", TargetID: "1"},
		{Role: "artist", QuestionID: "dead_evil", Text: "Другой вопрос"},
		{Role: "artist", QuestionID: "dead_evil", Statements: []Statement{{Kind: "alive", PlayerID: "1", Value: "true"}}},
		{Role: "artist", QuestionRole: "artist"},
	} {
		c.Kind = "ability"
		for _, id := range []string{"0", "1"} {
			if err := ApplyProgram(s, id, c); !errors.Is(err, ErrInvalid) {
				t.Fatalf("Некорректный вопрос принят: %+v, %v", c, err)
			}
		}
	}
	c := Command{Kind: "ability", Role: "artist", QuestionID: "player_demon", TargetID: "4"}
	s.Phase = "night"
	if err := ApplyProgram(s, "0", c); !errors.Is(err, ErrInvalid) {
		t.Fatalf("Вопрос принят ночью: %v", err)
	}
	s.Phase = "day"
	if len(s.Program.Requests) != 0 || s.Program.Paused {
		t.Fatal("Отклонённый запрос изменил состояние партии")
	}
	if err := ApplyProgram(s, "2", c); !errors.Is(err, ErrInvalid) {
		t.Fatalf("Учёный смог задать вопрос Художника: %v", err)
	}
	if !slices.Equal(Project(s, "0", false).Self.ArtistQuestions, Project(s, "1", false).Self.ArtistQuestions) {
		t.Fatal("Список вопросов раскрывает настоящую роль")
	}
	programOK(t, s, "1", c)
	programOK(t, s, "0", c)
	if len(s.Information["1"]) != 0 || s.Program.Notes["0"] != s.Program.Notes["1"] {
		t.Fatal("Подтверждение заявки раскрывает настоящую роль")
	}
	if info := snvLast(t, s, "0"); info.Yes == nil || *info.Yes {
		t.Fatal("Вортокс должен обратить истинный ответ на вопрос")
	}
}
