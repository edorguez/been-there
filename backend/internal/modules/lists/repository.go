package lists

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

// Repository defines storage operations for user-owned personal lists.
type Repository interface {
	Create(ctx context.Context, userID uuid.UUID, name, description, emoji string) (List, error)
	ListByUser(ctx context.Context, userID uuid.UUID) ([]List, error)
	GetByID(ctx context.Context, userID, listID uuid.UUID) (List, error)
	GetDetail(ctx context.Context, userID, listID uuid.UUID) (ListDetail, error)
	Update(ctx context.Context, userID, listID uuid.UUID, name, description, emoji string) (List, error)
	Delete(ctx context.Context, userID, listID uuid.UUID) error
	AddPlace(ctx context.Context, userID, listID, placeID uuid.UUID) error
	RemovePlace(ctx context.Context, userID, listID, placeID uuid.UUID) error
}

// PostgresRepository implements Repository using SQLC queries.
type PostgresRepository struct {
	q sqlcdb.Querier
}

// NewPostgresRepository creates a SQLC-backed lists repository.
func NewPostgresRepository(q sqlcdb.Querier) *PostgresRepository {
	return &PostgresRepository{q: q}
}

// Create inserts a new personal list owned by userID.
func (r *PostgresRepository) Create(ctx context.Context, userID uuid.UUID, name, description, emoji string) (List, error) {
	row, err := r.q.CreateList(ctx, sqlcdb.CreateListParams{
		UserID:      userID,
		Name:        name,
		Description: description,
		Emoji:       emoji,
	})
	if err != nil {
		return List{}, fmt.Errorf("create list: %w", err)
	}
	return List{
		ID:          row.ID,
		UserID:      row.UserID,
		Name:        row.Name,
		Description: row.Description,
		Emoji:       row.Emoji,
		PlaceCount:  0,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
	}, nil
}

// ListByUser returns all lists owned by userID with place counts.
func (r *PostgresRepository) ListByUser(ctx context.Context, userID uuid.UUID) ([]List, error) {
	rows, err := r.q.ListUserLists(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("list user lists: %w", err)
	}
	out := make([]List, 0, len(rows))
	for _, row := range rows {
		out = append(out, List{
			ID:          row.ID,
			UserID:      row.UserID,
			Name:        row.Name,
			Description: row.Description,
			Emoji:       row.Emoji,
			PlaceCount:  row.PlaceCount,
			CreatedAt:   row.CreatedAt,
			UpdatedAt:   row.UpdatedAt,
		})
	}
	return out, nil
}

// GetByID returns a single user-owned list.
func (r *PostgresRepository) GetByID(ctx context.Context, userID, listID uuid.UUID) (List, error) {
	row, err := r.q.GetListByID(ctx, sqlcdb.GetListByIDParams{
		ID:     listID,
		UserID: userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return List{}, ErrListNotFound
		}
		return List{}, fmt.Errorf("get list by id: %w", err)
	}
	return List{
		ID:          row.ID,
		UserID:      row.UserID,
		Name:        row.Name,
		Description: row.Description,
		Emoji:       row.Emoji,
		PlaceCount:  row.PlaceCount,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
	}, nil
}

// GetDetail returns a user-owned list along with all places saved in it.
func (r *PostgresRepository) GetDetail(ctx context.Context, userID, listID uuid.UUID) (ListDetail, error) {
	list, err := r.GetByID(ctx, userID, listID)
	if err != nil {
		return ListDetail{}, err
	}
	rows, err := r.q.ListPlacesInList(ctx, sqlcdb.ListPlacesInListParams{
		ListID: listID,
		UserID: userID,
	})
	if err != nil {
		return ListDetail{}, fmt.Errorf("list places in list: %w", err)
	}
	items := make([]ListPlaceSummary, 0, len(rows))
	for _, row := range rows {
		items = append(items, ListPlaceSummary{
			ID:                row.ID,
			Name:              row.Name,
			Status:            row.Status,
			IsFavorite:        row.IsFavorite,
			Latitude:          row.Latitude,
			Longitude:         row.Longitude,
			City:              row.City,
			Neighborhood:      row.Neighborhood,
			PrimaryCategory:   row.PrimaryCategory,
			PriceTier:         row.PriceTier,
			AvgPricePerPerson: row.AvgPricePerPerson,
			Currency:          row.Currency,
			Verdict:           row.Verdict,
			AddedAt:           row.AddedAt,
		})
	}
	return ListDetail{
		List:   list,
		Places: items,
	}, nil
}

// Update modifies name, description, and emoji of a user-owned list.
func (r *PostgresRepository) Update(ctx context.Context, userID, listID uuid.UUID, name, description, emoji string) (List, error) {
	if _, err := r.q.UpdateList(ctx, sqlcdb.UpdateListParams{
		Name:        name,
		Description: description,
		Emoji:       emoji,
		ID:          listID,
		UserID:      userID,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return List{}, ErrListNotFound
		}
		return List{}, fmt.Errorf("update list: %w", err)
	}
	return r.GetByID(ctx, userID, listID)
}

// Delete removes a user-owned list.
func (r *PostgresRepository) Delete(ctx context.Context, userID, listID uuid.UUID) error {
	affected, err := r.q.DeleteList(ctx, sqlcdb.DeleteListParams{
		ID:     listID,
		UserID: userID,
	})
	if err != nil {
		return fmt.Errorf("delete list: %w", err)
	}
	if affected == 0 {
		return ErrListNotFound
	}
	return nil
}

// AddPlace associates a user-owned place with a user-owned list (idempotent).
func (r *PostgresRepository) AddPlace(ctx context.Context, userID, listID, placeID uuid.UUID) error {
	if _, err := r.GetByID(ctx, userID, listID); err != nil {
		return err
	}
	if _, err := r.q.GetPlaceByID(ctx, sqlcdb.GetPlaceByIDParams{
		ID:     placeID,
		UserID: userID,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrPlaceNotFound
		}
		return fmt.Errorf("verify place ownership: %w", err)
	}
	_, err := r.q.AddPlaceToList(ctx, sqlcdb.AddPlaceToListParams{
		PlaceID: placeID,
		ListID:  listID,
		UserID:  userID,
	})
	if err != nil {
		return fmt.Errorf("add place to list: %w", err)
	}
	return nil
}

// RemovePlace removes a place from a user-owned list.
func (r *PostgresRepository) RemovePlace(ctx context.Context, userID, listID, placeID uuid.UUID) error {
	affected, err := r.q.RemovePlaceFromList(ctx, sqlcdb.RemovePlaceFromListParams{
		ListID:  listID,
		PlaceID: placeID,
		UserID:  userID,
	})
	if err != nil {
		return fmt.Errorf("remove place from list: %w", err)
	}
	if affected == 0 {
		return ErrListNotFound
	}
	return nil
}
