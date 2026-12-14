package places_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	platformredis "github.com/edorguez/been-there/backend/internal/platform/redis"
)

type stubSearchRepo struct {
	mu          sync.Mutex
	searchCalls int
	lastFilter  places.SearchPlacesFilter
	items       []places.Place
}

func (r *stubSearchRepo) Create(_ context.Context, _ sqlcdb.CreatePlaceParams, _ []string) (places.Place, error) {
	return places.Place{ID: uuid.New()}, nil
}
func (r *stubSearchRepo) GetByID(_ context.Context, _, _ uuid.UUID) (places.Place, error) {
	return places.Place{}, places.ErrPlaceNotFound
}
func (r *stubSearchRepo) Update(_ context.Context, _ sqlcdb.UpdatePlaceParams, _ *[]string) (places.Place, error) {
	return places.Place{}, places.ErrPlaceNotFound
}
func (r *stubSearchRepo) Delete(_ context.Context, _, _ uuid.UUID) error { return nil }
func (r *stubSearchRepo) Search(_ context.Context, _ uuid.UUID, filter places.SearchPlacesFilter) ([]places.Place, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.searchCalls++
	r.lastFilter = filter
	out := make([]places.Place, len(r.items))
	copy(out, r.items)
	return out, nil
}
func (r *stubSearchRepo) AddPhoto(_ context.Context, _, _ uuid.UUID, _, _, _, _ string, _ int32) (places.PlacePhoto, error) {
	return places.PlacePhoto{}, nil
}
func (r *stubSearchRepo) GetPhotoByID(_ context.Context, _, _, _ uuid.UUID) (places.PlacePhoto, error) {
	return places.PlacePhoto{}, places.ErrPhotoNotFound
}
func (r *stubSearchRepo) DeletePhoto(_ context.Context, _, _, _ uuid.UUID) error { return nil }

type memQueryCache struct {
	mu          sync.Mutex
	store       map[string][]places.Place
	invalidated int
}

func newMemQueryCache() *memQueryCache {
	return &memQueryCache{store: make(map[string][]places.Place)}
}

func (m *memQueryCache) GetSearchResult(_ context.Context, userID uuid.UUID, cacheKey string) ([]places.Place, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	v, ok := m.store[userID.String()+":"+cacheKey]
	return v, ok
}

func (m *memQueryCache) SetSearchResult(_ context.Context, userID uuid.UUID, cacheKey string, items []places.Place, _ time.Duration) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.store[userID.String()+":"+cacheKey] = items
}

func (m *memQueryCache) InvalidateUser(_ context.Context, _ uuid.UUID) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.invalidated++
	m.store = make(map[string][]places.Place)
}

func floatPtr(v float64) *float64 { return &v }
func boolPtr(v bool) *bool        { return &v }

