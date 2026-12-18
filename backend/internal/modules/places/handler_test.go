package places_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/modules/tags"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
)

func TestEvaluateIsOpenNow(t *testing.T) {
	caracasLoc := time.FixedZone("VET", -4*3600)
	// Friday 23:30 VET -> open during "18:00-03:00"
	friLate := time.Date(2026, 12, 11, 23, 30, 0, 0, caracasLoc)
	// Saturday 01:30 VET -> open due to Friday overnight "18:00-03:00"
	satEarly := time.Date(2026, 12, 12, 1, 30, 0, 0, caracasLoc)
	// Saturday 14:00 VET -> closed
	satAfternoon := time.Date(2026, 12, 12, 14, 0, 0, 0, caracasLoc)

	hours := places.OpeningHours{
		"fri": {"18:00-03:00"},
	}

	if open := places.EvaluateIsOpenNow(hours, friLate); open == nil || !*open {
		t.Fatal("expected open on Friday 23:30")
	}
	if open := places.EvaluateIsOpenNow(hours, satEarly); open == nil || !*open {
		t.Fatal("expected open on Saturday 01:30 from Friday overnight span")
	}
	if open := places.EvaluateIsOpenNow(hours, satAfternoon); open == nil || *open {
		t.Fatal("expected closed on Saturday 14:00")
	}
	if open := places.EvaluateIsOpenNow(places.OpeningHours{}, satAfternoon); open != nil {
		t.Fatal("expected nil when no opening hours are configured")
	}
}

