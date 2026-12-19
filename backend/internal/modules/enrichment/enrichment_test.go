package enrichment

import (
	"context"
	"testing"
	"time"
)

type memoryCache struct {
	items map[string][]byte
}

func (m *memoryCache) Get(_ context.Context, key string) ([]byte, bool) {
	v, ok := m.items[key]
	return v, ok
}

func (m *memoryCache) Set(_ context.Context, key string, value []byte, _ time.Duration) {
	m.items[key] = value
}

type stubProvider struct {
	calls int
	items []PlaceCandidate
}

func (s *stubProvider) SearchText(_ context.Context, _ SearchPlacesQuery) ([]PlaceCandidate, error) {
	s.calls++
	return s.items, nil
}

func TestParseGoogleMapsURL(t *testing.T) {
	raw := "https://www.google.com/maps/place/Terraza+Las+Mercedes/@10.4806,-66.8601,17z/data=!3d10.4812!4d-66.8599"
	candidate, err := ParseGoogleMapsURL(raw)
	if err != nil {
		t.Fatalf("expected valid URL, got error: %v", err)
	}
	if candidate.Name != "Terraza Las Mercedes" {
		t.Fatalf("expected venue name 'Terraza Las Mercedes', got %q", candidate.Name)
	}
	if candidate.Latitude != 10.4812 || candidate.Longitude != -66.8599 {
		t.Fatalf("expected exact pin coords (10.4812, -66.8599), got (%v, %v)", candidate.Latitude, candidate.Longitude)
	}
}

func TestSSRFHostAllowlist(t *testing.T) {
	disallowed := []string{
		"https://evil.example.com/maps/place/Test/@10,20",
		"http://maps.google.com/maps?q=10,20",
		"https://169.254.169.254/latest/meta-data/",
	}
	for _, raw := range disallowed {
		if _, err := ParseGoogleMapsURL(raw); err == nil {
			t.Fatalf("expected error for disallowed URL %q", raw)
		}
	}
}

func TestSearchPlacesCachesResultsInRedis(t *testing.T) {
	provider := &stubProvider{
		items: []PlaceCandidate{
			{
				GooglePlaceID: "gp_1",
				Name:          "Cafe Avila",
				Latitude:      10.49,
				Longitude:     -66.85,
				PrimaryCategory: "cafe",
			},
		},
	}
	cache := &memoryCache{items: map[string][]byte{}}
	svc := NewService(provider, cache)

	res1, err := svc.SearchPlaces(context.Background(), SearchPlacesQuery{Query: "Cafe Avila"})
	if err != nil {
		t.Fatalf("unexpected error on first search: %v", err)
	}
	if res1.Cached || len(res1.Items) != 1 || provider.calls != 1 {
		t.Fatalf("expected cache miss with 1 provider call, got cached=%v len=%d calls=%d", res1.Cached, len(res1.Items), provider.calls)
	}

	res2, err := svc.SearchPlaces(context.Background(), SearchPlacesQuery{Query: "cafe avila"})
	if err != nil {
		t.Fatalf("unexpected error on second search: %v", err)
	}
	if !res2.Cached || len(res2.Items) != 1 || provider.calls != 1 {
		t.Fatalf("expected cache hit with still 1 provider call, got cached=%v len=%d calls=%d", res2.Cached, len(res2.Items), provider.calls)
	}
}

func TestSearchPlacesWithoutProviderReturnsNotConfigured(t *testing.T) {
	svc := NewService(nil, nil)
	_, err := svc.SearchPlaces(context.Background(), SearchPlacesQuery{Query: "Pizza"})
	if err != ErrProviderNotConfigured {
		t.Fatalf("expected ErrProviderNotConfigured, got %v", err)
	}
}
