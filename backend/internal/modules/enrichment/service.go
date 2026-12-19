package enrichment

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Service orchestrates Redis-cached Google Places searches, share-link resolution,
// and async Gemini Vision screenshot extraction jobs.
type Service struct {
	provider           PlacesProvider
	cache              Cache
	httpClient         *http.Client
	jobRepo            JobRepository
	vision             VisionParser
	allowedMediaPrefix string
}

// NewService constructs an enrichment Service.
func NewService(provider PlacesProvider, cache Cache) *Service {
	return &Service{
		provider: provider,
		cache:    cache,
	}
}

// WithVision attaches screenshot extraction persistence and the Gemini Vision parser.
func (s *Service) WithVision(repo JobRepository, parser VisionParser) *Service {
	s.jobRepo = repo
	s.vision = parser
	return s
}

// WithAllowedMediaPrefix allowlists the configured S3 public URL prefix (e.g. local RustFS).
func (s *Service) WithAllowedMediaPrefix(prefix string) *Service {
	s.allowedMediaPrefix = strings.TrimSpace(prefix)
	return s
}

// CreateScreenshotJob creates a pending enrichment job and processes it asynchronously.
func (s *Service) CreateScreenshotJob(ctx context.Context, userID uuid.UUID, sourceType, objectKey, sourceURL string) (EnrichmentJob, error) {
	if s.jobRepo == nil {
		return EnrichmentJob{}, ErrJobsNotConfigured
	}
	if sourceType != "instagram_screenshot" && sourceType != "menu_screenshot" {
		return EnrichmentJob{}, ErrInvalidSourceType
	}
	trimmedURL := strings.TrimSpace(sourceURL)
	if err := validateScreenshotURL(trimmedURL, s.allowedMediaPrefix); err != nil {
		return EnrichmentJob{}, err
	}

	job, err := s.jobRepo.Create(ctx, userID, sourceType, strings.TrimSpace(objectKey), trimmedURL)
	if err != nil {
		return EnrichmentJob{}, err
	}

	bgCtx := context.WithoutCancel(ctx)
	go func(j EnrichmentJob) {
		workerCtx, cancel := context.WithTimeout(bgCtx, 35*time.Second)
		defer cancel()
		RunScreenshotExtraction(workerCtx, s.jobRepo, s.vision, j)
	}(job)

	return job, nil
}

// GetJob returns an enrichment job scoped strictly to the owning user.
func (s *Service) GetJob(ctx context.Context, id, userID uuid.UUID) (EnrichmentJob, error) {
	if s.jobRepo == nil {
		return EnrichmentJob{}, ErrJobsNotConfigured
	}
	return s.jobRepo.GetByID(ctx, id, userID)
}

// SearchPlaces queries Redis first (24h TTL) and falls back to the Google Places provider.
func (s *Service) SearchPlaces(ctx context.Context, q SearchPlacesQuery) (SearchPlacesResult, error) {
	trimmed := strings.TrimSpace(q.Query)
	if trimmed == "" {
		return SearchPlacesResult{}, ErrInvalidSearchQuery
	}

	cacheKey := buildSearchKey(trimmed, q.Lat, q.Lng)
	if s.cache != nil {
		if raw, ok := s.cache.Get(ctx, cacheKey); ok {
			if items, ok := unmarshalCandidates(raw); ok {
				return SearchPlacesResult{Items: items, Cached: true}, nil
			}
		}
	}

	if s.provider == nil {
		return SearchPlacesResult{}, ErrProviderNotConfigured
	}

	q.Query = trimmed
	items, err := s.provider.SearchText(ctx, q)
	if err != nil {
		return SearchPlacesResult{}, err
	}

	if s.cache != nil {
		if encoded, err := json.Marshal(items); err == nil {
			s.cache.Set(ctx, cacheKey, encoded, searchCacheTTL)
		}
	}

	return SearchPlacesResult{Items: items, Cached: false}, nil
}

// ResolveShareLink parses and resolves a Google Maps share URL with 7-day Redis caching.
func (s *Service) ResolveShareLink(ctx context.Context, rawURL string) (PlaceCandidate, error) {
	trimmed := strings.TrimSpace(rawURL)
	if _, err := isAllowedGoogleMapsURL(trimmed); err != nil {
		return PlaceCandidate{}, err
	}

	cacheKey := "enrichment:share:" + hashString(trimmed)
	if s.cache != nil {
		if raw, ok := s.cache.Get(ctx, cacheKey); ok {
			if item, ok := unmarshalCandidate(raw); ok {
				return item, nil
			}
		}
	}

	candidate, err := ResolveGoogleMapsURL(ctx, trimmed, s.httpClient)
	if err != nil {
		return PlaceCandidate{}, err
	}

	// If we extracted a name and have a Places provider configured, enrich details cleanly.
	if candidate.Name != "" && s.provider != nil && (candidate.Latitude == 0 && candidate.Longitude == 0) {
		var latPtr, lngPtr *float64
		if matches, err := s.provider.SearchText(ctx, SearchPlacesQuery{
			Query: candidate.Name,
			Lat:   latPtr,
			Lng:   lngPtr,
		}); err == nil && len(matches) > 0 {
			enriched := matches[0]
			if enriched.GoogleMapsURL == "" {
				enriched.GoogleMapsURL = candidate.GoogleMapsURL
			}
			candidate = enriched
		}
	}

	if s.cache != nil {
		if encoded, err := json.Marshal(candidate); err == nil {
			s.cache.Set(ctx, cacheKey, encoded, shareLinkCacheTTL)
		}
	}

	return candidate, nil
}

func buildSearchKey(query string, lat, lng *float64) string {
	var latStr, lngStr string
	if lat != nil && lng != nil {
		latStr = fmt.Sprintf("%.2f", *lat)
		lngStr = fmt.Sprintf("%.2f", *lng)
	}
	return "enrichment:search:" + hashString(strings.ToLower(query)+"|"+latStr+"|"+lngStr)
}

func hashString(input string) string {
	sum := sha256.Sum256([]byte(input))
	return hex.EncodeToString(sum[:16])
}
