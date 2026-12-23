package users_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
)

type inMemoryUsersRepo struct {
	mu      sync.Mutex
	byID    map[uuid.UUID]users.Profile
	byClerk map[string]uuid.UUID
}

func newInMemoryUsersRepo() *inMemoryUsersRepo {
	return &inMemoryUsersRepo{
		byID:    make(map[uuid.UUID]users.Profile),
		byClerk: make(map[string]uuid.UUID),
	}
}

func (r *inMemoryUsersRepo) UpsertByClerkID(_ context.Context, in users.UpsertByClerkInput) (users.Profile, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	if id, ok := r.byClerk[in.ClerkUserID]; ok {
		p := r.byID[id]
		if in.Email != "" {
			p.Email = in.Email
		}
		if in.DisplayName != "" {
			p.DisplayName = in.DisplayName
		}
		if in.AvatarURL != "" {
			p.AvatarURL = in.AvatarURL
		}
		p.UpdatedAt = now
		r.byID[id] = p
		return p, nil
	}

	id := uuid.New()
	p := users.Profile{
		ID:                id,
		ClerkUserID:       in.ClerkUserID,
		Email:             in.Email,
		DisplayName:       in.DisplayName,
		AvatarURL:         in.AvatarURL,
		PreferredLanguage: users.LangSpanishLATAM,
		DefaultCurrency:   "USD",
		DefaultCity:       "Caracas",
		CreatedAt:         now,
		UpdatedAt:         now,
	}
	r.byClerk[in.ClerkUserID] = id
	r.byID[id] = p
	return p, nil
}

func (r *inMemoryUsersRepo) GetByID(_ context.Context, id uuid.UUID) (users.Profile, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	p, ok := r.byID[id]
	if !ok {
		return users.Profile{}, users.ErrUserNotFound
	}
	return p, nil
}

func (r *inMemoryUsersRepo) UpdatePreferences(_ context.Context, id uuid.UUID, in users.UpdatePreferencesInput) (users.Profile, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	p, ok := r.byID[id]
	if !ok {
		return users.Profile{}, users.ErrUserNotFound
	}
	if in.DisplayName != nil {
		p.DisplayName = *in.DisplayName
	}
	if in.PreferredLanguage != nil {
		p.PreferredLanguage = *in.PreferredLanguage
	}
	if in.DefaultCurrency != nil {
		p.DefaultCurrency = *in.DefaultCurrency
	}
	if in.DefaultCity != nil {
		p.DefaultCity = *in.DefaultCity
	}
	p.UpdatedAt = time.Now().UTC()
	r.byID[id] = p
	return p, nil
}

func TestMeEndpoints_ClerkAuth_JITProvisioning_And_Preferences(t *testing.T) {
	const testHMACKey = "unit-test-hmac-signing-key"
	verifier, err := auth.NewJWTVerifier("", testHMACKey)
	if err != nil {
		t.Fatalf("NewJWTVerifier: %v", err)
	}

	repo := newInMemoryUsersRepo()
	svc := users.NewService(repo)
	handler, _ := httpserver.New(httpserver.Dependencies{
		UserService:   svc,
		TokenVerifier: verifier,
	})

	validToken, err := auth.SignHS256(testHMACKey, map[string]any{
		"sub":   "user_clerk_jit_001",
		"email": "eduardo@caracas.dev",
		"name":  "Eduardo R.",
		"exp":   time.Now().Add(10 * time.Minute).Unix(),
	})
	if err != nil {
		t.Fatalf("SignHS256: %v", err)
	}

	t.Run("GET /v1/me without token returns 401", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/v1/me", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("GET /v1/me with valid Clerk token lazily provisions user with Caracas defaults", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/v1/me", nil)
		req.Header.Set("Authorization", "Bearer "+validToken)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
		}

		var profile users.Profile
		if err := json.Unmarshal(rec.Body.Bytes(), &profile); err != nil {
			t.Fatalf("unmarshal profile: %v", err)
		}
		if profile.ClerkUserID != "user_clerk_jit_001" {
			t.Fatalf("unexpected clerk_user_id: %s", profile.ClerkUserID)
		}
		if profile.PreferredLanguage != "es-419" || profile.DefaultCurrency != "USD" || profile.DefaultCity != "Caracas" {
			t.Fatalf("unexpected defaults: %+v", profile)
		}
	})

	t.Run("PATCH /v1/me updates preferred_language to en-US, currency, and city", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"display_name":       "Eduardo Rodriguez",
			"preferred_language": "en-US",
			"default_currency":   "EUR",
			"default_city":       "Madrid",
		})
		req := httptest.NewRequest(http.MethodPatch, "/v1/me", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+validToken)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
		}

		var updated users.Profile
		if err := json.Unmarshal(rec.Body.Bytes(), &updated); err != nil {
			t.Fatalf("unmarshal updated profile: %v", err)
		}
		if updated.PreferredLanguage != "en-US" || updated.DefaultCurrency != "EUR" || updated.DefaultCity != "Madrid" {
			t.Fatalf("unexpected updated fields: %+v", updated)
		}
	})

	t.Run("PATCH /v1/me rejects unsupported preferred_language with 422", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"preferred_language": "fr-FR",
		})
		req := httptest.NewRequest(http.MethodPatch, "/v1/me", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+validToken)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("expected 422, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("PATCH /v1/me rejects invalid currency format with 422", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"default_currency": "US$",
		})
		req := httptest.NewRequest(http.MethodPatch, "/v1/me", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+validToken)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("expected 422, got %d: %s", rec.Code, rec.Body.String())
		}
	})
}

