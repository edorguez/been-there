package places

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

// Repository defines storage operations for user-owned places, taxonomy tags, and photos.
type Repository interface {
	Create(ctx context.Context, params sqlcdb.CreatePlaceParams, tagSlugs []string) (Place, error)
	GetByID(ctx context.Context, userID, placeID uuid.UUID) (Place, error)
	Update(ctx context.Context, params sqlcdb.UpdatePlaceParams, tagSlugs *[]string) (Place, error)
	Delete(ctx context.Context, userID, placeID uuid.UUID) error
	Search(ctx context.Context, userID uuid.UUID, filter SearchPlacesFilter) ([]Place, error)
	AddPhoto(ctx context.Context, userID, placeID uuid.UUID, objectKey, url, kind, caption string, sortOrder int32) (PlacePhoto, error)
	GetPhotoByID(ctx context.Context, userID, placeID, photoID uuid.UUID) (PlacePhoto, error)
	DeletePhoto(ctx context.Context, userID, placeID, photoID uuid.UUID) error
}

// PostgresRepository implements Repository using SQLC queries.
type PostgresRepository struct {
	q    sqlcdb.Querier
	pool *pgxpool.Pool
}

// NewPostgresRepository creates a PostgresRepository backed by SQLC.
func NewPostgresRepository(q sqlcdb.Querier) *PostgresRepository {
	return &PostgresRepository{q: q}
}

// WithTxPool attaches a pgxpool.Pool so multi-statement place+tag mutations run inside a transaction.
func (r *PostgresRepository) WithTxPool(pool *pgxpool.Pool) *PostgresRepository {
	r.pool = pool
	return r
}

