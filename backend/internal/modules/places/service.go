package places

import (
	"context"
	"encoding/json"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

// QueryCache abstracts optional Redis query caching for place search results.
type QueryCache interface {
	GetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string) ([]Place, bool)
	SetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string, items []Place, ttl time.Duration)
	InvalidateUser(ctx context.Context, userID uuid.UUID)
}

// Service manages personal places CRUD, taxonomy tags, photos, and spatial search.
type Service struct {
	repo  Repository
	cache QueryCache
	store storage.ObjectStore
	now   func() time.Time
}

// NewService constructs a places Service with an optional Redis query cache.
func NewService(repo Repository, cache ...QueryCache) *Service {
	var qc QueryCache
	if len(cache) > 0 {
		qc = cache[0]
	}
	return &Service{
		repo:  repo,
		cache: qc,
		now:   func() time.Time { return time.Now().UTC() },
	}
}

// WithObjectStore attaches an S3 ObjectStore for photo public URL resolution and cleanup.
func (s *Service) WithObjectStore(store storage.ObjectStore) *Service {
	s.store = store
	return s
}

// CreatePlace validates input and creates a personal place owned by userID.
func (s *Service) CreatePlace(ctx context.Context, userID uuid.UUID, in CreatePlaceInput) (Place, error) {
	name := strings.TrimSpace(in.Name)
	nameLen := utf8.RuneCountInString(name)
	if nameLen == 0 || nameLen > 140 {
		return Place{}, ErrInvalidName
	}

	status := strings.TrimSpace(in.Status)
	if status == "" {
		status = StatusWantToGo
	}
	if status != StatusBeenThere && status != StatusWantToGo {
		return Place{}, ErrInvalidStatus
	}

	if in.Latitude < -90 || in.Latitude > 90 || in.Longitude < -180 || in.Longitude > 180 {
		return Place{}, ErrInvalidCoordinates
	}

	category := strings.TrimSpace(in.PrimaryCategory)
	if !ValidPrimaryCategories[category] {
		return Place{}, ErrInvalidCategory
	}

	if in.PriceTier != nil && (*in.PriceTier < 1 || *in.PriceTier > 4) {
		return Place{}, ErrInvalidPriceTier
	}
	if in.AvgPricePerPerson != nil && *in.AvgPricePerPerson < 0 {
		return Place{}, ErrInvalidAvgPrice
	}

	currency := strings.ToUpper(strings.TrimSpace(in.Currency))
	if currency == "" {
		currency = "USD"
	}
	if !isValidCurrency(currency) {
		return Place{}, ErrInvalidCurrency
	}

	var verdictPtr *string
	if in.Verdict != nil && strings.TrimSpace(*in.Verdict) != "" {
		v := strings.TrimSpace(*in.Verdict)
		if !isValidVerdict(v) {
			return Place{}, ErrInvalidVerdict
		}
		verdictPtr = &v
	}

	visitCount := int32(0)
	if in.VisitCount != nil {
		if *in.VisitCount < 0 {
			return Place{}, ErrInvalidVisitCount
		}
		visitCount = *in.VisitCount
	} else if status == StatusBeenThere {
		visitCount = 1
	}

	city := strings.TrimSpace(in.City)
	if city == "" {
		city = "Caracas"
	}

	hoursJSON, err := marshalOpeningHours(in.OpeningHours)
	if err != nil {
		return Place{}, err
	}
	linksJSON, err := json.Marshal(in.ExternalLinks)
	if err != nil {
		return Place{}, err
	}

	params := sqlcdb.CreatePlaceParams{
		UserID:            userID,
		Name:              name,
		Status:            status,
		IsFavorite:        in.IsFavorite,
		Latitude:          in.Latitude,
		Longitude:         in.Longitude,
		City:              city,
		Neighborhood:      strings.TrimSpace(in.Neighborhood),
		Address:           strings.TrimSpace(in.Address),
		PrimaryCategory:   category,
		PriceTier:         in.PriceTier,
		AvgPricePerPerson: in.AvgPricePerPerson,
		Currency:          currency,
		Verdict:           verdictPtr,
		Notes:             strings.TrimSpace(in.Notes),
		VisitCount:        visitCount,
		LastVisitedAt:     in.LastVisitedAt,
		OpeningHours:      hoursJSON,
		MenuUrl:           strings.TrimSpace(in.MenuURL),
		ExternalLinks:     linksJSON,
		GooglePlaceID:     strings.TrimSpace(in.GooglePlaceID),
	}

	place, err := s.repo.Create(ctx, params, normalizeSlugs(in.TagSlugs))
	if err != nil {
		return Place{}, err
	}
	s.invalidateCache(ctx, userID)
	return place, nil
}

