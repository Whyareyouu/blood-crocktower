package game

import (
	"encoding/json"
	"fmt"
	"slices"
	"sync"
)

var catalogInitialization sync.Once

type roleMetadata struct {
	NameRu          string `json:"nameRu"`
	ID              string `json:"id"`
	Team            string `json:"team"`
	Edition         string `json:"edition"`
	AdaptationLevel string `json:"adaptationLevel,omitempty"`
	Night           struct {
		First *int `json:"firstNight"`
		Other *int `json:"otherNight"`
	} `json:"night"`
}

var roleCatalog map[string]roleMetadata
var nightOrder struct {
	First []string `json:"firstNight"`
	Other []string `json:"otherNight"`
}

// LoadCatalog вызывается один раз при старте после загрузки данных из БД.
func LoadCatalog(data []byte) error {
	var catalog struct {
		Roles      []roleMetadata `json:"roles"`
		NightOrder struct {
			First []string `json:"firstNight"`
			Other []string `json:"otherNight"`
		} `json:"nightOrder"`
	}
	if err := json.Unmarshal(data, &catalog); err != nil {
		return err
	}
	roles := map[string]roleMetadata{}
	baseCount := 0
	for _, r := range catalog.Roles {
		switch r.Edition {
		case "tb", "bmr", "snv", "fabled":
			baseCount++
		case "carousel":
			if !expansionRoleImplemented(r.ID) {
				continue
			}
		default:
			continue
		}
		if r.ID == "" || r.Team == "" || r.NameRu == "" || roles[r.ID].ID != "" {
			return fmt.Errorf("неверная карточка в БД")
		}
		roles[r.ID] = r
	}
	excludedStep := func(id string) bool {
		switch id {
		case "dusk", "minioninfo", "demoninfo", "dawn":
			return false
		}
		_, supported := roles[id]
		return !supported
	}
	first := slices.DeleteFunc(catalog.NightOrder.First, excludedStep)
	other := slices.DeleteFunc(catalog.NightOrder.Other, excludedStep)
	if baseCount != 99 || len(first) == 0 || len(other) == 0 {
		return fmt.Errorf("неполные данные правил в БД")
	}
	catalogInitialization.Do(func() {
		roleCatalog = roles
		nightOrder.First = first
		nightOrder.Other = other
	})
	return nil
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
	case "experimental":
		return "carousel"
	}
	return ""
}
func (s *State) roleOnScript(role string) bool {
	metadata, ok := roleCatalog[role]
	return ok && (s.Script == "" || metadata.Edition == scriptEdition(s.Script) || (s.Script == "experimental" && metadata.Edition == "tb"))
}
func (s *State) healthy(p *Player) bool {
	return s.healthyWithBMRPath(p, nil)
}

// A poison source can itself depend on an effect checked by another role family.
// Keep the BMR path across those calls to avoid following the same cycle twice.
func (s *State) healthyWithBMRPath(p *Player, path map[string]bool) bool {
	if p == nil || p.Exiled || p.Role == "marionette" || p.ID == s.fictionalAbilityOwner {
		return false
	}
	if p.ID == s.independentAbilityOwner || s.extraSober(p) {
		return true
	}
	return healthy(p) && !s.storytellerEffect(p, "poison") && !s.storytellerEffect(p, "drunk") &&
		!s.bmrImpairedSeen(p, path) && !s.snvImpairedWithBMRPath(p, path) &&
		!s.extraImpaired(p) && !s.expansionTownImpairedWithBMRPath(p, path) &&
		!s.expansionOutsiderImpaired(p, path) && !s.expansionGrantImpaired(p)
}
func (s *State) active(p *Player) bool {
	return p != nil && (p.Alive || s.extraCanActDead(p)) && s.healthy(p)
}
func (s *State) ability(p *Player) string {
	if p == nil {
		return ""
	}
	if (p.Role == "pixie" || p.Role == "alchemist" || p.Role == "cannibal") && s.Expansion != nil {
		if role := s.Expansion.Targets["granted|"+p.ID]; role != "" {
			return role
		}
	}
	if p.Role == "apprentice" && s.Extra != nil && s.Extra.Abilities[p.ID] != "" {
		return s.Extra.Abilities[p.ID]
	}
	if p.Role == "philosopher" && s.SNV != nil && s.SNV.Abilities[p.ID] != "" {
		return s.SNV.Abilities[p.ID]
	}
	return p.Role
}

func (s *State) hasAbility(p *Player, role string) bool {
	return p != nil && (s.ability(p) == role ||
		p.Role == "hermit" && role != "hermit" && RoleType(role) == "outsider" && s.roleOnScript(role))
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
