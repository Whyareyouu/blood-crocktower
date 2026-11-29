package game

import (
	"fmt"
	"math/rand/v2"
	"strings"
	"unicode/utf8"
)

func (s *State) expansionStorytellerNotes() []string {
	if s.Expansion == nil {
		return nil
	}
	var notes []string
	targetName := func(key string) string {
		if p := s.player(s.Expansion.Targets[key]); p != nil {
			return p.Name
		}
		return ""
	}
	for _, p := range s.Players {
		switch p.Role {
		case "amnesiac":
			if template := s.Expansion.Targets["amnesiac-template|"+p.ID]; template != "" {
				notes = append(notes, fmt.Sprintf("Амнезиак %s считает: %s.", p.Name, template))
			}
			if guess := s.Choices[p.ID]; guess.Ability == "amnesiac" {
				notes = append(notes, fmt.Sprintf("Догадка Амнезиака %s: %s", p.Name, guess.Text))
			}
		case "puzzlemaster":
			if guess := targetName("puzzlemaster-guess|" + p.ID); guess != "" {
				notes = append(notes, fmt.Sprintf("Догадка Головоломщика %s: %s. Пьяный игрок — %s.", p.Name, guess, targetName("puzzlemaster-drunk|"+p.ID)))
			}
		case "harpy":
			if target := targetName("harpy|" + p.ID); target != "" && s.Expansion.Days["harpy|"+p.ID] == s.Day {
				notes = append(notes, fmt.Sprintf("Гарпия %s: %s должен обвинить %s.", p.Name, target, targetName("harpy|"+p.ID+"-accused")))
			}
		case "pixie":
			if target := targetName("pixie|" + p.ID); target != "" && !s.Expansion.Used["pixie|"+p.ID] {
				notes = append(notes, fmt.Sprintf("Пикси %s изображает роль игрока %s.", p.Name, target))
			}
		}
	}
	return notes
}

func (s *State) expansionAmnesiacNight(p *Player, c Command) error {
	x := s.expansionState()
	key := "amnesiac-template|" + p.ID
	if x.Targets[key] == "" {
		options := []string{"Живые злые", "Мёртвые Горожане", "Живые соседи-Горожане"}
		x.Targets[key] = options[rand.IntN(len(options))]
	}
	n := 0
	switch x.Targets[key] {
	case "Живые злые":
		for _, q := range s.Players {
			if q.Alive && !q.Exiled && q.Alignment == "evil" {
				n++
			}
		}
	case "Мёртвые Горожане":
		for _, q := range s.Players {
			if !q.Alive && !q.Exiled && RoleType(q.Role) == "townsfolk" {
				n++
			}
		}
	case "Живые соседи-Горожане":
		for _, q := range s.bmrNeighbors(p) {
			if RoleType(q.Role) == "townsfolk" {
				n++
			}
		}
	}
	return s.snvNumber(p, "amnesiac", n, c.Number, len(s.Players))
}

func (s *State) expansionAmnesiacCommand(p *Player, storyteller bool, c Command) (bool, error) {
	if c.Ability != "amnesiac" || c.Kind != "expansion_ability" && c.Kind != "expansion_resolve" {
		return false, nil
	}
	if s.Program != nil || !s.isDay() {
		return true, ErrDenied
	}
	if c.Kind == "expansion_ability" {
		text := strings.TrimSpace(c.Text)
		if p == nil || !p.Alive || s.shownAbility(p) != "amnesiac" || text == "" || utf8.RuneCountInString(text) > 2000 {
			return true, ErrInvalid
		}
		x := s.expansionState()
		if x.Days["amnesiac-guess|"+p.ID] == s.Day {
			return true, ErrInvalid
		}
		x.Days["amnesiac-guess|"+p.ID] = s.Day
		s.Choices[p.ID] = Command{Kind: c.Kind, Ability: c.Ability, Text: text}
		return true, nil
	}
	if !storyteller {
		return true, ErrDenied
	}
	owner := s.player(c.PlayerID)
	answers := []string{"Холодно", "Тепло", "Горячо", "Точно"}
	if owner == nil || s.shownAbility(owner) != "amnesiac" || s.Choices[owner.ID].Ability != "amnesiac" || c.Number < 0 || c.Number >= len(answers) {
		return true, ErrInvalid
	}
	delete(s.Choices, owner.ID)
	s.info(owner.ID, Information{Role: "amnesiac", Text: answers[c.Number]})
	return true, nil
}

func (s *State) expansionHasAtheist() bool {
	if s.Script != "experimental" || s.Program != nil {
		return false
	}
	for _, p := range s.Players {
		if p.Role == "atheist" && !p.Exiled {
			return true
		}
	}
	return s.Expansion != nil && s.Expansion.Used["atheist-setup"]
}

func (s *State) expansionAtheistTrialOpen() bool {
	return s.Expansion != nil && s.Expansion.Days["storyteller-trial"] == s.Day
}

func (s *State) expansionAtheistCommand(p *Player, storyteller bool, c Command) (bool, error) {
	if c.Ability != "atheist" && c.Ability != "storyteller_trial" && c.Ability != "storyteller_vote" {
		return false, nil
	}
	if c.Kind != "expansion_resolve" && c.Kind != "expansion_ability" {
		return false, nil
	}
	if s.Program != nil {
		return true, ErrDenied
	}
	x := s.expansionState()
	if c.Ability == "atheist" {
		q := s.player(c.TargetID)
		if c.Kind != "expansion_resolve" || !storyteller || !s.expansionHasAtheist() || q == nil || q.Exiled {
			return true, ErrDenied
		}
		if text := strings.TrimSpace(c.Text); text != "" {
			if utf8.RuneCountInString(text) > 2000 {
				return true, ErrInvalid
			}
			s.info(q.ID, Information{Role: "atheist", Text: text})
		} else if c.Yes {
			return true, s.kill(q, "storyteller", false, "")
		} else {
			s.bmrRevive(q)
		}
		return true, nil
	}
	if c.Kind != "expansion_ability" || p == nil || p.Exiled || !s.isDay() {
		return true, ErrInvalid
	}
	if c.Ability == "storyteller_trial" {
		if !p.PublicAlive || !s.expansionCanNominate(p) || s.expansionAtheistTrialOpen() {
			return true, ErrInvalid
		}
		s.Nominators[p.ID] = true
		x.Days["storyteller-trial"] = s.Day
		s.event("announcement", p.ID, "", "Рассказчик выдвинут на казнь.")
		return true, nil
	}
	key := "storyteller-voted|" + p.ID
	if !s.expansionAtheistTrialOpen() || x.Days[key] == s.Day || !p.PublicAlive && !p.GhostVote {
		return true, ErrInvalid
	}
	x.Days[key] = s.Day
	if !p.PublicAlive {
		p.GhostVote = false
	}
	votes := 0
	for _, q := range s.Players {
		if x.Days["storyteller-voted|"+q.ID] == s.Day {
			votes++
		}
	}
	if votes >= max(1, (s.livingVoters()+1)/2) {
		s.event("announcement", "", "", "Рассказчик казнён.")
		winner := "evil"
		if s.expansionHasAtheist() {
			winner = "good"
		}
		s.finish(winner, "Рассказчик казнён.")
	}
	return true, nil
}
