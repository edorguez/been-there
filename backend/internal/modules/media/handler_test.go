package media_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/media"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

type stubStore struct{}

func (stubStore) PresignPut(_ context.Context, key, contentType string, _ int64, ttl time.Duration) (storage.PresignedPutResult, error) {
	return storage.PresignedPutResult{
		UploadURL: "https://r2.example.com/upload/" + key,
		ObjectKey: key,
		PublicURL: "https://media.beenthere.app/" + key,
		Headers:   map[string]string{"Content-Type": contentType},
		ExpiresAt: time.Now().UTC().Add(ttl),
	}, nil
}
func (stubStore) DeleteObject(_ context.Context, _ string) error { return nil }
func (stubStore) PublicURL(key string) string                    { return "https://media.beenthere.app/" + key }

func TestPresignMediaUpload(t *testing.T) {
	userID := uuid.New()
	r := chi.NewMux()
	api := humachi.New(r, huma.DefaultConfig("test", "0.1.0"))
	injectAuth := func(hctx huma.Context, next func(huma.Context)) {
		ctxWithUser := auth.WithUser(hctx.Context(), auth.AuthenticatedUser{ID: userID, ClerkUserID: "user_media"})
		next(huma.WithContext(hctx, ctxWithUser))
	}
	media.RegisterRoutes(api, media.NewService(stubStore{}), injectAuth)

	t.Run("issues user-scoped presigned upload URL", func(t *testing.T) {
		body := bytes.NewBufferString(`{"content_type":"image/webp","content_length":102400,"kind":"place"}`)
		req := httptest.NewRequest(http.MethodPost, "/v1/media/presign", body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (body: %s)", rec.Code, rec.Body.String())
		}

		var res storage.PresignedPutResult
		if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
			t.Fatalf("unmarshal: %v", err)
		}
		wantPrefix := "users/" + userID.String() + "/place/"
		if !strings.HasPrefix(res.ObjectKey, wantPrefix) || !strings.HasSuffix(res.ObjectKey, ".webp") {
			t.Fatalf("unexpected ObjectKey: %q", res.ObjectKey)
		}
	})

	t.Run("rejects unsupported MIME type", func(t *testing.T) {
		body := bytes.NewBufferString(`{"content_type":"application/pdf","content_length":1024,"kind":"place"}`)
		req := httptest.NewRequest(http.MethodPost, "/v1/media/presign", body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("status = %d, want 422", rec.Code)
		}
	})

	t.Run("rejects oversized upload beyond 10MB", func(t *testing.T) {
		body := bytes.NewBufferString(`{"content_type":"image/jpeg","content_length":20000000,"kind":"place"}`)
		req := httptest.NewRequest(http.MethodPost, "/v1/media/presign", body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("status = %d, want 422", rec.Code)
		}
	})
}
