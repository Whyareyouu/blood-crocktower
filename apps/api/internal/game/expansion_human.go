package game

import (
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"unicode"
)

func expansionPhrase(text string) string {
	return strings.Join(strings.FieldsFunc(strings.ToLower(text), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	}), " ")
}

// RecordPublicRoleMessage accepts only messages already authorized and saved
// in the room's public chat. The caller owns the room transaction.
func (s *State) RecordPublicRoleMessage(id, text string) bool {
	return s != nil && s.expansionPublicPhrase(s.player(id), text)
}

func (s *State) expansionPublicPhrase(p *Player, text string) bool {
	if s.Script != "experimental" || s.Program != nil || !s.isDay() || s.Winner != "" || s.Contest != nil || s.RecoveryPaused || s.Expansion == nil || p == nil || p.Exiled {
		return false
	}
	x := s.Expansion
	words := strings.Fields(expansionPhrase(text))
	changed := false
	for i := range s.Players {
		owner := &s.Players[i]
		if owner.Role != "mezepheles" && owner.Role != "yaggababble" {
			continue
		}
		key := owner.Role + "|" + owner.ID
		phrase := strings.Fields(expansionPhrase(x.Targets[key]))
		if len(phrase) == 0 || len(phrase) > len(words) || !s.active(owner) {
			continue
		}
		occurrences := 0
		for i := 0; i+len(phrase) <= len(words); i++ {
			if slices.Equal(words[i:i+len(phrase)], phrase) {
				occurrences++
				i += len(phrase) - 1
			}
		}
		if occurrences == 0 {
			continue
		}
		if owner.Role == "mezepheles" && p.Alignment == "good" && !x.Used[key] {
			x.Used[key] = true
			x.Targets[key+"-target"] = p.ID
			x.Days[key] = s.Day + 1
			changed = true
		}
		if owner.Role == "yaggababble" && p.ID == owner.ID {
			x.Days[fmt.Sprintf("%s/%d", key, s.Day)] += occurrences
			changed = true
		}
	}
	return changed
}

func (s *State) expansionHumanNight(p *Player, role string, c Command) (bool, error) {
	if s.Program != nil {
		return false, nil
	}
	key := role + "|" + p.ID
	switch role {
	case "yaggababble", "mezepheles":
		x := s.expansionState()
		if x.Targets[key] == "" {
			phrase := strings.TrimSpace(c.Text)
			if phrase == "" {
				phrases := []string{"трамвай", "одуванчик", "сумерки", "карусель"}
				if role == "yaggababble" {
					phrases = []string{"Сова считает тени", "Скоро пробьют часы", "Ночь расставит всё по местам"}
				}
				phrase = phrases[rand.IntN(len(phrases))]
			}
			normalized := expansionPhrase(phrase)
			if normalized == "" || role == "mezepheles" && strings.Contains(normalized, " ") {
				return true, invalid("Мецефелю требуется одно тайное слово, Ягатрёпу — непустая фраза.")
			}
			x.Targets[key] = phrase
			s.info(p.ID, Information{Role: role, Text: phrase})
			return true, nil
		}
		if !s.active(p) {
			return true, nil
		}
		if role == "mezepheles" {
			if q := s.player(x.Targets[key+"-target"]); q != nil && x.Days[key] == s.Day && s.allowEvilChange(q) {
				q.Alignment = "evil"
				s.info(q.ID, Information{Role: "alignment_change", Text: "Ваша сторона: зло."})
			}
			return true, nil
		}
		limit := x.Days[fmt.Sprintf("%s/%d", key, s.Day-1)]
		if len(c.Targets) == 0 && limit > 0 {
			var options []string
			for _, q := range s.Players {
				if q.Alive && !q.Exiled && q.ID != p.ID {
					options = append(options, q.ID)
				}
			}
			rand.Shuffle(len(options), func(i, j int) { options[i], options[j] = options[j], options[i] })
			c.Targets = options[:rand.IntN(min(limit, len(options))+1)]
		}
		if len(c.Targets) > limit {
			return true, invalid("Число целей ограничено подтверждёнными произнесениями фразы.")
		}
		if err := s.targets(c.Targets, -1, true, ""); err != nil {
			return true, err
		}
		for _, id := range c.Targets {
			q := s.player(id)
			if q.Exiled {
				return true, ErrInvalid
			}
			if err := s.expansionDemonKill(q, c.TargetID); err != nil || s.Winner != "" {
				return true, err
			}
		}
		return true, nil
	case "harpy":
		if err := s.targets(c.Targets, 2, true, ""); err != nil {
			return true, err
		}
		if s.player(c.Targets[0]).Exiled || s.player(c.Targets[1]).Exiled {
			return true, ErrInvalid
		}
		if s.active(p) {
			x := s.expansionState()
			x.Targets[key], x.Targets[key+"-accused"], x.Days[key] = c.Targets[0], c.Targets[1], s.Day
			s.info(c.Targets[0], Information{Role: role, Targets: c.Targets[1:], Text: "Убеждайте остальных, что этот игрок злой."})
		}
		return true, nil
	case "pixie":
		if err := s.targets(c.Targets, 1, false, p.ID); err != nil {
			return true, err
		}
		q := s.player(c.Targets[0])
		learned := q.Role
		if !s.healthy(p) && c.Role != "" {
			learned = c.Role
		}
		if q.Exiled || RoleType(learned) != "townsfolk" || learned == "pixie" {
			return true, invalid("Выберите другого Горожанина в партии.")
		}
		if s.active(p) {
			x := s.expansionState()
			x.Targets[key], x.Targets[key+"-role"] = q.ID, learned
		}
		s.info(p.ID, Information{Role: role, LearnedRole: learned})
		return true, nil
	}
	return false, nil
}