// Create inserts a place and attaches the requested curated or custom user tags atomically.
func (r *PostgresRepository) Create(ctx context.Context, params sqlcdb.CreatePlaceParams, tagSlugs []string) (Place, error) {
	q := r.q
	var tx pgx.Tx
	if r.pool != nil {
		var err error
		tx, err = r.pool.Begin(ctx)
		if err != nil {
			return Place{}, fmt.Errorf("begin create place tx: %w", err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		q = sqlcdb.New(tx)
	}

	tagIDs, err := resolveTagSlugsWith(ctx, q, params.UserID, tagSlugs)
	if err != nil {
		return Place{}, err
	}

	row, err := q.CreatePlace(ctx, params)
	if err != nil {
		return Place{}, fmt.Errorf("create place: %w", err)
	}

	for _, tagID := range tagIDs {
		if err := q.AddTagToPlace(ctx, sqlcdb.AddTagToPlaceParams{
			TagID:   tagID,
			PlaceID: row.ID,
			UserID:  params.UserID,
		}); err != nil {
			return Place{}, fmt.Errorf("attach tag to place: %w", err)
		}
	}

	if tx != nil {
		if err := tx.Commit(ctx); err != nil {
			return Place{}, fmt.Errorf("commit create place tx: %w", err)
		}
	}

	return r.hydrateSinglePlace(ctx, params.UserID, sqlcdb.GetPlaceByIDRow(row))
}

// GetByID fetches a user-owned place with its tags and photos.
func (r *PostgresRepository) GetByID(ctx context.Context, userID, placeID uuid.UUID) (Place, error) {
	row, err := r.q.GetPlaceByID(ctx, sqlcdb.GetPlaceByIDParams{
		ID:     placeID,
		UserID: userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Place{}, ErrPlaceNotFound
		}
		return Place{}, fmt.Errorf("get place by id: %w", err)
	}

	return r.hydrateSinglePlace(ctx, userID, row)
}

// Update updates a user-owned place and optionally replaces its attached tags atomically.
func (r *PostgresRepository) Update(ctx context.Context, params sqlcdb.UpdatePlaceParams, tagSlugs *[]string) (Place, error) {
	q := r.q
	var tx pgx.Tx
	if r.pool != nil {
		var err error
		tx, err = r.pool.Begin(ctx)
		if err != nil {
			return Place{}, fmt.Errorf("begin update place tx: %w", err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		q = sqlcdb.New(tx)
	}

	var tagIDs []uuid.UUID
	if tagSlugs != nil {
		resolved, err := resolveTagSlugsWith(ctx, q, params.UserID, *tagSlugs)
		if err != nil {
			return Place{}, err
		}
		tagIDs = resolved
	}

	row, err := q.UpdatePlace(ctx, params)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Place{}, ErrPlaceNotFound
		}
		return Place{}, fmt.Errorf("update place: %w", err)
	}

	if tagSlugs != nil {
		if err := q.ClearPlaceTags(ctx, sqlcdb.ClearPlaceTagsParams{
			PlaceID: params.ID,
			UserID:  params.UserID,
		}); err != nil {
			return Place{}, fmt.Errorf("clear place tags: %w", err)
		}
		for _, tagID := range tagIDs {
			if err := q.AddTagToPlace(ctx, sqlcdb.AddTagToPlaceParams{
				TagID:   tagID,
				PlaceID: params.ID,
				UserID:  params.UserID,
			}); err != nil {
				return Place{}, fmt.Errorf("attach updated tag: %w", err)
			}
		}
	}

	if tx != nil {
		if err := tx.Commit(ctx); err != nil {
			return Place{}, fmt.Errorf("commit update place tx: %w", err)
		}
	}

	return r.hydrateSinglePlace(ctx, params.UserID, sqlcdb.GetPlaceByIDRow(row))
}

// Delete removes a user-owned place.
func (r *PostgresRepository) Delete(ctx context.Context, userID, placeID uuid.UUID) error {
	affected, err := r.q.DeletePlace(ctx, sqlcdb.DeletePlaceParams{
		ID:     placeID,
		UserID: userID,
	})
	if err != nil {
		return fmt.Errorf("delete place: %w", err)
	}
	if affected == 0 {
		return ErrPlaceNotFound
	}
	return nil
}

// Search executes the PostGIS spatial, pg_trgm fuzzy, and multi-tag filter query and batch-hydrates tags and photos.
func (r *PostgresRepository) Search(ctx context.Context, userID uuid.UUID, filter SearchPlacesFilter) ([]Place, error) {
	tagSlugs := filter.TagSlugs
	if tagSlugs == nil {
		tagSlugs = []string{}
	}

	rows, err := r.q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		NearLat:           filter.NearLat,
		NearLng:           filter.NearLng,
		UserID:            userID,
		Status:            filter.Status,
		IsFavorite:        filter.IsFavorite,
		City:              filter.City,
		Neighborhood:      filter.Neighborhood,
		PrimaryCategory:   filter.PrimaryCategory,
		Verdict:           filter.Verdict,
		MaxPriceTier:      filter.MaxPriceTier,
		MaxPricePerPerson: filter.MaxPricePerPerson,
		MinLat:            filter.MinLat,
		MaxLat:            filter.MaxLat,
		MinLng:            filter.MinLng,
		MaxLng:            filter.MaxLng,
		RadiusMeters:      filter.RadiusMeters,
		SearchQuery:       filter.SearchQuery,
		TagSlugs:          tagSlugs,
		TagMatchAll:       filter.TagMatchAll,
		OffsetCount:       filter.Offset,
		LimitCount:        filter.Limit,
	})
	if err != nil {
		return nil, fmt.Errorf("search places: %w", err)
	}

	if len(rows) == 0 {
		return []Place{}, nil
	}

	placeIDs := make([]uuid.UUID, 0, len(rows))
	for _, row := range rows {
		placeIDs = append(placeIDs, row.ID)
	}

	tagRows, err := r.q.ListTagsByPlaceIDs(ctx, sqlcdb.ListTagsByPlaceIDsParams{
		PlaceIds: placeIDs,
		UserID:   userID,
	})
	if err != nil {
		return nil, fmt.Errorf("batch list tags by place ids: %w", err)
	}
	tagsByPlace := make(map[uuid.UUID][]PlaceTag, len(rows))
	for _, tr := range tagRows {
		tagsByPlace[tr.PlaceID] = append(tagsByPlace[tr.PlaceID], PlaceTag{
			ID:        tr.ID,
			Slug:      tr.Slug,
			TagGroup:  tr.TagGroup,
			LabelEn:   tr.LabelEn,
			LabelEs:   tr.LabelEs,
			Icon:      tr.Icon,
			IsCurated: tr.IsCurated,
		})
	}

	photoRows, err := r.q.ListPhotosByPlaceIDs(ctx, sqlcdb.ListPhotosByPlaceIDsParams{
		PlaceIds: placeIDs,
		UserID:   userID,
	})
	if err != nil {
		return nil, fmt.Errorf("batch list photos by place ids: %w", err)
	}
	photosByPlace := make(map[uuid.UUID][]PlacePhoto, len(rows))
	menuPhotosByPlace := make(map[uuid.UUID][]PlacePhoto, len(rows))
	for _, pr := range photoRows {
		mapped := mapPhoto(pr)
		if mapped.Kind == PhotoKindMenu {
			menuPhotosByPlace[pr.PlaceID] = append(menuPhotosByPlace[pr.PlaceID], mapped)
		} else {
			photosByPlace[pr.PlaceID] = append(photosByPlace[pr.PlaceID], mapped)
		}
	}

	now := time.Now().UTC()
	hasNearCoords := filter.NearLat != nil && filter.NearLng != nil
	out := make([]Place, 0, len(rows))
	for _, row := range rows {
		var distPtr *float64
		if hasNearCoords {
			d := row.DistanceMeters
			distPtr = &d
		}
		p := mapSearchPlaceRow(row, tagsByPlace[row.ID], photosByPlace[row.ID], menuPhotosByPlace[row.ID], distPtr, now)
		out = append(out, p)
	}
	return out, nil
}

