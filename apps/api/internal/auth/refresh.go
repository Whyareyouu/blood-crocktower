package auth

import (
	"context"
	"errors"
	"time"

	"blood/apps/api/internal/contracts"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const RefreshLifetime = 30 * 24 * time.Hour

var ErrAccessExpired = errors.Join(ErrSession, errors.New("access-токен истёк"))

type TokenPair struct{ Access, Refresh string }

type RefreshToken struct {
	TokenHash  string    `gorm:"primaryKey;size:64" json:"-"`
	FamilyID   string    `gorm:"size:64;not null;index"`
	UserID     string    `gorm:"size:64;not null;index"`
	AccessHash string    `gorm:"size:64;not null"`
	ExpiresAt  time.Time `gorm:"not null;index"`
	ConsumedAt *time.Time
	CreatedAt  time.Time
}

func revokeFamily(tx *gorm.DB, family string) error {
	if family == "" {
		return nil
	}
	if err := tx.Where(&Session{DeviceID: family}).Delete(&Session{}).Error; err != nil {
		return err
	}
	return tx.Where(&RefreshToken{FamilyID: family}).Delete(&RefreshToken{}).Error
}

func revokeAccess(tx *gorm.DB, token string) error {
	if token == "" {
		return nil
	}
	var session Session
	if err := tx.Where(&Session{TokenHash: Digest(token)}).Take(&session).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	if err := revokeFamily(tx, session.DeviceID); err != nil {
		return err
	}
	return tx.Where(&Session{TokenHash: Digest(token)}).Delete(&Session{}).Error
}

func revokeRefresh(tx *gorm.DB, token string) error {
	if token == "" {
		return nil
	}
	var record RefreshToken
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where(&RefreshToken{TokenHash: Digest(token)}).Take(&record).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	return revokeFamily(tx, record.FamilyID)
}

func (s *Service) Refresh(ctx context.Context, token string) (contracts.Session, TokenPair, error) {
	if len(token) != 43 {
		return contracts.Session{}, TokenPair{}, ErrSession
	}
	pair := TokenPair{Access: RandomToken(), Refresh: RandomToken()}
	var view contracts.Session
	invalid := false
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var record RefreshToken
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where(&RefreshToken{TokenHash: Digest(token)}).Take(&record).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrSession
			}
			return err
		}
		now := time.Now().UTC()
		if record.ConsumedAt != nil || !record.ExpiresAt.After(now) {
			invalid = true
			return revokeFamily(tx, record.FamilyID)
		}
		var user User
		if err := tx.Where(&User{ID: record.UserID}).Take(&user).Error; err != nil {
			return err
		}
		if err := tx.Model(&record).Update("consumed_at", now).Error; err != nil {
			return err
		}
		if err := tx.Where(&Session{TokenHash: record.AccessHash}).Delete(&Session{}).Error; err != nil {
			return err
		}
		if err := tx.Create(&Session{TokenHash: Digest(pair.Access), DeviceID: record.FamilyID, UserID: record.UserID, ExpiresAt: now.Add(SessionLifetime)}).Error; err != nil {
			return err
		}
		if err := tx.Create(&RefreshToken{TokenHash: Digest(pair.Refresh), FamilyID: record.FamilyID, UserID: record.UserID, AccessHash: Digest(pair.Access), ExpiresAt: record.ExpiresAt}).Error; err != nil {
			return err
		}
		view = contracts.Session{User: contracts.User{Id: user.ID, Login: user.Login}, CsrfToken: CSRFToken(pair.Refresh)}
		return nil
	})
	if invalid {
		return contracts.Session{}, TokenPair{}, ErrSession
	}
	if err != nil {
		return contracts.Session{}, TokenPair{}, err
	}
	return view, pair, nil
}

func (s *Service) LogoutTokens(ctx context.Context, accessToken, refreshToken string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := revokeRefresh(tx, refreshToken); err != nil {
			return err
		}
		return revokeAccess(tx, accessToken)
	})
}
