// Package catalog хранит версионируемый справочник в PostgreSQL через GORM.
package catalog

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"

	"blood/apps/api/internal/contracts"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Исходные данные используются только миграцией, HTTP читает записи БД.
//
//go:embed data/catalog.json
var seed []byte

type Dataset struct {
	ID             string         `gorm:"primaryKey;size:32"`
	RulesetVersion string         `gorm:"not null"`
	Metadata       map[string]any `gorm:"serializer:json;type:jsonb;not null"`
}

type RoleRecord struct {
	ID       string         `gorm:"primaryKey;size:64"`
	Position int            `gorm:"not null;uniqueIndex"`
	Document map[string]any `gorm:"serializer:json;type:jsonb;not null"`
}

func Seed(tx *gorm.DB) error {
	dataset, records, err := loadSeed()
	if err != nil {
		return err
	}
	if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&dataset).Error; err != nil {
		return err
	}
	return tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&records).Error
}

// BackfillAbilityTypes adds the classification to role documents in existing databases.
func BackfillAbilityTypes(tx *gorm.DB) error {
	_, source, err := loadSeed()
	if err != nil {
		return err
	}
	abilityTypes := make(map[string]string, len(source))
	for _, role := range source {
		abilityType, _ := role.Document["abilityType"].(string)
		switch contracts.CatalogAbilityType(abilityType) {
		case contracts.CatalogAbilityTypeActive, contracts.CatalogAbilityTypePassive, contracts.CatalogAbilityTypeMixed:
			abilityTypes[role.ID] = abilityType
		default:
			return fmt.Errorf("карточка %s: неверный тип способности", role.ID)
		}
	}
	var records []RoleRecord
	if err := tx.Find(&records).Error; err != nil {
		return err
	}
	for i := range records {
		record := &records[i]
		abilityType, ok := abilityTypes[record.ID]
		if !ok {
			return fmt.Errorf("карточка %s: отсутствует исходный тип способности", record.ID)
		}
		if record.Document["abilityType"] == abilityType {
			continue
		}
		record.Document["abilityType"] = abilityType
		if err := tx.Select("Document").Updates(record).Error; err != nil {
			return err
		}
	}
	return nil
}

func loadSeed() (Dataset, []RoleRecord, error) {
	var document map[string]any
	if err := json.Unmarshal(seed, &document); err != nil {
		return Dataset{}, nil, err
	}
	roles, ok := document["roles"].([]any)
	if !ok || len(roles) != 99 {
		return Dataset{}, nil, errors.New("неполный исходный каталог")
	}
	records := make([]RoleRecord, 0, len(roles))
	seen := map[string]bool{}
	for position, item := range roles {
		role, ok := item.(map[string]any)
		if !ok {
			return Dataset{}, nil, errors.New("некорректная карточка персонажа")
		}
		id, ok := role["id"].(string)
		if !ok || id == "" || seen[id] {
			return Dataset{}, nil, errors.New("неверный или повторный идентификатор персонажа")
		}
		seen[id] = true
		records = append(records, RoleRecord{ID: id, Position: position, Document: role})
	}
	version, ok := document["rulesetVersion"].(string)
	if !ok || version == "" {
		return Dataset{}, nil, errors.New("отсутствует версия каталога")
	}
	delete(document, "roles")
	return Dataset{ID: "base", RulesetVersion: version, Metadata: document}, records, nil
}

type Service struct{ db *gorm.DB }

func New(db *gorm.DB) *Service { return &Service{db: db} }

func (s *Service) Public(ctx context.Context) (contracts.RulesCatalog, error) {
	var dataset Dataset
	if err := s.db.WithContext(ctx).Where(&Dataset{ID: "base"}).Take(&dataset).Error; err != nil {
		return contracts.RulesCatalog{}, err
	}
	var records []RoleRecord
	if err := s.db.WithContext(ctx).Order("position").Find(&records).Error; err != nil {
		return contracts.RulesCatalog{}, err
	}
	if len(records) == 0 {
		return contracts.RulesCatalog{}, errors.New("каталог не заполнен")
	}
	view := contracts.RulesCatalog{RulesetVersion: dataset.RulesetVersion, Roles: make([]contracts.CatalogRole, 0, len(records)), Mechanics: []contracts.CatalogMechanic{}}
	for _, record := range records {
		var role contracts.CatalogRole
		if err := project(record.Document, &role); err != nil {
			return contracts.RulesCatalog{}, fmt.Errorf("карточка %s: %w", record.ID, err)
		}
		view.Roles = append(view.Roles, role)
	}
	if err := project(dataset.Metadata["mechanics"], &view.Mechanics); err != nil {
		return contracts.RulesCatalog{}, err
	}
	return view, nil
}

func project(source any, target any) error {
	data, err := json.Marshal(source)
	if err != nil {
		return err
	}
	return json.Unmarshal(data, target)
}
