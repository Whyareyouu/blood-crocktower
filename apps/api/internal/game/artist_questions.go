package game

import "slices"

type ArtistQuestionOption struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	NeedsPlayer bool   `json:"needsPlayer,omitempty"`
	NeedsRole   bool   `json:"needsRole,omitempty"`
}

type artistQuestion struct {
	ArtistQuestionOption
	truth func(*State, *Player, string) bool
}

var artistQuestions = []artistQuestion{
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "player_evil", Label: "Этот игрок злой?", NeedsPlayer: true},
		truth:                func(_ *State, p *Player, _ string) bool { return p.Alignment == "evil" },
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "player_demon", Label: "Этот игрок — Демон?", NeedsPlayer: true},
		truth:                func(_ *State, p *Player, _ string) bool { return RoleType(p.Role) == "demon" },
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "player_minion", Label: "Этот игрок — Приспешник?", NeedsPlayer: true},
		truth:                func(_ *State, p *Player, _ string) bool { return RoleType(p.Role) == "minion" },
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "player_role", Label: "У игрока эта роль?", NeedsPlayer: true, NeedsRole: true},
		truth:                func(_ *State, p *Player, role string) bool { return p.Role == role },
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "role_in_play", Label: "Эта роль есть в партии?", NeedsRole: true},
		truth: func(s *State, _ *Player, role string) bool {
			return slices.ContainsFunc(s.Players, func(p Player) bool { return !p.Exiled && p.Role == role })
		},
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "living_outsider", Label: "Есть живой Чужак?"},
		truth: func(s *State, _ *Player, _ string) bool {
			return slices.ContainsFunc(s.Players, func(p Player) bool {
				return p.Alive && !p.Exiled && RoleType(p.Role) == "outsider"
			})
		},
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "multiple_living_evil", Label: "Живы хотя бы двое злых?"},
		truth: func(s *State, _ *Player, _ string) bool {
			count := 0
			for _, p := range s.Players {
				if p.Alive && !p.Exiled && p.Alignment == "evil" {
					count++
				}
			}
			return count >= 2
		},
	},
	{
		ArtistQuestionOption: ArtistQuestionOption{ID: "dead_evil", Label: "Кто-то из злых мёртв?"},
		truth: func(s *State, _ *Player, _ string) bool {
			return slices.ContainsFunc(s.Players, func(p Player) bool {
				return !p.Alive && !p.Exiled && p.Alignment == "evil"
			})
		},
	},
}

func artistQuestionOptions() []ArtistQuestionOption {
	options := make([]ArtistQuestionOption, 0, len(artistQuestions))
	for _, q := range artistQuestions {
		options = append(options, q.ArtistQuestionOption)
	}
	return options
}

func (s *State) validateArtistQuestion(c Command) (*artistQuestion, error) {
	if c.Role != "artist" || c.Text != "" || len(c.Statements) != 0 {
		return nil, ErrInvalid
	}
	i := slices.IndexFunc(artistQuestions, func(q artistQuestion) bool { return q.ID == c.QuestionID })
	if i < 0 {
		return nil, ErrInvalid
	}
	q := &artistQuestions[i]
	if q.NeedsPlayer != (c.TargetID != "") || (q.NeedsPlayer && s.player(c.TargetID) == nil) {
		return nil, ErrInvalid
	}
	if q.NeedsRole != (c.QuestionRole != "") {
		return nil, ErrInvalid
	}
	if q.NeedsRole {
		team := RoleType(c.QuestionRole)
		if team == "" || team == "fabled" {
			return nil, ErrInvalid
		}
	}
	return q, nil
}

func (q *artistQuestion) text(p *Player, role string) string {
	text := q.Label
	if p != nil {
		text += "\nИгрок — " + p.Name
	}
	if role != "" {
		text += "\nВыбранная роль — " + roleRussianName(role)
	}
	return text
}
