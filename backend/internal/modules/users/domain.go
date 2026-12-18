package users

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// Supported languages for bilingual UX (LATAM Spanish and US English).
const (
	LangSpanishLATAM = "es-419"
	LangEnglishUS    = "en-US"
)

// Domain errors for the users module.
var (
	ErrUserNotFound    = errors.New("user not found")
	ErrInvalidLanguage = errors.New("preferred_language must be 'es-419' or 'en-US'")
	ErrInvalidCurrency = errors.New("default_currency must be a 3-letter ISO currency code")
	ErrInvalidCity     = errors.New("default_city must be between 1 and 100 characters")
)

// Profile represents a user's account and application preferences.
type Profile struct {
	ID                uuid.UUID `json:"id" doc:"Internal user UUID"`
	ClerkUserID       string    `json:"clerk_user_id" doc:"Clerk authentication subject ID"`
	Email             string    `json:"email" doc:"User email address"`
	DisplayName       string    `json:"display_name" doc:"User display name"`
	AvatarURL         string    `json:"avatar_url" doc:"User avatar URL"`
	PreferredLanguage string    `json:"preferred_language" enum:"es-419,en-US" doc:"Bilingual UI locale (es-419 or en-US)"`
	DefaultCurrency   string    `json:"default_currency" doc:"3-letter ISO currency code (default USD)"`
	DefaultCity       string    `json:"default_city" doc:"Default city for map framing (default Caracas)"`
	CreatedAt         time.Time `json:"created_at" doc:"Account creation timestamp (UTC)"`
	UpdatedAt         time.Time `json:"updated_at" doc:"Last profile update timestamp (UTC)"`
}

// UpsertByClerkInput holds identity claims from a verified Clerk JWT for lazy/JIT user provisioning.
type UpsertByClerkInput struct {
	ClerkUserID string
	Email       string
	DisplayName string
	AvatarURL   string
}

// UpdatePreferencesInput holds optional fields for PATCH /v1/me.
type UpdatePreferencesInput struct {
	DisplayName       *string `json:"display_name,omitempty" maxLength:"120" doc:"Optional updated display name"`
	PreferredLanguage *string `json:"preferred_language,omitempty" enum:"es-419,en-US" doc:"Preferred language: es-419 or en-US"`
	DefaultCurrency   *string `json:"default_currency,omitempty" minLength:"3" maxLength:"3" doc:"Default 3-letter currency code (e.g. USD)"`
	DefaultCity       *string `json:"default_city,omitempty" minLength:"1" maxLength:"100" doc:"Default city when GPS is unavailable (e.g. Caracas)"`
}