// AddPhoto attaches a photo or menu photo to a user-owned place.
func (r *PostgresRepository) AddPhoto(ctx context.Context, userID, placeID uuid.UUID, objectKey, url, kind, caption string, sortOrder int32) (PlacePhoto, error) {
	row, err := r.q.CreatePlacePhoto(ctx, sqlcdb.CreatePlacePhotoParams{
		UserID:    userID,
		ObjectKey: objectKey,
		Url:       url,
		Kind:      kind,
		Caption:   caption,
		SortOrder: sortOrder,
		PlaceID:   placeID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return PlacePhoto{}, ErrPlaceNotFound
		}
		return PlacePhoto{}, fmt.Errorf("create place photo: %w", err)
	}
	return mapPhoto(row), nil
}

// GetPhotoByID retrieves a single photo belonging to a user-owned place.
func (r *PostgresRepository) GetPhotoByID(ctx context.Context, userID, placeID, photoID uuid.UUID) (PlacePhoto, error) {
	row, err := r.q.GetPlacePhotoByID(ctx, sqlcdb.GetPlacePhotoByIDParams{
		ID:      photoID,
		PlaceID: placeID,
		UserID:  userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return PlacePhoto{}, ErrPhotoNotFound
		}
		return PlacePhoto{}, fmt.Errorf("get place photo: %w", err)
	}
	return mapPhoto(row), nil
}

// DeletePhoto deletes a photo belonging to a user-owned place.
func (r *PostgresRepository) DeletePhoto(ctx context.Context, userID, placeID, photoID uuid.UUID) error {
	affected, err := r.q.DeletePlacePhoto(ctx, sqlcdb.DeletePlacePhotoParams{
		ID:      photoID,
		PlaceID: placeID,
		UserID:  userID,
	})
	if err != nil {
		return fmt.Errorf("delete place photo: %w", err)
	}
	if affected == 0 {
		return ErrPhotoNotFound
	}
	return nil
}

func resolveTagSlugsWith(ctx context.Context, q sqlcdb.Querier, userID uuid.UUID, slugs []string) ([]uuid.UUID, error) {
	if len(slugs) == 0 {
		return nil, nil
	}
	seen := make(map[string]bool, len(slugs))
	ids := make([]uuid.UUID, 0, len(slugs))
	for _, slug := range slugs {
		if seen[slug] {
			continue
		}
		seen[slug] = true
		tag, err := q.GetTagBySlugForUser(ctx, sqlcdb.GetTagBySlugForUserParams{
			Slug:   slug,
			UserID: &userID,
		})
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return nil, ErrUnknownTag
			}
			return nil, fmt.Errorf("resolve tag slug %q: %w", slug, err)
		}
		ids = append(ids, tag.ID)
	}
	return ids, nil
}

