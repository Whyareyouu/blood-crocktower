package game

import "fmt"

// A finite predicate language, not evaluation of untrusted code or free text.
// Validity depends only on public IDs and the full catalog, never actual roles.
type Statement struct {
	Kind     string `json:"kind"`
	PlayerID string `json:"playerId"`
	Value    string `json:"value"`
	Not      bool   `json:"not,omitempty"`
}

func (s *State) validateStatement(st Statement) error {
	if s.player(st.PlayerID) == nil {
		return ErrInvalid
	}
	switch st.Kind {
	case "role":
		if RoleType(st.Value) == "" {
			return ErrInvalid
		}
	case "alignment":
		if st.Value != "good" && st.Value != "evil" {
			return ErrInvalid
		}
	case "alive", "executed":
		if st.Value != "true" && st.Value != "false" {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	return nil
}
func (s *State) statementTruth(st Statement) bool {
	p := s.player(st.PlayerID)
	truth := false
	switch st.Kind {
	case "role":
		truth = p.Role == st.Value
	case "alignment":
		truth = p.Alignment == st.Value
	case "alive":
		truth = p.Alive == (st.Value == "true")
	case "executed":
		truth = (s.ExecutedID == p.ID) == (st.Value == "true")
	}
	return truth != st.Not
}
func (s *State) statementText(st Statement) string {
	name := s.player(st.PlayerID).Name
	text := map[string]string{"role": "роль", "alignment": "сторона", "alive": "фактически жив", "executed": "казнён сегодня"}[st.Kind]
	value := st.Value
	if st.Kind == "role" {
		value = roleRussianName(st.Value)
	}
	if st.Kind == "alignment" {
		value = fabledAlignmentRu(st.Value)
	}
	if st.Value == "true" {
		value = "да"
	}
	if st.Value == "false" {
		value = "нет"
	}
	result := fmt.Sprintf("%s: %s — %s", name, text, value)
	if st.Not {
		result = "Неверно, что " + result
	}
	return result
}

func (s *State) programAbility(actor *Player, c Command) error {
	if !s.isDay() || (c.Role != "artist" && c.Role != "savant") || c.Role != s.shownAbility(actor) {
		return ErrInvalid
	}
	var question *artistQuestion
	if c.QuestionID != "" {
		var err error
		question, err = s.validateArtistQuestion(c)
		if err != nil {
			return err
		}
		c = Command{Kind: "ability", Role: c.Role, QuestionID: c.QuestionID, TargetID: c.TargetID, QuestionRole: c.QuestionRole}
	} else {
		if c.QuestionRole != "" {
			return ErrInvalid
		}
		c = Command{Kind: "ability", Role: c.Role, Text: c.Text, Statements: append([]Statement{}, c.Statements...)}
	}
	s.Choices[actor.ID] = c
	s.recordRequest(actor.ID, c)
	// All participants, including bluffs and spent abilities, receive the same
	// acknowledgement. No public validation depends on actual capability.
	if c.Role == "artist" && question == nil && len(c.Statements) != 1 {
		s.Program.Notes[actor.ID] = blindPause
		s.pauseQuestion(actor.ID, "artist")
		return nil
	}
	if s.Program.Clarifications[actor.ID] == c.Role {
		delete(s.Program.Clarifications, actor.ID)
	}
	s.Program.Notes[actor.ID] = "Запрос сохранён. Информация, предусмотренная способностью, находится в личных сведениях."
	if s.ability(actor) != c.Role || (!actor.Alive && !s.retainsAbilityAfterDeath(actor)) {
		return nil
	}
	x := s.snvState()
	if c.Role == "artist" {
		if !s.extraOnceAvailable(actor, "artist", x.Used[actor.ID+"|artist"]) {
			return nil
		}
		var truth bool
		var text string
		if question != nil {
			target := s.player(c.TargetID)
			truth = question.truth(s, target, c.QuestionRole)
			text = question.text(target, c.QuestionRole)
		} else {
			truth = s.statementTruth(c.Statements[0])
			text = "Проверенное утверждение: " + s.statementText(c.Statements[0])
		}
		resolve := Command{Kind: "resolve_ability", PlayerID: actor.ID, Role: "artist", Text: text, Registration: map[string]string{"truth": fmt.Sprint(truth)}, Yes: s.rng(fmt.Sprintf("artist/%s/%d", actor.ID, s.Day)).IntN(2) == 1}
		previous := len(s.Information[actor.ID])
		if _, err := s.snvCommand(nil, true, resolve); err != nil {
			s.pauseProgram()
		}
		if len(s.Information[actor.ID]) > previous {
			s.Information[actor.ID][len(s.Information[actor.ID])-1].Text = text
		}
		return nil
	}
	key := fmt.Sprintf("%s|savant|%d", actor.ID, s.Day)
	if !s.extraOnceAvailable(actor, "savant", x.Used[key]) {
		return nil
	}
	first, second := s.programSavantStatements(actor, key)
	_, err := s.snvCommand(nil, true, Command{
		Kind: "resolve_ability", PlayerID: actor.ID, Role: "savant",
		Text:         s.statementText(first) + "\n" + s.statementText(second),
		Registration: map[string]string{"first": fmt.Sprint(s.statementTruth(first)), "second": fmt.Sprint(s.statementTruth(second))},
	})
	if err != nil {
		s.pauseProgram()
	}
	return nil
}

func (s *State) programSavantStatements(actor *Player, key string) (Statement, Statement) {
	rng := s.rng(key)
	players := make([]Player, 0, len(s.Players))
	for _, p := range s.Players {
		if p.ID != actor.ID && !p.Exiled {
			players = append(players, p)
		}
	}
	rng.Shuffle(len(players), func(i, j int) { players[i], players[j] = players[j], players[i] })
	roles := append(s.pool("townsfolk"), s.pool("outsider")...)
	roles = append(roles, s.pool("minion")...)
	roles = append(roles, s.pool("demon")...)
	facts := [2]Statement{}
	for i, want := range [2]bool{!s.snvFalseInfo(actor), false} {
		p := players[i]
		kind, values := "alignment", []string{"good", "evil"}
		if rng.IntN(2) == 1 && RoleType(p.Role) != "traveller" {
			kind, values = "role", roles
			if want {
				values = []string{p.Role}
			}
		}
		options := make([]Statement, 0, len(values))
		for _, value := range values {
			fact := Statement{Kind: kind, PlayerID: p.ID, Value: value}
			if s.statementTruth(fact) == want {
				options = append(options, fact)
			}
		}
		facts[i] = options[rng.IntN(len(options))]
	}
	if rng.IntN(2) == 1 {
		facts[0], facts[1] = facts[1], facts[0]
	}
	return facts[0], facts[1]
}
