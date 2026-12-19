package enrichment

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	platformredis "github.com/edorguez/been-there/backend/internal/platform/redis"
)

const (
	searchCacheTTL    = 24 * time.Hour
	shareLinkCacheTTL = 7 * 24 * time.Hour
)

var (
	ErrProviderNotConfigured = errors.New("google places provider is not configured")
	ErrInvalidSearchQuery    = errors.New("search query must not be empty")
	ErrInvalidShareURL       = errors.New("url must be a valid Google Maps link")
	ErrDisallowedHost        = errors.New("only Google Maps hosts are allowed")
)

// PlaceCandidate represents a normalized place preview returned by Google Places
// search or resolved from a shared Google Maps URL.
type PlaceCandidate struct {
	GooglePlaceID   string   `json:"google_place_id,omitempty" doc:"Google Places ID"`
	Name            string   `json:"name" doc:"Venue name"`
	Address         string   `json:"address" doc:"Formatted street address"`
	City            string   `json:"city" doc:"Detected city name"`
	Neighborhood    string   `json:"neighborhood" doc:"Detected neighborhood / zona"`
	Latitude        float64  `json:"latitude" doc:"WGS84 latitude"`
	Longitude       float64  `json:"longitude" doc:"WGS84 longitude"`
	PrimaryCategory string   `json:"primary_category" doc:"Suggested been-there primary category"`
	PriceTier       *int     `json:"price_tier,omitempty" doc:"Optional price tier (1..4)"`
	Phone           string   `json:"phone,omitempty" doc:"International phone number"`
	Website         string   `json:"website,omitempty" doc:"Official website URL"`
	GoogleMapsURL   string   `json:"google_maps_url,omitempty" doc:"Google Maps canonical URL"`
	PhotoURLs       []string `json:"photo_urls,omitempty" doc:"Fallback preview photo URLs"`
}

// SearchPlacesResult wraps text-search candidates with cache metadata.
type SearchPlacesResult struct {
	Items  []PlaceCandidate `json:"items" doc:"Matching Google Places candidates"`
	Cached bool             `json:"cached" doc:"Whether results were served from Redis cache"`
}

// SearchPlacesQuery defines inputs for Google Places text search.
type SearchPlacesQuery struct {
	Query string
	Lat   *float64
	Lng   *float64
}

// Cache abstracts Redis caching for enrichment lookups to minimize paid API calls.
type Cache interface {
	Get(ctx context.Context, key string) ([]byte, bool)
	Set(ctx context.Context, key string, value []byte, ttl time.Duration)
}

// PlacesProvider abstracts Google Places API (New) text search.
type PlacesProvider interface {
	SearchText(ctx context.Context, q SearchPlacesQuery) ([]PlaceCandidate, error)
}

// RedisCache implements Cache over the platform Redis client.
type RedisCache struct {
	client *platformredis.Client
}

// NewRedisCache creates a Redis-backed enrichment cache.
func NewRedisCache(client *platformredis.Client) *RedisCache {
	if client == nil {
		return nil
	}
	return &RedisCache{client: client}
}

// Get retrieves cached bytes when present.
func (c *RedisCache) Get(ctx context.Context, key string) ([]byte, bool) {
	if c == nil || c.client == nil {
		return nil, false
	}
	raw, err := c.client.Get(ctx, key)
	if err != nil || raw == "" {
		return nil, false
	}
	return []byte(raw), true
}

// Set stores cached bytes with a bounded TTL.
func (c *RedisCache) Set(ctx context.Context, key string, value []byte, ttl time.Duration) {
	if c == nil || c.client == nil {
		return
	}
	_ = c.client.Set(ctx, key, value, ttl)
}

func unmarshalCandidates(raw []byte) ([]PlaceCandidate, bool) {
	var items []PlaceCandidate
	if err := json.Unmarshal(raw, &items); err != nil {
		return nil, false
	}
	return items, true
}

func unmarshalCandidate(raw []byte) (PlaceCandidate, bool) {
	var item PlaceCandidate
	if err := json.Unmarshal(raw, &item); err != nil {
		return PlaceCandidate{}, false
	}
	return item, true
}
