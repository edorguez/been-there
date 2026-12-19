package enrichment

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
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

type memoryJobRepo struct {
	mu   sync.Mutex
	jobs map[uuid.UUID]EnrichmentJob
}

func newMemoryJobRepo() *memoryJobRepo {
	return &memoryJobRepo{jobs: map[uuid.UUID]EnrichmentJob{}}
}

func (r *memoryJobRepo) Create(_ context.Context, userID uuid.UUID, sourceType, objectKey, sourceURL string) (EnrichmentJob, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	job := EnrichmentJob{
		ID:              uuid.New(),
		UserID:          userID,
		SourceType:      sourceType,
		SourceObjectKey: objectKey,
		SourceURL:       sourceURL,
		Status:          "pending",
		CreatedAt:       time.Now(),
		UpdatedAt:       time.Now(),
	}
	r.jobs[job.ID] = job
	return job, nil
}

func (r *memoryJobRepo) GetByID(_ context.Context, id, userID uuid.UUID) (EnrichmentJob, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	job, ok := r.jobs[id]
	if !ok || job.UserID != userID {
		return EnrichmentJob{}, ErrJobNotFound
	}
	return job, nil
}

func (r *memoryJobRepo) UpdateStatus(_ context.Context, id, userID uuid.UUID, status string, draft *ExtractedPlaceDraft, errMsg string) (EnrichmentJob, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	job, ok := r.jobs[id]
	if !ok || job.UserID != userID {
		return EnrichmentJob{}, ErrJobNotFound
	}
	job.Status = status
	job.ExtractedDraft = draft
	job.ErrorMessage = errMsg
	job.UpdatedAt = time.Now()
	r.jobs[id] = job
	return job, nil
}

type stubVisionParser struct {
	draft ExtractedPlaceDraft
	err   error
}

func (p *stubVisionParser) ParseScreenshot(_ context.Context, _, _ string) (ExtractedPlaceDraft, error) {
	if p.err != nil {
		return ExtractedPlaceDraft{}, p.err
	}
	return p.draft, nil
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
				GooglePlaceID:   "gp_1",
				Name:            "Cafe Avila",
				Latitude:        10.49,
				Longitude:       -66.85,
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

func TestParseGeminiDraftJSON(t *testing.T) {
	raw := "```json\n{\"name\":\"Azotea CCS\",\"city\":\"Caracas\",\"neighborhood\":\"Las Mercedes\",\"primary_category\":\"unknown_cat\",\"instagram_handle\":\"@azoteaccs\",\"menu_highlights\":[\"Smash Burger\"]}\n```"
	draft, err := parseGeminiDraftJSON(raw)
	if err != nil {
		t.Fatalf("expected valid draft, got error: %v", err)
	}
	if draft.Name != "Azotea CCS" || draft.InstagramHandle != "azoteaccs" || draft.PrimaryCategory != "other" {
		t.Fatalf("unexpected draft normalization: %+v", draft)
	}
	if len(draft.MenuHighlights) != 1 || draft.MenuHighlights[0] != "Smash Burger" {
		t.Fatalf("expected menu highlight, got %+v", draft.MenuHighlights)
	}
}

func TestScreenshotJobLifecycleAndUserIsolation(t *testing.T) {
	repo := newMemoryJobRepo()
	parser := &stubVisionParser{
		draft: ExtractedPlaceDraft{
			Name:            "Bodegon Nocturno",
			City:            "Caracas",
			PrimaryCategory: "bar",
		},
	}
	ownerID := uuid.New()
	otherUserID := uuid.New()

	job, err := repo.Create(context.Background(), ownerID, "instagram_screenshot", "shots/1.jpg", "https://cdn.local/shots/1.jpg")
	if err != nil {
		t.Fatalf("create job failed: %v", err)
	}

	RunScreenshotExtraction(context.Background(), repo, parser, job)

	updated, err := repo.GetByID(context.Background(), job.ID, ownerID)
	if err != nil {
		t.Fatalf("expected owner to fetch job, got %v", err)
	}
	if updated.Status != "completed" || updated.ExtractedDraft == nil || updated.ExtractedDraft.Name != "Bodegon Nocturno" {
		t.Fatalf("unexpected completed job: %+v", updated)
	}

	if _, err := repo.GetByID(context.Background(), job.ID, otherUserID); !errors.Is(err, ErrJobNotFound) {
		t.Fatalf("expected ErrJobNotFound for non-owner, got %v", err)
	}

	// Failure path
	failJob, _ := repo.Create(context.Background(), ownerID, "menu_screenshot", "shots/2.jpg", "https://cdn.local/shots/2.jpg")
	RunScreenshotExtraction(context.Background(), repo, &stubVisionParser{err: errors.New("vision timeout")}, failJob)
	failed, _ := repo.GetByID(context.Background(), failJob.ID, ownerID)
	if failed.Status != "failed" || failed.ErrorMessage != "vision timeout" {
		t.Fatalf("expected failed status with message, got %+v", failed)
	}
}

func TestValidateScreenshotURL_SSRFDefense(t *testing.T) {
	disallowed := []string{
		"http://169.254.169.254/latest/meta-data/",
		"https://127.0.0.1/secret.png",
		"https://10.0.0.5/internal.jpg",
		"https://192.168.1.10/router.jpg",
		"https://localhost:8080/shot.png",
		"file:///etc/passwd",
		"http://cdn.example.com/plain-http.jpg",
	}
	for _, raw := range disallowed {
		if err := validateScreenshotURL(raw, "http://localhost:9000/been-there-media"); err == nil {
			t.Fatalf("expected SSRF URL to be rejected: %q", raw)
		}
	}

	allowed := []struct {
		url    string
		prefix string
	}{
		{"https://pub.r2.dev/been-there/shot.jpg", ""},
		{"http://localhost:9000/been-there-media/screenshots/1.jpg", "http://localhost:9000/been-there-media"},
	}
	for _, tc := range allowed {
		if err := validateScreenshotURL(tc.url, tc.prefix); err != nil {
			t.Fatalf("expected URL %q to be allowed, got %v", tc.url, err)
		}
	}
}
