package enrichment

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
)

// Service orchestrates Redis-cached Google Places searches and share-link resolution.
type Service struct {
	provider   PlacesProvider
	cache      Cache
	httpClient *http.Client
}

// NewService constructs an enrichment Service.
func NewService(provider PlacesProvider, cache Cache) *Service {
	return &Service{
		provider: provider,
		cache:    cache,
	}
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
