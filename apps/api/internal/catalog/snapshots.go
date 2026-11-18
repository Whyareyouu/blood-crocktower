package catalog

import (
	"context"
	"embed"
	"encoding/json"
	"path"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

//go:embed data/upstream/*.json
var sourceFiles embed.FS

type SourceSnapshot struct {
	ID      string `gorm:"primaryKey;size:64"`
	Content []byte `gorm:"not null"`
}

func SeedSnapshots(tx *gorm.DB) error {
	entries, err := sourceFiles.ReadDir("data/upstream")
	if err != nil {
		return err
	}
	for _, entry := range entries {
		data, err := sourceFiles.ReadFile("data/upstream/" + entry.Name())
		if err != nil {
			return err
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&SourceSnapshot{ID: path.Base(entry.Name()), Content: data}).Error; err != nil {
			return err
		}
	}
	return nil
}

// EngineData собирает данные движка исключительно из PostgreSQL.
func (s *Service) EngineData(ctx context.Context) ([]byte, error) {
	var dataset Dataset
	if err := s.db.WithContext(ctx).Where(&Dataset{ID: "base"}).Take(&dataset).Error; err != nil {
		return nil, err
	}
	var records []RoleRecord
	if err := s.db.WithContext(ctx).Order("position").Find(&records).Error; err != nil {
		return nil, err
	}
	roles := make([]map[string]any, 0, len(records))
	for _, record := range records {
		roles = append(roles, record.Document)
	}
	return json.Marshal(map[string]any{"roles": roles, "nightOrder": dataset.Metadata["nightOrder"]})
}
