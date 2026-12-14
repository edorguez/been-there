package db_test

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

func TestNewPool_And_SQLC_PostGIS_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres integration test: DATABASE_URL not set")
	}

	ctx := context.Background()
	pool, err := db.NewPool(ctx, dsn)
	if err != nil {
		t.Fatalf("NewPool failed: %v", err)
	}
	defer pool.Close()

	// Verify PostGIS is available
	var postgisVersion string
	if err := pool.QueryRow(ctx, "SELECT PostGIS_Version()").Scan(&postgisVersion); err != nil {
		t.Fatalf("PostGIS extension check failed: %v", err)
	}
	if postgisVersion == "" {
		t.Fatal("expected non-empty PostGIS_Version()")
	}

	// Run goose migrations twice to prove idempotency
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatalf("first db.Migrate failed: %v", err)
	}
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatalf("second (idempotent) db.Migrate failed: %v", err)
	}

	q := sqlcdb.New(pool)

	// 1. Provision two isolated users via Clerk ID upsert
	suffix := uuid.NewString()[:8]
	userA, err := q.UpsertUserByClerkID(ctx, sqlcdb.UpsertUserByClerkIDParams{
		ClerkUserID: "user_clerk_a_" + suffix,
		Email:       fmt.Sprintf("usera_%s@example.com", suffix),
		DisplayName: "Eduardo Caracas",
		AvatarUrl:   "https://example.com/a.png",
	})
	if err != nil {
		t.Fatalf("UpsertUserByClerkID (userA) failed: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE id = $1", userA.ID)
	})

	userB, err := q.UpsertUserByClerkID(ctx, sqlcdb.UpsertUserByClerkIDParams{
		ClerkUserID: "user_clerk_b_" + suffix,
		Email:       fmt.Sprintf("userb_%s@example.com", suffix),
		DisplayName: "Maria Madrid",
		AvatarUrl:   "https://example.com/b.png",
	})
	if err != nil {
		t.Fatalf("UpsertUserByClerkID (userB) failed: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE id = $1", userB.ID)
	})

	if userA.PreferredLanguage != "es-419" || userA.DefaultCurrency != "USD" || userA.DefaultCity != "Caracas" {
		t.Fatalf("unexpected userA defaults: %+v", userA)
	}

	// 2. Verify curated bilingual tags were seeded and custom tags remain strictly isolated per user
	tagsA, err := q.ListTagsForUser(ctx, &userA.ID)
	if err != nil {
		t.Fatalf("ListTagsForUser failed: %v", err)
	}
	if len(tagsA) < 20 {
		t.Fatalf("expected at least 20 seeded curated tags, got %d", len(tagsA))
	}

	poolTag, err := q.GetTagBySlugForUser(ctx, sqlcdb.GetTagBySlugForUserParams{
		Slug:   "pool",
		UserID: &userA.ID,
	})
	if err != nil {
		t.Fatalf("GetTagBySlugForUser(pool) failed: %v", err)
	}
	burgersTag, err := q.GetTagBySlugForUser(ctx, sqlcdb.GetTagBySlugForUserParams{
		Slug:   "burgers",
		UserID: &userA.ID,
	})
	if err != nil {
		t.Fatalf("GetTagBySlugForUser(burgers) failed: %v", err)
	}

	customTagA, err := q.CreateCustomTag(ctx, sqlcdb.CreateCustomTagParams{
		UserID:  &userA.ID,
		Slug:    "las_mercedes_crew",
		LabelEn: "Las Mercedes Crew",
		LabelEs: "Combo Las Mercedes",
		Icon:    "🔥",
	})
	if err != nil {
		t.Fatalf("CreateCustomTag failed: %v", err)
	}

	// User B must NOT be able to delete User A's custom tag
	deletedByB, err := q.DeleteCustomTag(ctx, sqlcdb.DeleteCustomTagParams{
		ID:     customTagA.ID,
		UserID: &userB.ID,
	})
	if err != nil {
		t.Fatalf("DeleteCustomTag by userB error: %v", err)
	}
	if deletedByB != 0 {
		t.Fatalf("expected userB to delete 0 rows of userA custom tag, deleted %d", deletedByB)
	}

	// 3. Create places across Caracas (Las Mercedes, Altamira, El Hatillo) and Madrid
	tier2 := int16(2)
	tier3 := int16(3)
	price18 := 18.50
	price35 := 35.00
	mustReturn := "must_return"
	solid := "solid"
	now := time.Now().UTC()

	lasMercedesPlace, err := q.CreatePlace(ctx, sqlcdb.CreatePlaceParams{
		UserID:            userA.ID,
		Name:              "Bola Ocho Pool & Burger Lounge",
		Status:            "been_there",
		IsFavorite:        true,
		Latitude:          10.4806,
		Longitude:         -66.8592,
		City:              "Caracas",
		Neighborhood:      "Las Mercedes",
		Address:           "Calle Madrid, Las Mercedes",
		PrimaryCategory:   "nightclub",
		PriceTier:         &tier2,
		AvgPricePerPerson: &price18,
		Currency:          "USD",
		Verdict:           &mustReturn,
		Notes:             "Great pool tables and smash burgers after midnight",
		VisitCount:        4,
		LastVisitedAt:     &now,
		OpeningHours:      json.RawMessage(`{"fri":["18:00-03:00"],"sat":["18:00-03:00"]}`),
		MenuUrl:           "https://example.com/menu",
		ExternalLinks:     json.RawMessage(`{"instagram_handle":"@bolaochoccs"}`),
		GooglePlaceID:     "ChIJ_las_mercedes_1",
	})
	if err != nil {
		t.Fatalf("CreatePlace (Las Mercedes) failed: %v", err)
	}

	altamiraPlace, err := q.CreatePlace(ctx, sqlcdb.CreatePlaceParams{
		UserID:            userA.ID,
		Name:              "Altamira Craft Rooftop",
		Status:            "want_to_go",
		IsFavorite:        false,
		Latitude:          10.4960,
		Longitude:         -66.8530,
		City:              "Caracas",
		Neighborhood:      "Altamira",
		Address:           "Av. San Juan Bosco, Altamira",
		PrimaryCategory:   "bar",
		PriceTier:         &tier3,
		AvgPricePerPerson: &price35,
		Currency:          "USD",
		Verdict:           &solid,
		Notes:             "Recommended for sunset cocktails",
		VisitCount:        0,
		OpeningHours:      json.RawMessage(`{}`),
		ExternalLinks:     json.RawMessage(`{}`),
	})
	if err != nil {
		t.Fatalf("CreatePlace (Altamira) failed: %v", err)
	}

	elHatilloPlace, err := q.CreatePlace(ctx, sqlcdb.CreatePlaceParams{
		UserID:            userA.ID,
		Name:              "El Hatillo Jazz & Pizza",
		Status:            "been_there",
		IsFavorite:        false,
		Latitude:          10.4244,
		Longitude:         -66.8258,
		City:              "Caracas",
		Neighborhood:      "El Hatillo",
		Address:           "Plaza Bolívar, El Hatillo",
		PrimaryCategory:   "restaurant",
		PriceTier:         &tier2,
		AvgPricePerPerson: &price18,
		Currency:          "USD",
		OpeningHours:      json.RawMessage(`{}`),
		ExternalLinks:     json.RawMessage(`{}`),
	})
	if err != nil {
		t.Fatalf("CreatePlace (El Hatillo) failed: %v", err)
	}

	// Attach tags: Las Mercedes gets pool + burgers + customTagA; Altamira gets pool only
	for _, tagID := range []uuid.UUID{poolTag.ID, burgersTag.ID, customTagA.ID} {
		if err := q.AddTagToPlace(ctx, sqlcdb.AddTagToPlaceParams{
			TagID:   tagID,
			PlaceID: lasMercedesPlace.ID,
			UserID:  userA.ID,
		}); err != nil {
			t.Fatalf("AddTagToPlace failed: %v", err)
		}
	}
	if err := q.AddTagToPlace(ctx, sqlcdb.AddTagToPlaceParams{
		TagID:   poolTag.ID,
		PlaceID: altamiraPlace.ID,
		UserID:  userA.ID,
	}); err != nil {
		t.Fatalf("AddTagToPlace (Altamira) failed: %v", err)
	}

	// 4. Test PostGIS Radius Search (ST_DWithin): 2.5km around Las Mercedes (includes Las Mercedes & Altamira ~1.84km, excludes El Hatillo ~7.2km)
	nearLat := 10.4806
	nearLng := -66.8592
	radius2500 := 2500.0
	nearby, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:       userA.ID,
		NearLat:      &nearLat,
		NearLng:      &nearLng,
		RadiusMeters: &radius2500,
		TagSlugs:     []string{},
		LimitCount:   20,
		OffsetCount:  0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (radius) failed: %v", err)
	}
	if len(nearby) != 2 {
		t.Fatalf("expected 2 places within 2.5km of Las Mercedes, got %d", len(nearby))
	}
	if nearby[0].ID != lasMercedesPlace.ID || nearby[1].ID != altamiraPlace.ID {
		t.Fatalf("expected places ordered by distance (Las Mercedes then Altamira), got %s then %s", nearby[0].Name, nearby[1].Name)
	}
	if nearby[1].DistanceMeters < 1500 || nearby[1].DistanceMeters > 2200 {
		t.Fatalf("expected Altamira distance ~1840m from Las Mercedes, got %.2fm", nearby[1].DistanceMeters)
	}

	// 5. Test PostGIS Viewport Bounding Box (ST_MakeEnvelope) covering only El Hatillo
	minLat, maxLat := 10.4100, 10.4400
	minLng, maxLng := -66.8400, -66.8100
	inViewport, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:      userA.ID,
		MinLat:      &minLat,
		MaxLat:      &maxLat,
		MinLng:      &minLng,
		MaxLng:      &maxLng,
		TagSlugs:    []string{},
		LimitCount:  20,
		OffsetCount: 0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (viewport) failed: %v", err)
	}
	if len(inViewport) != 1 || inViewport[0].ID != elHatilloPlace.ID {
		t.Fatalf("expected only El Hatillo place inside south viewport, got %+v", inViewport)
	}

	// 6. Test Multi-Tag AND vs OR filtering ("a nightclub that also has pool and burgers")
	andMatches, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:      userA.ID,
		TagSlugs:    []string{"pool", "burgers"},
		TagMatchAll: true,
		LimitCount:  20,
		OffsetCount: 0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (AND tags) failed: %v", err)
	}
	if len(andMatches) != 1 || andMatches[0].ID != lasMercedesPlace.ID {
		t.Fatalf("expected 1 place with BOTH pool AND burgers, got %d", len(andMatches))
	}

	orMatches, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:      userA.ID,
		TagSlugs:    []string{"pool", "burgers"},
		TagMatchAll: false,
		LimitCount:  20,
		OffsetCount: 0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (OR tags) failed: %v", err)
	}
	if len(orMatches) != 2 {
		t.Fatalf("expected 2 places with pool OR burgers, got %d", len(orMatches))
	}

	// 7. Test pg_trgm Fuzzy Name Search (typo-tolerant)
	typoQuery := "Bolla Ocho"
	fuzzyMatches, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:      userA.ID,
		SearchQuery: &typoQuery,
		TagSlugs:    []string{},
		LimitCount:  10,
		OffsetCount: 0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (fuzzy pg_trgm) failed: %v", err)
	}
	if len(fuzzyMatches) == 0 || fuzzyMatches[0].ID != lasMercedesPlace.ID {
		t.Fatalf("expected fuzzy search for %q to return Las Mercedes place first, got %+v", typoQuery, fuzzyMatches)
	}

	// 8. Test Strict Per-User Ownership Isolation
	userBPlaces, err := q.SearchPlaces(ctx, sqlcdb.SearchPlacesParams{
		UserID:      userB.ID,
		TagSlugs:    []string{},
		LimitCount:  20,
		OffsetCount: 0,
	})
	if err != nil {
		t.Fatalf("SearchPlaces (userB) failed: %v", err)
	}
	if len(userBPlaces) != 0 {
		t.Fatalf("expected userB to see 0 places belonging to userA, got %d", len(userBPlaces))
	}

	// 9. Test Lists & Photos CRUD
	fridayList, err := q.CreateList(ctx, sqlcdb.CreateListParams{
		UserID:      userA.ID,
		Name:        "Friday Night Caracas",
		Description: "Top spots for pool and drinks",
		Emoji:       "🎱",
	})
	if err != nil {
		t.Fatalf("CreateList failed: %v", err)
	}
	rowsAdded, err := q.AddPlaceToList(ctx, sqlcdb.AddPlaceToListParams{
		PlaceID: lasMercedesPlace.ID,
		ListID:  fridayList.ID,
		UserID:  userA.ID,
	})
	if err != nil || rowsAdded != 1 {
		t.Fatalf("AddPlaceToList failed: rows=%d err=%v", rowsAdded, err)
	}
	listPlaces, err := q.ListPlacesInList(ctx, sqlcdb.ListPlacesInListParams{
		ListID: fridayList.ID,
		UserID: userA.ID,
	})
	if err != nil || len(listPlaces) != 1 {
		t.Fatalf("ListPlacesInList expected 1 place, got %d (err=%v)", len(listPlaces), err)
	}
}
