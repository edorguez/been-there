package storage_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

func TestS3Store_PresignPutAndPublicURL(t *testing.T) {
	store, err := storage.NewS3Store(storage.S3Config{
		Endpoint:     "http://localhost:9000",
		PublicURL:    "https://media.beenthere.app/",
		Region:       "auto",
		Bucket:       "been-there-media",
		AccessKey:    "test-access",
		SecretKey:    "test-secret",
		UsePathStyle: true,
	})
	if err != nil {
		t.Fatalf("NewS3Store: %v", err)
	}

	res, err := store.PresignPut(context.Background(), "/users/u1/place/photo.jpg", "image/jpeg", 2048, 10*time.Minute)
	if err != nil {
		t.Fatalf("PresignPut: %v", err)
	}
	if res.ObjectKey != "users/u1/place/photo.jpg" {
		t.Fatalf("ObjectKey = %q", res.ObjectKey)
	}
	if res.PublicURL != "https://media.beenthere.app/users/u1/place/photo.jpg" {
		t.Fatalf("PublicURL = %q", res.PublicURL)
	}
	if !strings.HasPrefix(res.UploadURL, "http://localhost:9000/been-there-media/users/u1/place/photo.jpg?") {
		t.Fatalf("unexpected UploadURL: %q", res.UploadURL)
	}
	if res.Headers["Content-Type"] != "image/jpeg" {
		t.Fatalf("expected Content-Type header image/jpeg, got %q", res.Headers["Content-Type"])
	}
}

func TestNewS3Store_Validation(t *testing.T) {
	if _, err := storage.NewS3Store(storage.S3Config{Endpoint: "http://localhost:9000"}); err == nil {
		t.Fatal("expected error when bucket is missing")
	}
	if _, err := storage.NewS3Store(storage.S3Config{Bucket: "been-there-media"}); err == nil {
		t.Fatal("expected error when endpoint is missing")
	}
}
