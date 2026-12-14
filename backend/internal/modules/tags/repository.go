package tags

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

// Repository defines storage operations for curated and custom user tags.
type Repository interface {
	ListForUser(ctx context.Context, userID uuid.UUID) ([]Tag, error)
	GetByIDForUser(ctx context.Context, userID, tagID uuid.UUID) (Tag, error)
	GetBySlugForUser(ctx context.Context, userID uuid.UUID, slug string) (Tag, error)
	CreateCustom(ctx context.Context, userID uuid.UUID, slug, labelEn, labelEs, icon string) (Tag, error)
	UpdateCustom(ctx context.Context, userID, tagID uuid.UUID, slug, labelEn, labelEs, icon string) (Tag, error)
	DeleteCustom(ctx context.Context, userID, tagID uuid.UUID) error
}

// PostgresRepository implements Repository using SQLC queries.
type PostgresRepository struct {
	q sqlcdb.Querier
}

// NewPostgresRepository creates a PostgresRepository backed by SQLC.
func NewPostgresRepository(q sqlcdb.Querier) *PostgresRepository {
	return &PostgresRepository{q: q}
}

// ListForUser returns all curated global tags and custom tags owned by userID.
func (r *PostgresRepository) ListForUser(ctx context.Context, userID uuid.UUID) ([]Tag, error) {
	rows, err := r.q.ListTagsForUser(ctx, &userID)
	if err != nil {
		return nil, fmt.Errorf("list tags for user: %w", err)
	}
	out := make([]Tag, 0, len(rows))
	for _, row := range rows {
		out = append(out, mapTag(row))
	}
	return out, nil
}

// GetByIDForUser fetches a curated or user-owned custom tag by UUID.
func (r *PostgresRepository) GetByIDForUser(ctx context.Context, userID, tagID uuid.UUID) (Tag, error) {
	row, err := r.q.GetTagByIDForUser(ctx, sqlcdb.GetTagByIDForUserParams{
		ID:     tagID,
		UserID: &userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Tag{}, ErrTagNotFound
		}
		return Tag{}, fmt.Errorf("get tag by id: %w", err)
	}
	return mapTag(row), nil
}

// GetBySlugForUser fetches a curated or user-owned custom tag by slug.
func (r *PostgresRepository) GetBySlugForUser(ctx context.Context, userID uuid.UUID, slug string) (Tag, error) {
	row, err := r.q.GetTagBySlugForUser(ctx, sqlcdb.GetTagBySlugForUserParams{
		Slug:   slug,
		UserID: &userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Tag{}, ErrTagNotFound
		}
		return Tag{}, fmt.Errorf("get tag by slug: %w", err)
	}
	return mapTag(row), nil
}

// CreateCustom inserts a new personal custom tag for userID.
func (r *PostgresRepository) CreateCustom(ctx context.Context, userID uuid.UUID, slug, labelEn, labelEs, icon string) (Tag, error) {
	row, err := r.q.CreateCustomTag(ctx, sqlcdb.CreateCustomTagParams{
		UserID:  &userID,
		Slug:    slug,
		LabelEn: labelEn,
		LabelEs: labelEs,
		Icon:    icon,
	})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return Tag{}, ErrDuplicateTagSlug
		}
		return Tag{}, fmt.Errorf("create custom tag: %w", err)
	}
	return mapTag(row), nil
}

// UpdateCustom updates a personal custom tag owned by userID.
func (r *PostgresRepository) UpdateCustom(ctx context.Context, userID, tagID uuid.UUID, slug, labelEn, labelEs, icon string) (Tag, error) {
	row, err := r.q.UpdateCustomTag(ctx, sqlcdb.UpdateCustomTagParams{
		Slug:    slug,
		LabelEn: labelEn,
		LabelEs: labelEs,
		Icon:    icon,
		ID:      tagID,
		UserID:  &userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Tag{}, ErrTagNotFound
		}
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return Tag{}, ErrDuplicateTagSlug
		}
		return Tag{}, fmt.Errorf("update custom tag: %w", err)
	}
	return mapTag(row), nil
}

// DeleteCustom deletes a personal custom tag owned by userID.
func (r *PostgresRepository) DeleteCustom(ctx context.Context, userID, tagID uuid.UUID) error {
	affected, err := r.q.DeleteCustomTag(ctx, sqlcdb.DeleteCustomTagParams{
		ID:     tagID,
		UserID: &userID,
	})
	if err != nil {
		return fmt.Errorf("delete custom tag: %w", err)
	}
	if affected == 0 {
		return ErrTagNotFound
	}
	return nil
}

func mapTag(t sqlcdb.Tag) Tag {
	return Tag{
		ID:        t.ID,
		Slug:      t.Slug,
		TagGroup:  t.TagGroup,
		LabelEn:   t.LabelEn,
		LabelEs:   t.LabelEs,
		Icon:      t.Icon,
		IsCurated: t.IsCurated,
		CreatedAt: t.CreatedAt,
	}
}
