package storage

import (
	"context"
	"time"
)

// PresignedPutResult holds the URL and metadata required for a direct client-to-S3 upload.
type PresignedPutResult struct {
	UploadURL string            `json:"upload_url"`
	ObjectKey string            `json:"object_key"`
	PublicURL string            `json:"public_url"`
	Headers   map[string]string `json:"headers,omitempty"`
	ExpiresAt time.Time         `json:"expires_at"`
}

// ObjectStore abstracts S3-compatible object storage (RustFS locally, Cloudflare R2 in production).
type ObjectStore interface {
	PresignPut(ctx context.Context, key, contentType string, contentLength int64, ttl time.Duration) (PresignedPutResult, error)
	DeleteObject(ctx context.Context, key string) error
	PublicURL(key string) string
}