func TestSearchPlaces_ValidationAndCaching(t *testing.T) {
	ctx := context.Background()
	userID := uuid.New()

	repo := &stubSearchRepo{
		items: []places.Place{
			{
				ID:           uuid.New(),
				Name:         "Always Open Bar",
				OpeningHours: places.OpeningHours{"mon": []string{"00:00-23:59"}, "tue": []string{"00:00-23:59"}, "wed": []string{"00:00-23:59"}, "thu": []string{"00:00-23:59"}, "fri": []string{"00:00-23:59"}, "sat": []string{"00:00-23:59"}, "sun": []string{"00:00-23:59"}},
			},
			{
				ID:           uuid.New(),
				Name:         "Closed Spot",
				OpeningHours: places.OpeningHours{"mon": []string{"03:00-03:01"}},
			},
		},
	}
	cache := newMemQueryCache()
	svc := places.NewService(repo, cache)

	t.Run("rejects partial bounding box", func(t *testing.T) {
		_, err := svc.SearchPlaces(ctx, userID, places.SearchPlacesFilter{
			MinLat: floatPtr(10.4),
			MaxLat: floatPtr(10.5),
		})
		if err != places.ErrInvalidBoundingBox {
			t.Fatalf("err = %v, want ErrInvalidBoundingBox", err)
		}
	})

	t.Run("rejects inverted bounding box", func(t *testing.T) {
		_, err := svc.SearchPlaces(ctx, userID, places.SearchPlacesFilter{
			MinLat: floatPtr(10.6),
			MaxLat: floatPtr(10.4),
			MinLng: floatPtr(-66.9),
			MaxLng: floatPtr(-66.8),
		})
		if err != places.ErrInvalidBoundingBox {
			t.Fatalf("err = %v, want ErrInvalidBoundingBox", err)
		}
	})

	t.Run("rejects radius without near coordinates", func(t *testing.T) {
		_, err := svc.SearchPlaces(ctx, userID, places.SearchPlacesFilter{
			RadiusMeters: floatPtr(1500),
		})
		if err != places.ErrInvalidRadius {
			t.Fatalf("err = %v, want ErrInvalidRadius", err)
		}
	})

	t.Run("serves cached results and invalidates on mutation", func(t *testing.T) {
		filter := places.SearchPlacesFilter{TagSlugs: []string{"pool", "burgers"}}
		first, err := svc.SearchPlaces(ctx, userID, filter)
		if err != nil || len(first) != 2 {
			t.Fatalf("first search failed: len=%d err=%v", len(first), err)
		}

		// Same tags in different order should hit the exact same canonical cache key.
		second, err := svc.SearchPlaces(ctx, userID, places.SearchPlacesFilter{TagSlugs: []string{"burgers", "pool"}})
		if err != nil || len(second) != 2 {
			t.Fatalf("second search failed: len=%d err=%v", len(second), err)
		}
		if repo.searchCalls != 1 {
			t.Fatalf("expected 1 repo call due to cache hit, got %d", repo.searchCalls)
		}

		// Deleting a place invalidates cache.
		if err := svc.DeletePlace(ctx, userID, uuid.New()); err != nil {
			t.Fatalf("DeletePlace failed: %v", err)
		}
		if cache.invalidated != 1 {
			t.Fatalf("expected cache invalidation count 1, got %d", cache.invalidated)
		}

		_, err = svc.SearchPlaces(ctx, userID, filter)
		if err != nil {
			t.Fatalf("post-invalidation search failed: %v", err)
		}
		if repo.searchCalls != 2 {
			t.Fatalf("expected 2 repo calls after invalidation, got %d", repo.searchCalls)
		}
	})

	t.Run("filters open_now venues accurately", func(t *testing.T) {
		openItems, err := svc.SearchPlaces(ctx, userID, places.SearchPlacesFilter{
			OpenNow: boolPtr(true),
		})
		if err != nil {
			t.Fatalf("open_now search failed: %v", err)
		}
		if len(openItems) != 1 || openItems[0].Name != "Always Open Bar" {
			t.Fatalf("expected only Always Open Bar, got %+v", openItems)
		}
	})
}

