package places

import (
	"context"
	"encoding/json"
	"strings"
	"time"
	"unicode"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

// QueryCache abstracts optional Redis query caching for place search results.
type QueryCache interface {
	GetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string) ([]Place, bool)
	SetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string, items []Place, ttl time.Duration)
	InvalidateUser(ctx context.Context, userID uuid.UUID)
}

// Service manages personal places CRUD, taxonomy tags, and spatial search.
type Service struct {
	repo  Repository
	cache QueryCache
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

// CreatePlace validates input and creates a personal place owned by userID.
func (s *Service) CreatePlace(ctx context.Context, userID uuid.UUID, in CreatePlaceInput) (Place, error) {
	name := strings.TrimSpace(in.Name)
	if len(name) == 0 || len(name) > 140 {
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
		if len(name) == 0 || len(name) > 140 {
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

// DeletePlace deletes a place owned by userID.
func (s *Service) DeletePlace(ctx context.Context, userID, placeID uuid.UUID) error {
	if err := s.repo.Delete(ctx, userID, placeID); err != nil {
		return err
	}
	s.invalidateCache(ctx, userID)
	return nil
}

func (s *Service) invalidateCache(ctx context.Context, userID uuid.UUID) {
	if s.cache != nil {
		s.cache.InvalidateUser(ctx, userID)
	}
}

func normalizeSlugs(raw []string) []string {
	out := make([]string, 0, len(raw))
	for _, s := range raw {
		trimmed := strings.ToLower(strings.TrimSpace(s))
		if trimmed != "" {
			out = append(out, trimmed)
		}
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
		if !unicode.IsUpper(r) || !unicode.IsLetter(r) {
			return false
		}
	}
	return true
}