// GetPlace retrieves a single place owned by userID.
func (s *Service) GetPlace(ctx context.Context, userID, placeID uuid.UUID) (Place, error) {
	return s.repo.GetByID(ctx, userID, placeID)
}

// UpdatePlace validates and partially updates a place owned by userID.
func (s *Service) UpdatePlace(ctx context.Context, userID, placeID uuid.UUID, in UpdatePlaceInput) (Place, error) {
	existing, err := s.repo.GetByID(ctx, userID, placeID)
	if err != nil {
		return Place{}, err
	}

	name := existing.Name
	if in.Name != nil {
		name = strings.TrimSpace(*in.Name)
		nameLen := utf8.RuneCountInString(name)
		if nameLen == 0 || nameLen > 140 {
			return Place{}, ErrInvalidName
		}
	}

	status := existing.Status
	if in.Status != nil {
		status = strings.TrimSpace(*in.Status)
		if status != StatusBeenThere && status != StatusWantToGo {
			return Place{}, ErrInvalidStatus
		}
	}

	isFavorite := existing.IsFavorite
	if in.IsFavorite != nil {
		isFavorite = *in.IsFavorite
	}

	lat := existing.Latitude
	if in.Latitude != nil {
		lat = *in.Latitude
	}
	lng := existing.Longitude
	if in.Longitude != nil {
		lng = *in.Longitude
	}
	if lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return Place{}, ErrInvalidCoordinates
	}

	city := existing.City
	if in.City != nil {
		city = strings.TrimSpace(*in.City)
		if city == "" {
			city = "Caracas"
		}
	}

	neighborhood := existing.Neighborhood
	if in.Neighborhood != nil {
		neighborhood = strings.TrimSpace(*in.Neighborhood)
	}

	address := existing.Address
	if in.Address != nil {
		address = strings.TrimSpace(*in.Address)
	}

	category := existing.PrimaryCategory
	if in.PrimaryCategory != nil {
		category = strings.TrimSpace(*in.PrimaryCategory)
		if !ValidPrimaryCategories[category] {
			return Place{}, ErrInvalidCategory
		}
	}

	priceTier := existing.PriceTier
	if in.PriceTier != nil {
		if *in.PriceTier < 1 || *in.PriceTier > 4 {
			return Place{}, ErrInvalidPriceTier
		}
		priceTier = in.PriceTier
	}

	avgPrice := existing.AvgPricePerPerson
	if in.AvgPricePerPerson != nil {
		if *in.AvgPricePerPerson < 0 {
			return Place{}, ErrInvalidAvgPrice
		}
		avgPrice = in.AvgPricePerPerson
	}

	currency := existing.Currency
	if in.Currency != nil {
		currency = strings.ToUpper(strings.TrimSpace(*in.Currency))
		if !isValidCurrency(currency) {
			return Place{}, ErrInvalidCurrency
		}
	}

	verdict := existing.Verdict
	if in.Verdict != nil {
		v := strings.TrimSpace(*in.Verdict)
		if v == "" {
			verdict = nil
		} else {
			if !isValidVerdict(v) {
				return Place{}, ErrInvalidVerdict
			}
			verdict = &v
		}
	}

	notes := existing.Notes
	if in.Notes != nil {
		notes = strings.TrimSpace(*in.Notes)
	}

	visitCount := existing.VisitCount
	if in.VisitCount != nil {
		if *in.VisitCount < 0 {
			return Place{}, ErrInvalidVisitCount
		}
		visitCount = *in.VisitCount
	}

	lastVisitedAt := existing.LastVisitedAt
	if in.LastVisitedAt != nil {
		lastVisitedAt = in.LastVisitedAt
	}

	openingHours := existing.OpeningHours
	if in.OpeningHours != nil {
		openingHours = *in.OpeningHours
	}
	hoursJSON, err := marshalOpeningHours(openingHours)
	if err != nil {
		return Place{}, err
	}

	menuURL := existing.MenuURL
	if in.MenuURL != nil {
		menuURL = strings.TrimSpace(*in.MenuURL)
	}

	externalLinks := existing.ExternalLinks
	if in.ExternalLinks != nil {
		externalLinks = *in.ExternalLinks
	}
	linksJSON, err := json.Marshal(externalLinks)
	if err != nil {
		return Place{}, err
	}

	googlePlaceID := existing.GooglePlaceID
	if in.GooglePlaceID != nil {
		googlePlaceID = strings.TrimSpace(*in.GooglePlaceID)
	}

	var normalizedTagSlugs *[]string
	if in.TagSlugs != nil {
		sList := normalizeSlugs(*in.TagSlugs)
		normalizedTagSlugs = &sList
	}

	updated, err := s.repo.Update(ctx, sqlcdb.UpdatePlaceParams{
		Name:              name,
		Status:            status,
		IsFavorite:        isFavorite,
		Latitude:          lat,
		Longitude:         lng,
		City:              city,
		Neighborhood:      neighborhood,
		Address:           address,
		PrimaryCategory:   category,
		PriceTier:         priceTier,
		AvgPricePerPerson: avgPrice,
		Currency:          currency,
		Verdict:           verdict,
		Notes:             notes,
		VisitCount:        visitCount,
		LastVisitedAt:     lastVisitedAt,
		OpeningHours:      hoursJSON,
		MenuUrl:           menuURL,
		ExternalLinks:     linksJSON,
		GooglePlaceID:     googlePlaceID,
		ID:                placeID,
		UserID:            userID,
	}, normalizedTagSlugs)
	if err != nil {
		return Place{}, err
	}

	s.invalidateCache(ctx, userID)
	return updated, nil
}