func (s *State) expansionHumanCommand(storyteller bool, c Command) (bool, error) {
	if c.Kind != "expansion_resolve" || s.Program != nil {
		return false, nil
	}
	switch c.Ability {
	case "pixie", "harpy", "mezepheles", "yaggababble":
	default:
		return false, nil
	}
	p := s.player(c.PlayerID)
	if !storyteller || !s.isDay() || p == nil || p.Role != c.Ability || !s.active(p) || s.Expansion == nil {
		return true, ErrDenied
	}
	x := s.Expansion
	key := c.Ability + "|" + p.ID
	switch c.Ability {
	case "pixie":
		q := s.player(x.Targets[key])
		if q == nil || q.Alive || x.Used[key] {
			return true, ErrInvalid
		}
		x.Used[key] = true
		if c.Yes {
			learned := x.Targets[key+"-role"]
			x.Targets["granted|"+p.ID] = learned
			s.info(p.ID, Information{Role: "pixie", LearnedRole: learned, Text: "Вы получили способность этой роли."})
		}
	case "harpy":
		if x.Days[key] != s.Day || x.Targets[key] == "" || len(c.Targets) > 2 {
			return true, ErrInvalid
		}
		if err := s.targets(c.Targets, -1, true, ""); err != nil {
			return true, err
		}
		for _, id := range c.Targets {
			if id != x.Targets[key] && id != x.Targets[key+"-accused"] {
				return true, ErrInvalid
			}
			if err := s.kill(s.player(id), "harpy", false, ""); err != nil || s.Winner != "" {
				return true, err
			}
		}
		delete(x.Days, key)
	case "mezepheles", "yaggababble":
		if x.Targets[key] == "" || c.Ability == "mezepheles" && (s.player(c.TargetID) == nil || s.player(c.TargetID).Alignment != "good" || x.Used[key]) {
			return true, ErrInvalid
		}
		speaker := p
		if c.Ability == "mezepheles" {
			speaker = s.player(c.TargetID)
		}
		s.expansionPublicPhrase(speaker, x.Targets[key])
	}
	return true, nil
}
