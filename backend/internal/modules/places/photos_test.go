package places_test

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

type stubPhotoStore struct {
	deletedKeys []string
}

func (s *stubPhotoStore) PresignPut(_ context.Context, key, contentType string, _ int64, ttl time.Duration) (storage.PresignedPutResult, error) {
	return storage.PresignedPutResult{
		UploadURL: "https://r2.example.com/" + key,
		ObjectKey: key,
		PublicURL: s.PublicURL(key),
		Headers:   map[string]string{"Content-Type": contentType},
		ExpiresAt: time.Now().UTC().Add(ttl),
	}, nil
}

func (s *stubPhotoStore) DeleteObject(_ context.Context, key string) error {
	s.deletedKeys = append(s.deletedKeys, key)
	return nil
}

func (s *stubPhotoStore) PublicURL(key string) string {
	return "https://media.beenthere.app/" + key
}

type photoStubRepo struct {
	stubSearchRepo
	saved places.PlacePhoto
}

func (r *photoStubRepo) AddPhoto(_ context.Context, _, placeID uuid.UUID, objectKey, url, kind, caption string, sortOrder int32) (places.PlacePhoto, error) {
	r.saved = places.PlacePhoto{
		ID:        uuid.New(),
		PlaceID:   placeID,
		ObjectKey: objectKey,
		URL:       url,
		Kind:      kind,
		Caption:   caption,
		SortOrder: sortOrder,
	}
	return r.saved, nil
}

func (r *photoStubRepo) GetPhotoByID(_ context.Context, _, _, _ uuid.UUID) (places.PlacePhoto, error) {
	return r.saved, nil
}

func (r *photoStubRepo) DeletePhoto(_ context.Context, _, _, _ uuid.UUID) error {
	return nil
}

func TestPlacePhotos_AttachResolveAndDelete(t *testing.T) {
	ctx := context.Background()
	uid := uuid.New()
	otherUID := uuid.New()
	pid := uuid.New()
	repo := &photoStubRepo{}
	cache := newMemQueryCache()
	store := &stubPhotoStore{}
	svc := places.NewService(repo, cache).WithObjectStore(store)

	validKey := fmt.Sprintf("users/%s/place/pic.jpg", uid.String())

	// 1. Resolves public URL automatically from user-scoped object_key.
	photo, err := svc.AddPhoto(ctx, uid, pid, places.AddPhotoInput{
		ObjectKey: validKey,
		Kind:      "place",
		Caption:   "Rooftop sunset",
	})
	if err != nil {
		t.Fatalf("AddPhoto: %v", err)
	}
	if photo.URL != "https://media.beenthere.app/"+validKey {
		t.Fatalf("unexpected resolved URL: %q", photo.URL)
	}
	if cache.invalidated != 1 {
		t.Fatalf("expected cache invalidation on AddPhoto")
	}

	// 2. Rejects cross-user IDOR and path-traversal object keys.
	badKeys := []string{
		fmt.Sprintf("users/%s/place/stolen.jpg", otherUID.String()),
		fmt.Sprintf("users/%s/../%s/place/stolen.jpg", uid.String(), otherUID.String()),
		"/" + validKey,
		"arbitrary/bucket/key.jpg",
	}
	for _, k := range badKeys {
		if _, err := svc.AddPhoto(ctx, uid, pid, places.AddPhotoInput{ObjectKey: k}); err != places.ErrInvalidObjectKey {
			t.Fatalf("AddPhoto(%q) err = %v, want ErrInvalidObjectKey", k, err)
		}
	}

	// 3. Rejects invalid URL scheme.
	if _, err := svc.AddPhoto(ctx, uid, pid, places.AddPhotoInput{
		URL: "javascript:alert(1)",
	}); err != places.ErrInvalidPhotoURL {
		t.Fatalf("err = %v, want ErrInvalidPhotoURL", err)
	}

	// 4. DeletePhoto cleans up user-scoped S3 object and invalidates cache.
	if err := svc.DeletePhoto(ctx, uid, pid, photo.ID); err != nil {
		t.Fatalf("DeletePhoto: %v", err)
	}
	if len(store.deletedKeys) != 1 || store.deletedKeys[0] != validKey {
		t.Fatalf("expected S3 deletion of %q, got %v", validKey, store.deletedKeys)
	}
	if cache.invalidated != 2 {
		t.Fatalf("expected cache invalidation on DeletePhoto")
	}
}
