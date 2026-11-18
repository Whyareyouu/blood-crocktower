package game

import (
	"embed"
	"encoding/json"
)

//go:embed catalog.json
var roleFiles embed.FS

type roleMetadata struct {
	NameRu  string `json:"nameRu"`
	ID      string `json:"id"`
	Team    string `json:"team"`
	Edition string `json:"edition"`
	Night   struct {
		First *int `json:"firstNight"`
		Other *int `json:"otherNight"`
	} `json:"night"`
}

var roleCatalog map[string]roleMetadata
var nightOrder struct {
	First []string `json:"firstNight"`
	Other []string `json:"otherNight"`
}

func init() {
	data, err := roleFiles.ReadFile("catalog.json")
	if err != nil {
		panic(err)
	}
	var catalog struct {
		Roles      []roleMetadata  `json:"roles"`
		NightOrder json.RawMessage `json:"nightOrder"`
	}
	if err := json.Unmarshal(data, &catalog); err != nil {
		panic(err)
	}
	roleCatalog = map[string]roleMetadata{}
	for _, r := range catalog.Roles {
		roleCatalog[r.ID] = r
	}
	if err := json.Unmarshal(catalog.NightOrder, &nightOrder); err != nil {
		panic(err)
	}
}
func RoleType(role string) string        { return roleCatalog[role].Team }
func roleRussianName(role string) string { return roleCatalog[role].NameRu }
func scriptEdition(script string) string {
	switch script {
	case "", "trouble_brewing":
		return "tb"
	case "bad_moon_rising":
		return "bmr"
	case "sects_and_violets":
		return "snv"
	}
	return ""
}
func (s *State) roleOnScript(role string) bool {
	return RoleType(role) != "" && (s.Script == "" || roleCatalog[role].Edition == scriptEdition(s.Script))
}
func (s *State) healthy(p *Player) bool {
	return p != nil && !p.Exiled && (s.extraSober(p) || (healthy(p) && !s.bmrImpaired(p) && !s.snvImpaired(p) && !s.extraImpaired(p)))
}
func (s *State) active(p *Player) bool {
	return p != nil && (p.Alive || s.extraCanActDead(p)) && s.healthy(p)
}
func (s *State) ability(p *Player) string {
	if p == nil {
		return ""
	}
	if p.Role == "apprentice" && s.Extra != nil && s.Extra.Abilities[p.ID] != "" {
		return s.Extra.Abilities[p.ID]
	}
	if p.Role == "philosopher" && s.SNV != nil && s.SNV.Abilities[p.ID] != "" {
		return s.SNV.Abilities[p.ID]
	}
	return p.Role
}
func (s *State) allowEvilChange(p *Player) bool {
	if p == nil {
		return false
	}
	if !s.hasFabled("spiritofivory") || p.Alignment == "evil" || RoleType(p.Role) == "traveller" {
		return true
	}
	baseline, current := 0, 0
	if s.Extra != nil && s.Extra.InitialEvil != nil {
		for _, evil := range s.Extra.InitialEvil {
			if evil {
				baseline++
			}
		}
	} else {
		for _, q := range s.Players {
			if RoleType(q.Role) != "traveller" && (RoleType(q.Role) == "minion" || RoleType(q.Role) == "demon") {
				baseline++
			}
		}
	}
	for _, q := range s.Players {
		if RoleType(q.Role) != "traveller" && q.Alignment == "evil" {
			current++
		}
	}
	return current < baseline+1
}
func (s *State) captureInitialEvil() {
	e := s.extras()
	if s.Phase != "preparation" && e.InitialEvil != nil {
		return
	}
	e.InitialEvil = map[string]bool{}
	for _, p := range s.Players {
		if RoleType(p.Role) != "traveller" && p.Alignment == "evil" {
			e.InitialEvil[p.ID] = true
		}
	}
}
func NewForScript(script string, players []Player, assignments []Assignment, bluffs []string, redHerring string) (*State, error) {
	if scriptEdition(script) == "" {
		return nil, invalid("Неизвестный сценарий.")
	}
	s, err := New(players, nil, nil, redHerring)
	if err != nil {
		return nil, err
	}
	s.Script = script
	if len(assignments) > 0 {
		if err = s.configure(assignments, bluffs, redHerring); err != nil {
			return nil, err
		}
	}
	return s, nil
}