func (r *PostgresRepository) hydrateSinglePlace(ctx context.Context, userID uuid.UUID, row sqlcdb.GetPlaceByIDRow) (Place, error) {
	tagRows, err := r.q.ListTagsByPlaceID(ctx, sqlcdb.ListTagsByPlaceIDParams{
		PlaceID: row.ID,
		UserID:  userID,
	})
	if err != nil {
		return Place{}, fmt.Errorf("list place tags: %w", err)
	}
	tags := make([]PlaceTag, 0, len(tagRows))
	for _, tr := range tagRows {
		tags = append(tags, PlaceTag{
			ID:        tr.ID,
			Slug:      tr.Slug,
			TagGroup:  tr.TagGroup,
			LabelEn:   tr.LabelEn,
			LabelEs:   tr.LabelEs,
			Icon:      tr.Icon,
			IsCurated: tr.IsCurated,
		})
	}

	photoRows, err := r.q.ListPlacePhotos(ctx, sqlcdb.ListPlacePhotosParams{
		PlaceID: row.ID,
		UserID:  userID,
	})
	if err != nil {
		return Place{}, fmt.Errorf("list place photos: %w", err)
	}
	photos := make([]PlacePhoto, 0)
	menuPhotos := make([]PlacePhoto, 0)
	for _, pr := range photoRows {
		mapped := mapPhoto(pr)
		if mapped.Kind == PhotoKindMenu {
			menuPhotos = append(menuPhotos, mapped)
		} else {
			photos = append(photos, mapped)
		}
	}

	hours := decodeOpeningHours(row.OpeningHours)
	links := decodeExternalLinks(row.ExternalLinks)

	return Place{
		ID:                row.ID,
		UserID:            row.UserID,
		Name:              row.Name,
		Status:            row.Status,
		IsFavorite:        row.IsFavorite,
		Latitude:          row.Latitude,
		Longitude:         row.Longitude,
		City:              row.City,
		Neighborhood:      row.Neighborhood,
		Address:           row.Address,
		PrimaryCategory:   row.PrimaryCategory,
		Tags:              tags,
		PriceTier:         row.PriceTier,
		AvgPricePerPerson: row.AvgPricePerPerson,
		Currency:          row.Currency,
		Verdict:           row.Verdict,
		Notes:             row.Notes,
		VisitCount:        row.VisitCount,
		LastVisitedAt:     row.LastVisitedAt,
		OpeningHours:      hours,
		IsOpenNow:         EvaluateIsOpenNow(hours, time.Now().UTC()),
		MenuURL:           row.MenuUrl,
		ExternalLinks:     links,
		GooglePlaceID:     row.GooglePlaceID,
		Photos:            photos,
		MenuPhotos:        menuPhotos,
		CreatedAt:         row.CreatedAt,
		UpdatedAt:         row.UpdatedAt,
	}, nil
}

func mapSearchPlaceRow(row sqlcdb.SearchPlacesRow, tags []PlaceTag, photos, menuPhotos []PlacePhoto, dist *float64, now time.Time) Place {
	if tags == nil {
		tags = []PlaceTag{}
	}
	if photos == nil {
		photos = []PlacePhoto{}
	}
	if menuPhotos == nil {
		menuPhotos = []PlacePhoto{}
	}
	hours := decodeOpeningHours(row.OpeningHours)
	links := decodeExternalLinks(row.ExternalLinks)

	return Place{
		ID:                row.ID,
		UserID:            row.UserID,
		Name:              row.Name,
		Status:            row.Status,
		IsFavorite:        row.IsFavorite,
		Latitude:          row.Latitude,
		Longitude:         row.Longitude,
		City:              row.City,
		Neighborhood:      row.Neighborhood,
		Address:           row.Address,
		PrimaryCategory:   row.PrimaryCategory,
		Tags:              tags,
		PriceTier:         row.PriceTier,
		AvgPricePerPerson: row.AvgPricePerPerson,
		Currency:          row.Currency,
		Verdict:           row.Verdict,
		Notes:             row.Notes,
		VisitCount:        row.VisitCount,
		LastVisitedAt:     row.LastVisitedAt,
		OpeningHours:      hours,
		IsOpenNow:         EvaluateIsOpenNow(hours, now),
		MenuURL:           row.MenuUrl,
		ExternalLinks:     links,
		GooglePlaceID:     row.GooglePlaceID,
		Photos:            photos,
		MenuPhotos:        menuPhotos,
		DistanceMeters:    dist,
		CreatedAt:         row.CreatedAt,
		UpdatedAt:         row.UpdatedAt,
	}
}

func mapPhoto(pr sqlcdb.PlacePhoto) PlacePhoto {
	return PlacePhoto{
		ID:        pr.ID,
		PlaceID:   pr.PlaceID,
		ObjectKey: pr.ObjectKey,
		URL:       pr.Url,
		Kind:      pr.Kind,
		Caption:   pr.Caption,
		SortOrder: pr.SortOrder,
		CreatedAt: pr.CreatedAt,
	}
}

func decodeOpeningHours(raw json.RawMessage) OpeningHours {
	out := OpeningHours{}
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out)
	}
	return out
}

func decodeExternalLinks(raw json.RawMessage) ExternalLinks {
	var out ExternalLinks
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out)
	}
	return out
}
