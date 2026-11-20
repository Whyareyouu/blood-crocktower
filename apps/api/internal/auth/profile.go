package auth

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"image"
	_ "image/jpeg"
	"image/png"
	"strings"
	"time"
	"unicode/utf8"

	"blood/apps/api/internal/contracts"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Profile отделён от User: загрузка сессии не читает фотографию и описание.
type Profile struct {
	UserID          string `gorm:"primaryKey;size:64"`
	User            User   `gorm:"constraint:OnDelete:CASCADE"`
	DisplayName     string `gorm:"size:32;not null;default:''"`
	Description     string `gorm:"size:300;not null;default:''"`
	CharacterGender string `gorm:"size:16;not null;default:unspecified"`
	Avatar          []byte `json:"-"`
	AvatarVersion   string `gorm:"size:64;not null;default:''"`
	UpdatedAt       time.Time
}

func profileView(user User, profile Profile) contracts.UserProfile {
	name := profile.DisplayName
	if name == "" {
		name = user.Login
	}
	gender := profile.CharacterGender
	if gender == "" {
		gender = "unspecified"
	}
	view := contracts.UserProfile{User: contracts.User{Id: user.ID, Login: user.Login}, DisplayName: name, Description: profile.Description, CharacterGender: gender, CreatedAt: user.CreatedAt.UTC().Format(time.RFC3339)}
	if profile.AvatarVersion != "" {
		url := "/api/v1/users/me/avatar?v=" + profile.AvatarVersion
		view.AvatarUrl = &url
	}
	return view
}

func (s *Service) Profile(ctx context.Context, userID string) (contracts.UserProfile, error) {
	if userID == "" {
		return contracts.UserProfile{}, ErrSession
	}
	var user User
	if err := s.db.WithContext(ctx).Select("id", "login", "created_at").Where(&User{ID: userID}).Take(&user).Error; err != nil {
		return contracts.UserProfile{}, err
	}
	var profile Profile
	err := s.db.WithContext(ctx).Omit("Avatar", "User").Where(&Profile{UserID: userID}).Take(&profile).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return contracts.UserProfile{}, err
	}
	return profileView(user, profile), nil
}

// normalizeAvatar проверяет размеры до декодирования и пересохраняет только пиксели.
// Метаданные и произвольные байты после изображения не попадают в ответ сервера.
func normalizeAvatar(encoded string) ([]byte, error) {
	if len(encoded) > 6990508 {
		return nil, ErrInvalid
	}
	data, err := base64.StdEncoding.Strict().DecodeString(encoded)
	if err != nil || len(data) > 5*1024*1024 || len(data) == 0 {
		return nil, ErrInvalid
	}
	config, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "png" && format != "jpeg") || config.Width < 1 || config.Height < 1 || config.Width > 1024 || config.Height > 1024 {
		return nil, ErrInvalid
	}
	decoded, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, ErrInvalid
	}
	var normalized bytes.Buffer
	if err := png.Encode(&normalized, decoded); err != nil {
		return nil, err
	}
	return normalized.Bytes(), nil
}

func (s *Service) UpdateProfile(ctx context.Context, userID string, update contracts.ProfileUpdate) (contracts.UserProfile, error) {
	if userID == "" {
		return contracts.UserProfile{}, ErrSession
	}
	update.DisplayName = strings.TrimSpace(update.DisplayName)
	if !utf8.ValidString(update.DisplayName) || !utf8.ValidString(update.Description) || utf8.RuneCountInString(update.DisplayName) < 2 || utf8.RuneCountInString(update.DisplayName) > 32 || utf8.RuneCountInString(update.Description) > 300 || (update.CharacterGender != "unspecified" && update.CharacterGender != "female" && update.CharacterGender != "male") {
		return contracts.UserProfile{}, ErrInvalid
	}
	values := map[string]any{"display_name": update.DisplayName, "description": update.Description, "character_gender": update.CharacterGender}
	if update.Avatar != nil {
		var data []byte
		var err error
		version := ""
		if *update.Avatar != "" {
			data, err = normalizeAvatar(*update.Avatar)
			if err != nil {
				return contracts.UserProfile{}, err
			}
			digest := sha256.Sum256(data)
			version = hex.EncodeToString(digest[:])
		}
		values["avatar"] = data
		values["avatar_version"] = version
	}
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&Profile{UserID: userID}).Error; err != nil {
			return err
		}
		return tx.Model(&Profile{}).Where(&Profile{UserID: userID}).Updates(values).Error
	})
	if err != nil {
		return contracts.UserProfile{}, err
	}
	return s.Profile(ctx, userID)
}

func (s *Service) Avatar(ctx context.Context, userID string) ([]byte, error) {
	if userID == "" {
		return nil, ErrSession
	}
	var profile Profile
	if err := s.db.WithContext(ctx).Select("avatar").Where(&Profile{UserID: userID}).Take(&profile).Error; err != nil {
		return nil, err
	}
	if len(profile.Avatar) == 0 {
		return nil, gorm.ErrRecordNotFound
	}
	return profile.Avatar, nil
}
