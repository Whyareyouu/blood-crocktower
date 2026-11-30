package game

import (
	"math/rand/v2"
	"strconv"
	"time"
)

type ExpansionContest struct {
	Kind      string            `json:"kind"`
	Target    string            `json:"target,omitempty"`
	Opponent  string            `json:"opponent,omitempty"`
	Winner    string            `json:"winner,omitempty"`
	Choices   map[string]string `json:"choices"`
	ExpiresAt time.Time         `json:"expiresAt"`
	PausedAt  time.Time         `json:"pausedAt,omitempty"`
}

type ExpansionContestView struct {
	Kind      string   `json:"kind"`
	ExpiresAt string   `json:"expiresAt"`
	Targets   []string `json:"targets"`
	CanAct    bool     `json:"canAct"`
	Paused    bool     `json:"paused,omitempty"`
}

func (s *State) expansionStartContest(kind string, duration time.Duration) *ExpansionContest {
	x := &ExpansionContest{Kind: kind, ExpiresAt: time.Now().Add(duration), Choices: map[string]string{}}
	s.Contest = x
	return x
}

func (s *State) expansionContestView(id string, storyteller bool) *ExpansionContestView {
	x := s.Contest
	if x == nil {
		return nil
	}
	view := &ExpansionContestView{Kind: x.Kind, ExpiresAt: x.ExpiresAt.UTC().Format(time.RFC3339Nano), Targets: []string{}, Paused: !x.PausedAt.IsZero()}
	p := s.player(id)
	switch x.Kind {
	case "psychopath":
		view.Targets = []string{x.Target, x.Opponent}
		view.CanAct = p != nil && !p.Exiled && (id == x.Target || id == x.Opponent) && x.Choices[id] == ""
	case "boomdandy":
		for _, q := range s.Players {
			if q.PublicAlive && !q.Exiled && RoleType(q.Role) != "traveller" {
				view.Targets = append(view.Targets, q.ID)
			}
		}
		view.CanAct = p != nil && !p.Exiled
	case "politician":
		view.CanAct = storyteller || s.Program != nil && s.Program.ModeratorID == id
		if view.CanAct {
			for _, q := range s.Players {
				if !q.Exiled {
					view.Targets = append(view.Targets, q.ID)
				}
			}
		}
	}
	return view
}

func (s *State) expansionPauseContest(paused bool, now time.Time) {
	if x := s.Contest; x != nil {
		timer := ProgramWindow{ExpiresAt: x.ExpiresAt, PausedAt: x.PausedAt}
		timer.setPaused(paused, now)
		x.ExpiresAt, x.PausedAt = timer.ExpiresAt, timer.PausedAt
	}
}

func (s *State) expansionContestCommand(id string, storyteller bool, c Command, now time.Time) error {
	x := s.Contest
	if x == nil || c.Kind != "expansion_ability" || c.Ability != "contest" || !x.PausedAt.IsZero() || !now.Before(x.ExpiresAt) {
		return ErrInvalid
	}
	if view := s.expansionContestView(id, storyteller); view == nil || !view.CanAct {
		return ErrDenied
	}
	switch x.Kind {
	case "psychopath":
		if c.Number < 0 || c.Number > 2 {
			return ErrInvalid
		}
		x.Choices[id] = strconv.Itoa(c.Number)
		if x.Choices[x.Target] != "" && x.Choices[x.Opponent] != "" {
			s.expansionResolveContest()
		}
	case "boomdandy":
		q := s.player(c.TargetID)
		if q == nil || !q.PublicAlive || q.Exiled || RoleType(q.Role) == "traveller" {
			return ErrInvalid
		}
		x.Choices[id] = q.ID
	case "politician":
		if c.TargetID != "" && (s.player(c.TargetID) == nil || s.player(c.TargetID).Exiled) {
			return ErrInvalid
		}
		x.Target = c.TargetID
		s.expansionResolveContest()
	}
	return nil
}