// DeletePlace deletes a place owned by userID and cleans up its user-scoped S3 photos.
func (s *Service) DeletePlace(ctx context.Context, userID, placeID uuid.UUID) error {
	var objectKeys []string
	if s.store != nil {
		if existing, err := s.repo.GetByID(ctx, userID, placeID); err == nil {
			for _, p := range existing.Photos {
				if p.ObjectKey != "" && isUserScopedObjectKey(userID, p.ObjectKey) {
					objectKeys = append(objectKeys, p.ObjectKey)
				}
			}
			for _, p := range existing.MenuPhotos {
				if p.ObjectKey != "" && isUserScopedObjectKey(userID, p.ObjectKey) {
					objectKeys = append(objectKeys, p.ObjectKey)
				}
			}
		}
	}

	if err := s.repo.Delete(ctx, userID, placeID); err != nil {
		return err
	}
	for _, key := range objectKeys {
		_ = s.store.DeleteObject(ctx, key)
	}
	s.invalidateCache(ctx, userID)
	return nil
}

// SearchPlaces validates spatial, taxonomy, budget, and fuzzy filters and returns matching places.
func (s *Service) SearchPlaces(ctx context.Context, userID uuid.UUID, filter SearchPlacesFilter) ([]Place, error) {
	normalized, err := normalizeAndValidateSearchFilter(filter)
	if err != nil {
		return nil, err
	}

	cacheKey := ""
	// Skip cache when open_now is active so real-time open/close transitions stay accurate.
	if s.cache != nil && normalized.OpenNow == nil {
		cacheKey = buildSearchCacheKey(normalized)
		if cacheKey != "" {
			if cached, hit := s.cache.GetSearchResult(ctx, userID, cacheKey); hit {
				return cached, nil
			}
		}
	}

	repoFilter := normalized
	if normalized.OpenNow != nil {
		// Fetch full bounded window before in-memory open_now filtering so pagination stays accurate.
		repoFilter.Limit = 200
		repoFilter.Offset = 0
	}

	items, err := s.repo.Search(ctx, userID, repoFilter)
	if err != nil {
		return nil, err
	}

	if normalized.OpenNow != nil {
		wantOpen := *normalized.OpenNow
		now := s.now()
		filtered := make([]Place, 0, len(items))
		for _, p := range items {
			openNow := EvaluateIsOpenNow(p.OpeningHours, now)
			p.IsOpenNow = openNow
			if openNow != nil && *openNow == wantOpen {
				filtered = append(filtered, p)
			}
		}
		start := int(normalized.Offset)
		if start >= len(filtered) {
			return []Place{}, nil
		}
		end := start + int(normalized.Limit)
		if end > len(filtered) {
			end = len(filtered)
		}
		items = filtered[start:end]
	}

	if s.cache != nil && cacheKey != "" {
		s.cache.SetSearchResult(ctx, userID, cacheKey, items, searchCacheTTL)
	}

	return items, nil
}