func TestSearchPlaces_PostGIS_Fuzzy_And_Redis_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping PostGIS search integration test: DATABASE_URL not set")
	}

	ctx := context.Background()
	pool, err := db.NewPool(ctx, dsn)
	if err != nil {
		t.Fatalf("NewPool: %v", err)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatalf("Migrate: %v", err)
	}

	var cache places.QueryCache
	if redisURL := os.Getenv("REDIS_URL"); redisURL != "" {
		rc, err := platformredis.NewClient(ctx, redisURL)
		if err != nil {
			t.Fatalf("redis.NewClient: %v", err)
		}
		defer func() { _ = rc.Close() }()
		cache = places.NewRedisQueryCache(rc)
	}

	queries := sqlcdb.New(pool)
	userSvc := users.NewService(users.NewPostgresRepository(queries))
	placesSvc := places.NewService(places.NewPostgresRepository(queries), cache)

	clerkID := "user_geo_" + uuid.NewString()
	u, err := userSvc.EnsureUser(ctx, auth.Claims{ClerkUserID: clerkID, Email: clerkID + "@example.com"})
	if err != nil {
		t.Fatalf("EnsureUser: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE id = $1", u.ID)
	})

	// Seed 2 Caracas venues: one in Las Mercedes, one in El Hatillo (~8km away).
	price18 := 18.0
	price45 := 45.0
	tier2 := int16(2)
	tier4 := int16(4)

	_, err = placesSvc.CreatePlace(ctx, u.ID, places.CreatePlaceInput{
		Name:              "Green Martini Pool Lounge",
		Status:            places.StatusBeenThere,
		IsFavorite:        true,
		Latitude:          10.4806,
		Longitude:         -66.8592,
		City:              "Caracas",
		Neighborhood:      "Las Mercedes",
		PrimaryCategory:   "bar",
		TagSlugs:          []string{"pool", "burgers", "open_late"},
		PriceTier:         &tier2,
		AvgPricePerPerson: &price18,
	})
	if err != nil {
		t.Fatalf("CreatePlace Las Mercedes: %v", err)
	}

	_, err = placesSvc.CreatePlace(ctx, u.ID, places.CreatePlaceInput{
		Name:              "Hatillo Fine Steakhouse",
		Status:            places.StatusWantToGo,
		Latitude:          10.4241,
		Longitude:         -66.8256,
		City:              "Caracas",
		Neighborhood:      "El Hatillo",
		PrimaryCategory:   "restaurant",
		TagSlugs:          []string{"burgers", "date_spot"},
		PriceTier:         &tier4,
		AvgPricePerPerson: &price45,
	})
	if err != nil {
		t.Fatalf("CreatePlace El Hatillo: %v", err)
	}

	// Wire HTTP server with stub auth middleware injecting u.ID.
	r := chi.NewMux()
	api := humachi.New(r, huma.DefaultConfig("test", "0.1.0"))
	injectAuth := func(hctx huma.Context, next func(huma.Context)) {
		ctxWithUser := auth.WithUser(hctx.Context(), auth.AuthenticatedUser{ID: u.ID, ClerkUserID: clerkID})
		next(huma.WithContext(hctx, ctxWithUser))
	}
	places.RegisterRoutes(api, placesSvc, injectAuth)

	doSearch := func(query string) []places.Place {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, "/v1/places?"+query, nil)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("GET /v1/places?%s = %d, want 200 (body: %s)", query, rec.Code, rec.Body.String())
		}
		var resp struct {
			Items []places.Place `json:"items"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
			t.Fatalf("unmarshal search response: %v", err)
		}
		return resp.Items
	}

	// 1. Viewport bounding box tightly around Las Mercedes excludes El Hatillo.
	bboxItems := doSearch("min_lat=10.46&max_lat=10.50&min_lng=-66.88&max_lng=-66.84")
	if len(bboxItems) != 1 || bboxItems[0].Neighborhood != "Las Mercedes" {
		t.Fatalf("bbox returned %d items, want only Las Mercedes", len(bboxItems))
	}

	// 2. Radius filter (2km around Las Mercedes) includes distance_meters and excludes El Hatillo.
	radiusItems := doSearch("near_lat=10.4806&near_lng=-66.8592&radius_meters=2000")
	if len(radiusItems) != 1 || radiusItems[0].DistanceMeters == nil {
		t.Fatalf("radius filter returned %d items (dist=%v), want 1 with distance", len(radiusItems), radiusItems)
	}

	// 3. Multi-tag AND (pool + burgers) returns only Green Martini; OR returns both.
	andItems := doSearch("tags=pool,burgers&tag_match=all")
	if len(andItems) != 1 || andItems[0].Name != "Green Martini Pool Lounge" {
		t.Fatalf("AND tag filter returned %d items, want 1", len(andItems))
	}
	orItems := doSearch("tags=pool,date_spot&tag_match=any")
	if len(orItems) != 2 {
		t.Fatalf("OR tag filter returned %d items, want 2", len(orItems))
	}

	// 4. Fuzzy pg_trgm search with typo ("mertini") matches "Green Martini Pool Lounge".
	fuzzyItems := doSearch("q=mertini")
	if len(fuzzyItems) != 1 || fuzzyItems[0].Name != "Green Martini Pool Lounge" {
		t.Fatalf("fuzzy search returned %d items, want Green Martini", len(fuzzyItems))
	}

	// 5. Budget filter (max_price_per_person=25) excludes the $45 steakhouse.
	budgetItems := doSearch("max_price_per_person=25")
	if len(budgetItems) != 1 || budgetItems[0].Name != "Green Martini Pool Lounge" {
		t.Fatalf("budget filter returned %d items, want 1", len(budgetItems))
	}
}