func (s *State) expansionResolveContest() {
	x := s.Contest
	s.Contest = nil
	if x == nil {
		return
	}
	switch x.Kind {
	case "psychopath":
		nominator, _ := strconv.Atoi(x.Choices[x.Opponent])
		psychopath, _ := strconv.Atoi(x.Choices[x.Target])
		random := rand.IntN
		if s.Program != nil {
			random = s.rng("psychopath/" + s.decisionKey()).IntN
		}
		if x.Choices[x.Opponent] == "" {
			nominator = random(3)
		}
		if x.Choices[x.Target] == "" {
			psychopath = random(3)
		}
		if (nominator-psychopath+3)%3 == 1 {
			s.expansionResolveExecution(s.player(x.Target))
		} else {
			s.event("announcement", x.Target, "", "Психопат пережил казнь.")
		}
	case "boomdandy":
		counts := map[string]int{}
		for _, vote := range x.Choices {
			counts[vote]++
		}
		most, tied := 0, false
		var victim *Player
		for i := range s.Players {
			q := &s.Players[i]
			if votes := counts[q.ID]; votes > most {
				victim, most, tied = q, votes, false
			} else if votes > 0 && votes == most {
				tied = true
			}
		}
		if victim != nil && !tied {
			_ = s.kill(victim, "boomdandy", false, "")
		}
	case "politician":
		if p := s.player(x.Target); p != nil && s.hasAbility(p, "politician") && s.healthy(p) && p.Alignment != x.Winner {
			p.Alignment = x.Winner
			s.event("announcement", p.ID, "", "Политик перешёл на победившую сторону.")
		}
		s.finalizeWinner(x.Winner)
	}
	if s.Winner == "" && s.Contest == nil {
		s.Phase = "dusk"
	}
}

func (s *State) expansionExecutionContest(p *Player) bool {
	if !s.active(p) {
		return false
	}
	switch s.ability(p) {
	case "psychopath":
		if s.expansionBabyHolder(p) {
			return false
		}
		x := s.expansionStartContest("psychopath", 15*time.Second)
		x.Target = p.ID
		for i := len(s.History) - 1; i >= 0; i-- {
			event := s.History[i]
			if event.Day != s.Day {
				break
			}
			if event.Kind == "nomination" && event.TargetID == p.ID && event.PlayerID != p.ID {
				x.Opponent = event.PlayerID
				break
			}
		}
		s.event("announcement", p.ID, x.Opponent, "Психопат играет в камень, ножницы, бумагу.")
		return true
	case "boomdandy":
		s.event("announcement", p.ID, "", "Подрывник взорвался.")
		s.suppressVictory = true
		s.expansionResolveExecution(p)
		var candidates []*Player
		for i := range s.Players {
			q := &s.Players[i]
			if q.Alive && !q.Exiled && RoleType(q.Role) != "traveller" && !s.expansionIsDemon(q) {
				candidates = append(candidates, q)
			}
		}
		shuffle := rand.Shuffle
		if s.Program != nil {
			shuffle = s.rng("boomdandy/" + s.decisionKey()).Shuffle
		}
		shuffle(len(candidates), func(i, j int) { candidates[i], candidates[j] = candidates[j], candidates[i] })
		for _, victim := range candidates {
			if s.aliveCount() <= 3 {
				break
			}
			_ = s.kill(victim, "boomdandy", false, "")
		}
		s.suppressVictory = false
		s.checkVictory()
		if s.Winner == "" && s.Contest == nil {
			s.expansionStartContest("boomdandy", 10*time.Second)
		}
		return true
	}
	return false
}

func (s *State) expansionPsychopathCommand(p *Player, c Command) (bool, error) {
	if c.Kind != "expansion_ability" || c.Ability != "psychopath" {
		return false, nil
	}
	q := s.player(c.TargetID)
	if p == nil || !p.Alive || s.Phase != "day" || len(s.Nominators) != 0 || s.shownAbility(p) != "psychopath" || q == nil || q.Exiled || !q.PublicAlive {
		return true, ErrInvalid
	}
	x := s.expansionState()
	key := "psychopath|" + p.ID
	if x.Days[key] == s.Day {
		return true, ErrInvalid
	}
	x.Days[key] = s.Day
	s.event("announcement", p.ID, q.ID, "Психопат выбирает жертву.")
	if s.ability(p) == "psychopath" && s.active(p) {
		return true, s.kill(q, "psychopath", false, "")
	}
	return true, nil
}
