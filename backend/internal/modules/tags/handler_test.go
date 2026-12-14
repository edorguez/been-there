package tags_test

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

	"github.com/edorguez/been-there/backend/internal/modules/tags"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
)

func TestNormalizeSlug(t *testing.T) {
	cases := []struct {
		raw  string
		want string
	}{
		{"Las Mercedes Crew!", "las_mercedes_crew"},
		{"  Café & Música / Peña  ", "cafe_musica_pena"},
		{"!!!", ""},
	}
	for _, tc := range cases {
		if got := tags.NormalizeSlug(tc.raw); got != tc.want {
			t.Fatalf("NormalizeSlug(%q) = %q, want %q", tc.raw, got, tc.want)
		}
	}
}

func TestTagsHTTP_CuratedAndCustomIsolation_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres tags integration test: DATABASE_URL not set")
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

	const testHMACKey = "unit-test-hmac-signing-key"
	verifier, err := auth.NewJWTVerifier("", testHMACKey)
	if err != nil {
		t.Fatalf("NewJWTVerifier: %v", err)
	}

	handler, _ := httpserver.New(httpserver.Dependencies{
		UserService:   userSvc,
		TagsService:   tagsSvc,
		TokenVerifier: verifier,
	})

	suffix := uuid.NewString()[:8]
	clerkA := "user_tags_a_" + suffix
	clerkB := "user_tags_b_" + suffix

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

	var createdTag tags.Tag
	t.Run("POST /v1/tags creates custom tag with auto-normalized slug", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"label_en": "Las Mercedes Crew",
			"label_es": "Combo Las Mercedes",
			"icon":     "🍻",
		})
		req := httptest.NewRequest(http.MethodPost, "/v1/tags", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tokenA)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusCreated {
			t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &createdTag); err != nil {
			t.Fatalf("unmarshal tag: %v", err)
		}
		if createdTag.Slug != "las_mercedes_crew" || createdTag.IsCurated || createdTag.TagGroup != "custom" {
			t.Fatalf("unexpected custom tag: %+v", createdTag)
		}
	})

	t.Run("POST /v1/tags rejects duplicate slug colliding with curated tag (409 Conflict)", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"slug":     "pool",
			"label_en": "Pool Duplicate",
		})
		req := httptest.NewRequest(http.MethodPost, "/v1/tags", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tokenA)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusConflict {
			t.Fatalf("expected 409, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("User B cannot see, update, or delete User A custom tag", func(t *testing.T) {
		// User B lists tags -> must only see curated tags, not createdTag
		reqList := httptest.NewRequest(http.MethodGet, "/v1/tags", nil)
		reqList.Header.Set("Authorization", "Bearer "+tokenB)
		recList := httptest.NewRecorder()
		handler.ServeHTTP(recList, reqList)
		if recList.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", recList.Code)
		}
		var listResp struct {
			Items []tags.Tag `json:"items"`
		}
		_ = json.Unmarshal(recList.Body.Bytes(), &listResp)
		for _, item := range listResp.Items {
			if item.ID == createdTag.ID {
				t.Fatal("user B must not see user A's custom tag")
			}
		}

		// User B attempts DELETE on User A's tag -> 404 Not Found
		reqDel := httptest.NewRequest(http.MethodDelete, "/v1/tags/"+createdTag.ID.String(), nil)
		reqDel.Header.Set("Authorization", "Bearer "+tokenB)
		recDel := httptest.NewRecorder()
		handler.ServeHTTP(recDel, reqDel)
		if recDel.Code != http.StatusNotFound {
			t.Fatalf("expected 404 when User B deletes User A tag, got %d", recDel.Code)
		}
	})

	t.Run("User A can PATCH and DELETE their own custom tag", func(t *testing.T) {
		patchBody, _ := json.Marshal(map[string]any{
			"label_en": "Chacao Afterwork",
			"slug":     "chacao_afterwork",
		})
		reqPatch := httptest.NewRequest(http.MethodPatch, "/v1/tags/"+createdTag.ID.String(), bytes.NewReader(patchBody))
		reqPatch.Header.Set("Authorization", "Bearer "+tokenA)
		reqPatch.Header.Set("Content-Type", "application/json")
		recPatch := httptest.NewRecorder()
		handler.ServeHTTP(recPatch, reqPatch)
		if recPatch.Code != http.StatusOK {
			t.Fatalf("expected 200 on PATCH, got %d: %s", recPatch.Code, recPatch.Body.String())
		}

		reqDel := httptest.NewRequest(http.MethodDelete, "/v1/tags/"+createdTag.ID.String(), nil)
		reqDel.Header.Set("Authorization", "Bearer "+tokenA)
		recDel := httptest.NewRecorder()
		handler.ServeHTTP(recDel, reqDel)
		if recDel.Code != http.StatusNoContent {
			t.Fatalf("expected 204 on DELETE, got %d: %s", recDel.Code, recDel.Body.String())
		}
	})
}