func normalizeAndValidateSearchFilter(f SearchPlacesFilter) (SearchPlacesFilter, error) {
	if f.Status != nil {
		v := strings.TrimSpace(*f.Status)
		if v == "" {
			f.Status = nil
		} else if v != StatusBeenThere && v != StatusWantToGo {
			return SearchPlacesFilter{}, ErrInvalidStatus
		} else {
			f.Status = &v
		}
	}

	if f.PrimaryCategory != nil {
		v := strings.TrimSpace(*f.PrimaryCategory)
		if v == "" {
			f.PrimaryCategory = nil
		} else if !ValidPrimaryCategories[v] {
			return SearchPlacesFilter{}, ErrInvalidCategory
		} else {
			f.PrimaryCategory = &v
		}
	}

	if f.Verdict != nil {
		v := strings.TrimSpace(*f.Verdict)
		if v == "" {
			f.Verdict = nil
		} else if !isValidVerdict(v) {
			return SearchPlacesFilter{}, ErrInvalidVerdict
		} else {
			f.Verdict = &v
		}
	}

	if f.City != nil {
		v := strings.TrimSpace(*f.City)
		if v == "" {
			f.City = nil
		} else {
			f.City = &v
		}
	}

	if f.Neighborhood != nil {
		v := strings.TrimSpace(*f.Neighborhood)
		if v == "" {
			f.Neighborhood = nil
		} else {
			f.Neighborhood = &v
		}
	}

	if f.SearchQuery != nil {
		v := strings.TrimSpace(*f.SearchQuery)
		if v == "" {
			f.SearchQuery = nil
		} else {
			f.SearchQuery = &v
		}
	}

	if f.MaxPriceTier != nil && (*f.MaxPriceTier < 1 || *f.MaxPriceTier > 4) {
		return SearchPlacesFilter{}, ErrInvalidPriceTier
	}
	if f.MaxPricePerPerson != nil && *f.MaxPricePerPerson < 0 {
		return SearchPlacesFilter{}, ErrInvalidAvgPrice
	}

	bboxCount := 0
	if f.MinLat != nil {
		bboxCount++
	}
	if f.MaxLat != nil {
		bboxCount++
	}
	if f.MinLng != nil {
		bboxCount++
	}
	if f.MaxLng != nil {
		bboxCount++
	}
	if bboxCount > 0 {
		if bboxCount != 4 {
			return SearchPlacesFilter{}, ErrInvalidBoundingBox
		}
		if *f.MinLat < -90 || *f.MaxLat > 90 || *f.MinLat > *f.MaxLat ||
			*f.MinLng < -180 || *f.MaxLng > 180 || *f.MinLng > *f.MaxLng {
			return SearchPlacesFilter{}, ErrInvalidBoundingBox
		}
	}

	hasNearLat := f.NearLat != nil
	hasNearLng := f.NearLng != nil
	if hasNearLat != hasNearLng {
		return SearchPlacesFilter{}, ErrInvalidCoordinates
	}
	if hasNearLat {
		if *f.NearLat < -90 || *f.NearLat > 90 || *f.NearLng < -180 || *f.NearLng > 180 {
			return SearchPlacesFilter{}, ErrInvalidCoordinates
		}
	}
	if f.RadiusMeters != nil {
		if !hasNearLat || *f.RadiusMeters <= 0 || *f.RadiusMeters > 100000 {
			return SearchPlacesFilter{}, ErrInvalidRadius
		}
	}

	f.TagSlugs = normalizeSlugs(f.TagSlugs)

	if f.Limit <= 0 {
		f.Limit = 50
	}
	if f.Limit > 200 {
		f.Limit = 200
	}
	if f.Offset < 0 {
		f.Offset = 0
	}

	return f, nil
}

func (s *Service) invalidateCache(ctx context.Context, userID uuid.UUID) {
	if s.cache != nil {
		s.cache.InvalidateUser(ctx, userID)
	}
}

func normalizeSlugs(raw []string) []string {
	out := make([]string, 0, len(raw))
	seen := make(map[string]struct{}, len(raw))
	for _, s := range raw {
		trimmed := strings.ToLower(strings.TrimSpace(s))
		if trimmed == "" {
			continue
		}
		if _, dup := seen[trimmed]; dup {
			continue
		}
		seen[trimmed] = struct{}{}
		out = append(out, trimmed)
	}
	return out
}

func marshalOpeningHours(hours OpeningHours) (json.RawMessage, error) {
	if len(hours) == 0 {
		return json.RawMessage(`{}`), nil
	}
	return json.Marshal(hours)
}

func isValidVerdict(v string) bool {
	return v == VerdictMustReturn || v == VerdictSolid || v == VerdictSkip
}

func isValidCurrency(code string) bool {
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