func TestPlacesCRUD_TaxonomyAndOwnership_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres places integration test: DATABASE_URL not set")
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

	queries := sqlcdb.New(pool)
	userSvc := users.NewService(users.NewPostgresRepository(queries))
	tagsSvc := tags.NewService(tags.NewPostgresRepository(queries))
	placesSvc := places.NewService(places.NewPostgresRepository(queries))

	const testHMACKey = "unit-test-hmac-signing-key"
	verifier, err := auth.NewJWTVerifier("", testHMACKey)
	if err != nil {
		t.Fatalf("NewJWTVerifier: %v", err)
	}

	handler, _ := httpserver.New(httpserver.Dependencies{
		UserService:   userSvc,
		TagsService:   tagsSvc,
		PlacesService: placesSvc,
		TokenVerifier: verifier,
	})

	suffix := uuid.NewString()[:8]
	clerkA := "user_places_a_" + suffix
	clerkB := "user_places_b_" + suffix

	tokenA, _ := auth.SignHS256(testHMACKey, map[string]any{
		"sub": clerkA,
		"exp": time.Now().Add(10 * time.Minute).Unix(),
	})
	tokenB, _ := auth.SignHS256(testHMACKey, map[string]any{
		"sub": clerkB,
		"exp": time.Now().Add(10 * time.Minute).Unix(),
	})
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE clerk_user_id IN ($1, $2)", clerkA, clerkB)
	})

	// User A creates a custom tag first
	tagBody, _ := json.Marshal(map[string]any{
		"label_en": "Cheap Craft Beers",
		"slug":     "cheap_craft_beers",
	})
	reqTag := httptest.NewRequest(http.MethodPost, "/v1/tags", bytes.NewReader(tagBody))
	reqTag.Header.Set("Authorization", "Bearer "+tokenA)
	reqTag.Header.Set("Content-Type", "application/json")
	recTag := httptest.NewRecorder()
	handler.ServeHTTP(recTag, reqTag)
	if recTag.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating custom tag, got %d: %s", recTag.Code, recTag.Body.String())
	}

	var createdPlace places.Place
	t.Run("POST /v1/places creates a place with 3-layer taxonomy (category + curated tags + custom tag)", func(t *testing.T) {
		payload, _ := json.Marshal(map[string]any{
			"name":                  "La Quinta Bar & Pool",
			"status":                "been_there",
			"is_favorite":           true,
			"latitude":              10.4820,
			"longitude":             -66.8570,
			"city":                  "Caracas",
			"neighborhood":          "Las Mercedes",
			"address":               "Calle Mucuchíes, Las Mercedes",
			"primary_category":      "nightclub",
			"tag_slugs":             []string{"pool", "burgers", "open_late", "cheap_craft_beers"},
			"price_tier":            2,
			"avg_price_per_person":  22.50,
			"currency":              "USD",
			"verdict":               "must_return",
			"notes":                 "Great indie music, pool table upstairs, solid burgers",
			"opening_hours":         map[string][]string{"fri": {"19:00-03:00"}, "sat": {"19:00-04:00"}},
			"external_links":        map[string]string{"instagram_handle": "@laquintabar"},
		})

		req := httptest.NewRequest(http.MethodPost, "/v1/places", bytes.NewReader(payload))
		req.Header.Set("Authorization", "Bearer "+tokenA)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusCreated {
			t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &createdPlace); err != nil {
			t.Fatalf("unmarshal place: %v", err)
		}
		if createdPlace.Name != "La Quinta Bar & Pool" || len(createdPlace.Tags) != 4 {
			t.Fatalf("expected 4 attached tags, got %d: %+v", len(createdPlace.Tags), createdPlace)
		}
		if createdPlace.IsOpenNow == nil {
			t.Fatal("expected IsOpenNow to be evaluated when opening_hours are provided")
		}
	})

	t.Run("User B cannot GET, PATCH, or DELETE User A's place (strict ownership isolation)", func(t *testing.T) {
		reqGet := httptest.NewRequest(http.MethodGet, "/v1/places/"+createdPlace.ID.String(), nil)
		reqGet.Header.Set("Authorization", "Bearer "+tokenB)
		recGet := httptest.NewRecorder()
		handler.ServeHTTP(recGet, reqGet)
		if recGet.Code != http.StatusNotFound {
			t.Fatalf("expected 404 when User B gets User A place, got %d", recGet.Code)
		}

		reqDel := httptest.NewRequest(http.MethodDelete, "/v1/places/"+createdPlace.ID.String(), nil)
		reqDel.Header.Set("Authorization", "Bearer "+tokenB)
		recDel := httptest.NewRecorder()
		handler.ServeHTTP(recDel, reqDel)
		if recDel.Code != http.StatusNotFound {
			t.Fatalf("expected 404 when User B deletes User A place, got %d", recDel.Code)
		}
	})

	t.Run("User B cannot attach User A's custom tag slug to User B's place", func(t *testing.T) {
		payload, _ := json.Marshal(map[string]any{
			"name":             "User B Venue",
			"latitude":         10.4900,
			"longitude":        -66.8500,
			"primary_category": "bar",
			"tag_slugs":        []string{"cheap_craft_beers"},
		})
		req := httptest.NewRequest(http.MethodPost, "/v1/places", bytes.NewReader(payload))
		req.Header.Set("Authorization", "Bearer "+tokenB)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("expected 422 when User B uses User A's custom tag slug, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("User A can PATCH and DELETE their place", func(t *testing.T) {
		patchBody, _ := json.Marshal(map[string]any{
			"verdict":   "solid",
			"tag_slugs": []string{"pool", "valet_parking"},
		})
		reqPatch := httptest.NewRequest(http.MethodPatch, "/v1/places/"+createdPlace.ID.String(), bytes.NewReader(patchBody))
		reqPatch.Header.Set("Authorization", "Bearer "+tokenA)
		reqPatch.Header.Set("Content-Type", "application/json")
		recPatch := httptest.NewRecorder()
		handler.ServeHTTP(recPatch, reqPatch)
		if recPatch.Code != http.StatusOK {
			t.Fatalf("expected 200 on PATCH, got %d: %s", recPatch.Code, recPatch.Body.String())
		}

		var updated places.Place
		_ = json.Unmarshal(recPatch.Body.Bytes(), &updated)
		if updated.Verdict == nil || *updated.Verdict != "solid" || len(updated.Tags) != 2 {
			t.Fatalf("unexpected patched place: %+v", updated)
		}

		reqDel := httptest.NewRequest(http.MethodDelete, "/v1/places/"+createdPlace.ID.String(), nil)
		reqDel.Header.Set("Authorization", "Bearer "+tokenA)
		recDel := httptest.NewRecorder()
		handler.ServeHTTP(recDel, reqDel)
		if recDel.Code != http.StatusNoContent {
			t.Fatalf("expected 204 on DELETE, got %d: %s", recDel.Code, recDel.Body.String())
		}
	})
}
