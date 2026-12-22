package users

import (
	"context"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// Service orchestrates user provisioning and profile/preferences management.
type Service struct {
	repo      Repository
	deletions *Deletions
}

// NewService creates a users Service.
func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

// EnsureUser lazily provisions or syncs a user record from verified Clerk JWT claims.
func (s *Service) EnsureUser(ctx context.Context, claims auth.Claims) (auth.AuthenticatedUser, error) {
	profile, err := s.repo.UpsertByClerkID(ctx, UpsertByClerkInput{
		ClerkUserID: claims.ClerkUserID,
		Email:       claims.Email,
		DisplayName: claims.DisplayName,
		AvatarURL:   claims.AvatarURL,
	})
	if err != nil {
		return auth.AuthenticatedUser{}, fmt.Errorf("ensure user: %w", err)
	}

	return auth.AuthenticatedUser{
		ID:          profile.ID,
		ClerkUserID: profile.ClerkUserID,
		Email:       profile.Email,
		DisplayName: profile.DisplayName,
		AvatarURL:   profile.AvatarURL,
	}, nil
}

// GetMe returns the full profile and preferences for the authenticated user.
func (s *Service) GetMe(ctx context.Context, userID uuid.UUID) (Profile, error) {
	return s.repo.GetByID(ctx, userID)
}

// UpdateMe validates and updates the authenticated user's preferences.
func (s *Service) UpdateMe(ctx context.Context, userID uuid.UUID, in UpdatePreferencesInput) (Profile, error) {
	normalized := UpdatePreferencesInput{}

	if in.DisplayName != nil {
		trimmed := strings.TrimSpace(*in.DisplayName)
		normalized.DisplayName = &trimmed
	}

	if in.PreferredLanguage != nil {
		lang := strings.TrimSpace(*in.PreferredLanguage)
		if lang != LangSpanishLATAM && lang != LangEnglishUS {
			return Profile{}, ErrInvalidLanguage
		}
		normalized.PreferredLanguage = &lang
	}

	if in.DefaultCurrency != nil {
		curr := strings.ToUpper(strings.TrimSpace(*in.DefaultCurrency))
		if !isValidCurrencyCode(curr) {
			return Profile{}, ErrInvalidCurrency
		}
		normalized.DefaultCurrency = &curr
	}

	if in.DefaultCity != nil {
		city := strings.TrimSpace(*in.DefaultCity)
		cityLen := utf8.RuneCountInString(city)
		if cityLen == 0 || cityLen > 100 {
			return Profile{}, ErrInvalidCity
		}
		normalized.DefaultCity = &city
	}

	return s.repo.UpdatePreferences(ctx, userID, normalized)
}

func isValidCurrencyCode(code string) bool {
	if len(code) != 3 {
		return false
	}
	for _, r := range code {
		if r < 'A' || r > 'Z' {
			return false
		}
	}
	return true
}
