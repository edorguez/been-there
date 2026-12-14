package lists_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/lists"
	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

type stubListRepo struct {
	created lists.List
}

func (r *stubListRepo) Create(_ context.Context, userID uuid.UUID, name, description, emoji string) (lists.List, error) {
	r.created = lists.List{ID: uuid.New(), UserID: userID, Name: name, Description: description, Emoji: emoji}
	return r.created, nil
}
func (r *stubListRepo) ListByUser(_ context.Context, _ uuid.UUID) ([]lists.List, error) {
	return []lists.List{r.created}, nil
}
func (r *stubListRepo) GetByID(_ context.Context, _, _ uuid.UUID) (lists.List, error) {
	return r.created, nil
}
func (r *stubListRepo) GetDetail(_ context.Context, _, _ uuid.UUID) (lists.ListDetail, error) {
	return lists.ListDetail{List: r.created, Places: []lists.ListPlaceSummary{}}, nil
}
func (r *stubListRepo) Update(_ context.Context, _, _ uuid.UUID, name, description, emoji string) (lists.List, error) {
	r.created.Name = name
	r.created.Description = description
	r.created.Emoji = emoji
	return r.created, nil
}
func (r *stubListRepo) Delete(_ context.Context, _, _ uuid.UUID) error          { return nil }
func (r *stubListRepo) AddPlace(_ context.Context, _, _, _ uuid.UUID) error    { return nil }
func (r *stubListRepo) RemovePlace(_ context.Context, _, _, _ uuid.UUID) error { return nil }

func TestListsService_Validation(t *testing.T) {
	svc := lists.NewService(&stubListRepo{})
	ctx := context.Background()
	uid := uuid.New()

	if _, err := svc.CreateList(ctx, uid, lists.CreateListInput{Name: "   "}); err != lists.ErrInvalidListName {
		t.Fatalf("err = %v, want ErrInvalidListName", err)
	}

	created, err := svc.CreateList(ctx, uid, lists.CreateListInput{Name: "Friday Crew"})
	if err != nil {
		t.Fatalf("CreateList: %v", err)
	}
	if created.Emoji != "📍" {
		t.Fatalf("expected default emoji 📍, got %q", created.Emoji)
	}
}

func TestListsCRUD_And_Ownership_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres lists integration test: DATABASE_URL not set")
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
	placesSvc := places.NewService(places.NewPostgresRepository(queries))
	listsSvc := lists.NewService(lists.NewPostgresRepository(queries))

	clerkA := "user_list_a_" + uuid.NewString()
	clerkB := "user_list_b_" + uuid.NewString()
	userA, err := userSvc.EnsureUser(ctx, auth.Claims{ClerkUserID: clerkA, Email: clerkA + "@example.com"})
	if err != nil {
		t.Fatalf("EnsureUser A: %v", err)
	}
	userB, err := userSvc.EnsureUser(ctx, auth.Claims{ClerkUserID: clerkB, Email: clerkB + "@example.com"})
	if err != nil {
		t.Fatalf("EnsureUser B: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), "DELETE FROM users WHERE id IN ($1, $2)", userA.ID, userB.ID)
	})

	placeA, err := placesSvc.CreatePlace(ctx, userA.ID, places.CreatePlaceInput{
		Name:            "Date Night Bistro",
		Status:          places.StatusBeenThere,
		Latitude:        10.491,
		Longitude:       -66.851,
		PrimaryCategory: "restaurant",
	})
	if err != nil {
		t.Fatalf("CreatePlace A: %v", err)
	}

	r := chi.NewMux()
	api := humachi.New(r, huma.DefaultConfig("test", "0.1.0"))
	currentUser := userA
	injectAuth := func(hctx huma.Context, next func(huma.Context)) {
		ctxWithUser := auth.WithUser(hctx.Context(), auth.AuthenticatedUser{ID: currentUser.ID, ClerkUserID: currentUser.ClerkUserID})
		next(huma.WithContext(hctx, ctxWithUser))
	}
	lists.RegisterRoutes(api, listsSvc, injectAuth)

	// 1. User A creates a list.
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/v1/lists", bytes.NewBufferString(`{"name":"Date Night","emoji":"🍷"}`))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("POST /v1/lists = %d, want 201 (body: %s)", rec.Code, rec.Body.String())
	}
	var created lists.List
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatalf("unmarshal created list: %v", err)
	}

	// 2. Add placeA to list (idempotent).
	addPayload, _ := json.Marshal(map[string]string{"place_id": placeA.ID.String()})
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/v1/lists/"+created.ID.String()+"/places", bytes.NewReader(addPayload))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("POST /v1/lists/{id}/places = %d, want 204 (body: %s)", rec.Code, rec.Body.String())
	}

	// 3. Get list detail shows 1 place.
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/v1/lists/"+created.ID.String(), nil)
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /v1/lists/{id} = %d, want 200", rec.Code)
	}
	var detail lists.ListDetail
	if err := json.Unmarshal(rec.Body.Bytes(), &detail); err != nil {
		t.Fatalf("unmarshal detail: %v", err)
	}
	if detail.PlaceCount != 1 || len(detail.Places) != 1 || detail.Places[0].ID != placeA.ID {
		t.Fatalf("expected 1 place in detail, got count=%d len=%d", detail.PlaceCount, len(detail.Places))
	}

	// 4. User B cannot access User A's list (404 isolation).
	currentUser = userB
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/v1/lists/"+created.ID.String(), nil)
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("User B GET /v1/lists/{id} = %d, want 404", rec.Code)
	}

	// 5. User A removes place and deletes list.
	currentUser = userA
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodDelete, "/v1/lists/"+created.ID.String()+"/places/"+placeA.ID.String(), nil)
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE /v1/lists/{id}/places/{place_id} = %d, want 204", rec.Code)
	}

	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodDelete, "/v1/lists/"+created.ID.String(), nil)
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE /v1/lists/{id} = %d, want 204", rec.Code)
	}
}
