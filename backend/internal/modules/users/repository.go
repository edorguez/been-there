package users

import (
	"context"
	"errors"
	"fmt"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

// Repository defines persistence operations for user profiles and preferences.
type Repository interface {
	UpsertByClerkID(ctx context.Context, in UpsertByClerkInput) (Profile, error)
	GetByID(ctx context.Context, id uuid.UUID) (Profile, error)
	UpdatePreferences(ctx context.Context, id uuid.UUID, in UpdatePreferencesInput) (Profile, error)
}

// PostgresRepository implements Repository using SQLC-generated queries.
type PostgresRepository struct {
	q sqlcdb.Querier
}

// NewPostgresRepository creates a PostgresRepository backed by SQLC.
func NewPostgresRepository(q sqlcdb.Querier) *PostgresRepository {
	return &PostgresRepository{q: q}
}

// UpsertByClerkID creates or updates a user row matched by Clerk user ID.
func (r *PostgresRepository) UpsertByClerkID(ctx context.Context, in UpsertByClerkInput) (Profile, error) {
	row, err := r.q.UpsertUserByClerkID(ctx, sqlcdb.UpsertUserByClerkIDParams{
		ClerkUserID: in.ClerkUserID,
		Email:       in.Email,
		DisplayName: in.DisplayName,
		AvatarUrl:   in.AvatarURL,
	})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "BT001" {
			return Profile{}, auth.ErrAccountDeleted
		}
		return Profile{}, fmt.Errorf("upsert user by clerk id: %w", err)
	}
	return mapUser(row), nil
}

// GetByID fetches a user profile by internal UUID.
func (r *PostgresRepository) GetByID(ctx context.Context, id uuid.UUID) (Profile, error) {
	row, err := r.q.GetUserByID(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Profile{}, ErrUserNotFound
		}
		return Profile{}, fmt.Errorf("get user by id: %w", err)
	}
	return mapUser(row), nil
}

// UpdatePreferences updates mutable user preferences.
func (r *PostgresRepository) UpdatePreferences(ctx context.Context, id uuid.UUID, in UpdatePreferencesInput) (Profile, error) {
	row, err := r.q.UpdateUserPreferences(ctx, sqlcdb.UpdateUserPreferencesParams{
		DisplayName:       in.DisplayName,
		PreferredLanguage: in.PreferredLanguage,
		DefaultCurrency:   in.DefaultCurrency,
		DefaultCity:       in.DefaultCity,
		ID:                id,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Profile{}, ErrUserNotFound
		}
		return Profile{}, fmt.Errorf("update user preferences: %w", err)
	}
	return mapUser(row), nil
}

func mapUser(u sqlcdb.User) Profile {
	return Profile{
		ID:                u.ID,
		ClerkUserID:       u.ClerkUserID,
		Email:             u.Email,
		DisplayName:       u.DisplayName,
		AvatarURL:         u.AvatarUrl,
		PreferredLanguage: u.PreferredLanguage,
		DefaultCurrency:   u.DefaultCurrency,
		DefaultCity:       u.DefaultCity,
		CreatedAt:         u.CreatedAt,
		UpdatedAt:         u.UpdatedAt,
	}
}
