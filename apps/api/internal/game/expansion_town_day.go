package game

import "fmt"

func (s *State) expansionPrincessExecution(executed *Player) {
	for i := len(s.History) - 1; i >= 0; i-- {
		e := s.History[i]
		if e.Day != s.Day {
			return
		}
		if e.Kind != "nomination" || e.TargetID != executed.ID {
			continue
		}
		p := s.player(e.PlayerID)
		if p != nil && p.ID != executed.ID && s.ability(p) == "princess" {
			firstDay := 1
			if s.Expansion != nil && s.Expansion.Days["princess-first|"+p.ID] > 0 {
				firstDay = s.Expansion.Days["princess-first|"+p.ID]
			}
			if firstDay == s.Day {
				s.expansionState().Days["princess|"+p.ID] = s.Day + 1
			}
		}
		return
	}
}

func (s *State) expansionPrincessProtects() bool {
	if s.Expansion == nil || !s.isNight() {
		return false
	}
	for i := range s.Players {
		p := &s.Players[i]
		if s.Expansion.Days["princess|"+p.ID] == s.Day && s.ability(p) == "princess" && s.active(p) {
			return true
		}
	}
	return false
}

func (s *State) expansionTownDayCommand(p *Player, c Command) (bool, error) {
	if c.Kind != "expansion_ability" || (c.Ability != "alsaahir" && c.Ability != "fisherman") {
		return false, nil
	}
	if p == nil || !p.Alive || p.Exiled || s.Script != "experimental" || !s.isDay() || s.shownAbility(p) != c.Ability {
		return true, ErrInvalid
	}
	x := s.expansionState()
	key := c.Ability + "|" + p.ID
	if c.Ability == "fisherman" {
		if !s.extraOnceAvailable(p, c.Ability, x.Used[key]) {
			return true, nil
		}
		x.Used[key] = true
		s.extraAfterOnceUse(p, c.Ability)
		s.info(p.ID, Information{Role: c.Ability, Text: s.expansionFishermanAdvice(p)})
		return true, nil
	}
	if x.Days[key] == s.Day || len(c.Assignments) == 0 || len(c.Assignments) > len(s.Players) {
		return true, ErrInvalid
	}
	guesses := map[string]string{}
	var text string
	for _, a := range c.Assignments {
		q := s.player(a.PlayerID)
		if q == nil || q.Exiled || guesses[q.ID] != "" || a.ShownRole != "" || a.Alignment != "" || RoleType(a.Role) == "" || RoleType(a.Role) == "fabled" {
			return true, ErrInvalid
		}
		guesses[q.ID] = a.Role
		text += fmt.Sprintf("\n%s — %s", q.Name, roleRussianName(a.Role))
	}
	x.Days[key] = s.Day
	s.event("claim", p.ID, "", "Догадка Аль-Сахера"+text)
	if s.ability(p) != c.Ability || !s.active(p) {
		return true, nil
	}
	correct := 0
	for _, q := range s.Players {
		if q.Exiled || q.Alignment != "evil" || RoleType(q.Role) == "traveller" {
			continue
		}
		if guesses[q.ID] != q.Role {
			return true, nil
		}
		correct++
	}
	if correct == len(guesses) {
		s.finish("good", "Аль-Сахер угадал роли всех злых игроков, кроме Странников.")
	}
	return true, nil
}

func (s *State) expansionFishermanAdvice(p *Player) string {
	if !s.active(p) {
		return "Сосредоточьтесь на публичных заявлениях, сделанных после последней казни."
	}
	for i := range s.Players {
		q := &s.Players[i]
		if q.ID != p.ID && q.Alive && !q.Exiled && q.Alignment == p.Alignment && RoleType(q.Role) == "townsfolk" && !s.healthy(q) {
			return fmt.Sprintf("Перепроверьте сведения игрока %s с другой стороны круга.", q.Name)
		}
	}
	if s.aliveCount() <= 4 {
		for _, q := range s.Players {
			if q.Alive && !q.Exiled && q.Alignment != p.Alignment && RoleType(q.Role) == "demon" {
				return fmt.Sprintf("Сверьте блефы и ночные сведения об игроке %s перед последним голосованием.", q.Name)
			}
		}
	}
	for _, q := range s.Players {
		if q.ID != p.ID && q.Alive && !q.Exiled && q.Alignment == p.Alignment && len(s.Information[q.ID]) > 0 {
			return fmt.Sprintf("Поговорите с игроком %s и сравните его сведения с публичными заявлениями.", q.Name)
		}
	}
	return "Соберите у соседей сведения первой ночи и сравните, где их версии расходятся."
}
