package media

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

// MaxUploadBytes bounds direct S3 image uploads to 10 MB to protect R2 storage costs.
const MaxUploadBytes int64 = 10 * 1024 * 1024

// Domain errors for media presigning.
var (
	ErrUnsupportedContentType = errors.New("unsupported image content type")
	ErrInvalidUploadKind      = errors.New("upload kind must be place, menu, or screenshot")
	ErrInvalidContentLength   = errors.New("content_length must be between 1 and 10485760 bytes (10 MB)")
	ErrStorageNotConfigured   = errors.New("object storage is not configured")
)

var allowedContentTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
	"image/heic": ".heic",
	"image/heif": ".heif",
}

var allowedKinds = map[string]bool{
	"place":      true,
	"menu":       true,
	"screenshot": true,
}

// PresignUploadInput defines the payload for POST /v1/media/presign.
type PresignUploadInput struct {
	ContentType   string `json:"content_type" enum:"image/jpeg,image/png,image/webp,image/heic,image/heif" doc:"MIME type of the image to upload"`
	ContentLength int64  `json:"content_length" minimum:"1" maximum:"10485760" doc:"Exact upload size in bytes (max 10 MB)"`
	Kind          string `json:"kind" enum:"place,menu,screenshot" doc:"Upload category: place, menu, or screenshot"`
}

// Service issues time-limited presigned PUT URLs scoped to the authenticated user.
type Service struct {
	store storage.ObjectStore
	ttl   time.Duration
}

// NewService constructs a media presigning service.
func NewService(store storage.ObjectStore) *Service {
	return &Service{
		store: store,
		ttl:   15 * time.Minute,
	}
}

// PresignUpload validates the upload request and generates a user-scoped presigned S3 PUT URL.
func (s *Service) PresignUpload(ctx context.Context, userID uuid.UUID, in PresignUploadInput) (storage.PresignedPutResult, error) {
	if s.store == nil {
		return storage.PresignedPutResult{}, ErrStorageNotConfigured
	}

	contentType := strings.ToLower(strings.TrimSpace(in.ContentType))
	ext, ok := allowedContentTypes[contentType]
	if !ok {
		return storage.PresignedPutResult{}, ErrUnsupportedContentType
	}

	if in.ContentLength < 1 || in.ContentLength > MaxUploadBytes {
		return storage.PresignedPutResult{}, ErrInvalidContentLength
	}

	kind := strings.ToLower(strings.TrimSpace(in.Kind))
	if !allowedKinds[kind] {
		return storage.PresignedPutResult{}, ErrInvalidUploadKind
	}

	key := fmt.Sprintf("users/%s/%s/%s%s", userID.String(), kind, uuid.NewString(), ext)
	return s.store.PresignPut(ctx, key, contentType, in.ContentLength, s.ttl)
}