func TestPostgresRepository_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres users integration test: DATABASE_URL not set")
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

	repo := users.NewPostgresRepository(sqlcdb.New(pool))
	svc := users.NewService(repo)

	clerkID := "user_clerk_pg_" + uuid.NewString()[:8]
	authUser, err := svc.EnsureUser(ctx, auth.Claims{
		ClerkUserID: clerkID,
		Email:       "pgtest@beenthere.app",
		DisplayName: "PG Tester",
		AvatarURL:   "https://example.com/pg.png",
	})
	if err != nil {
		t.Fatalf("EnsureUser: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE id = $1", authUser.ID)
	})

	lang := users.LangEnglishUS
	city := "Valencia"
	updated, err := svc.UpdateMe(ctx, authUser.ID, users.UpdatePreferencesInput{
		PreferredLanguage: &lang,
		DefaultCity:       &city,
	})
	if err != nil {
		t.Fatalf("UpdateMe: %v", err)
	}
	if updated.PreferredLanguage != users.LangEnglishUS || updated.DefaultCity != "Valencia" {
		t.Fatalf("unexpected updated profile: %+v", updated)
	}
}

type fakeCleaner struct{}

func (fakeCleaner) DeleteIdentity(context.Context, string) error     { return nil }
func (fakeCleaner) DeleteUserMedia(context.Context, uuid.UUID) error { return nil }

func TestAccountDeletion(t *testing.T) {
	ctx := context.Background()
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("DATABASE_URL required for integration")
	}
	pool, err := db.NewPool(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	q := sqlcdb.New(pool)
	svc := users.NewService(users.NewPostgresRepository(q))
	svc.ConfigureDeletions(q, fakeCleaner{}, fakeCleaner{})
	secret := uuid.NewString()
	verifier, err := auth.NewJWTVerifier("", secret)
	if err != nil {
		t.Fatal(err)
	}
	handler, _ := httpserver.New(httpserver.Dependencies{UserService: svc, TokenVerifier: verifier})
	issue := func() (auth.AuthenticatedUser, string) {
		subject := "user_" + uuid.NewString()
		u, err := svc.EnsureUser(ctx, auth.Claims{ClerkUserID: subject})
		if err != nil {
			t.Fatal(err)
		}
		token, err := auth.SignHS256(secret, map[string]any{"sub": subject, "exp": time.Now().Add(time.Minute).Unix()})
		if err != nil {
			t.Fatal(err)
		}
		return u, token
	}
	owner, token := issue()
	other, otherToken := issue()
	defer func() {
		if _, err := pool.Exec(ctx, "DELETE FROM users WHERE id IN ($1,$2)", owner.ID, other.ID); err != nil {
			t.Error(err)
		}
		if err := q.FinishAccountDeletion(ctx, owner.ID); err != nil {
			t.Error(err)
		}
	}()
	for _, tc := range []struct {
		method, token string
		status        int
	}{
		{http.MethodDelete, "", 401},
		{http.MethodDelete, token, 202},
		{http.MethodDelete, token, 202},
		{http.MethodGet, token, 401},
		{http.MethodGet, otherToken, 200},
	} {
		req := httptest.NewRequest(tc.method, "/v1/me", nil)
		if tc.token != "" {
			req.Header.Set("Authorization", "Bearer "+tc.token)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != tc.status {
			t.Fatalf("%s got %d expected %d: %s", tc.method, rec.Code, tc.status, rec.Body.String())
		}
	}
	if _, err := svc.GetMe(ctx, owner.ID); !errors.Is(err, users.ErrUserNotFound) {
		t.Errorf("deleted owner: %v", err)
	}
}
