package storage

import (
	"context"
	"fmt"
	"github.com/google/uuid"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// S3Config configures an S3-compatible object store (RustFS locally, Cloudflare R2 in production).
type S3Config struct {
	Endpoint     string
	PublicURL    string
	Region       string
	Bucket       string
	AccessKey    string
	SecretKey    string
	UsePathStyle bool
}

// S3Store implements ObjectStore using AWS SDK v2 S3 API.
type S3Store struct {
	client    *s3.Client
	presigner *s3.PresignClient
	bucket    string
	publicURL string
}

// NewS3Store constructs an S3-compatible ObjectStore.
func NewS3Store(cfg S3Config) (*S3Store, error) {
	if strings.TrimSpace(cfg.Bucket) == "" {
		return nil, fmt.Errorf("s3 bucket is required")
	}
	if strings.TrimSpace(cfg.Endpoint) == "" {
		return nil, fmt.Errorf("s3 endpoint is required")
	}

	region := strings.TrimSpace(cfg.Region)
	if region == "" {
		region = "auto"
	}

	awsCfg := aws.Config{
		Region: region,
		Credentials: credentials.NewStaticCredentialsProvider(
			cfg.AccessKey,
			cfg.SecretKey,
			"",
		),
	}

	client := s3.NewFromConfig(awsCfg, func(o *s3.Options) {
		o.BaseEndpoint = aws.String(strings.TrimRight(cfg.Endpoint, "/"))
		o.UsePathStyle = cfg.UsePathStyle
	})

	publicURL := strings.TrimRight(strings.TrimSpace(cfg.PublicURL), "/")
	if publicURL == "" {
		publicURL = fmt.Sprintf("%s/%s", strings.TrimRight(cfg.Endpoint, "/"), cfg.Bucket)
	}

	return &S3Store{
		client:    client,
		presigner: s3.NewPresignClient(client),
		bucket:    cfg.Bucket,
		publicURL: publicURL,
	}, nil
}

// PresignPut generates a time-limited presigned PUT URL bound to contentType and contentLength.
func (s *S3Store) PresignPut(ctx context.Context, key, contentType string, contentLength int64, ttl time.Duration) (PresignedPutResult, error) {
	cleanKey := strings.TrimLeft(strings.TrimSpace(key), "/")
	if cleanKey == "" {
		return PresignedPutResult{}, fmt.Errorf("object key is required")
	}
	if contentLength <= 0 {
		return PresignedPutResult{}, fmt.Errorf("content length must be positive")
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}

	req, err := s.presigner.PresignPutObject(ctx, &s3.PutObjectInput{
		Bucket:        aws.String(s.bucket),
		Key:           aws.String(cleanKey),
		ContentType:   aws.String(contentType),
		ContentLength: aws.Int64(contentLength),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return PresignedPutResult{}, fmt.Errorf("presign put object: %w", err)
	}

	headers := map[string]string{
		"Content-Type": contentType,
	}
	return PresignedPutResult{
		UploadURL: req.URL,
		ObjectKey: cleanKey,
		PublicURL: s.PublicURL(cleanKey),
		Headers:   headers,
		ExpiresAt: time.Now().UTC().Add(ttl),
	}, nil
}

// DeleteObject deletes an object by key from the configured bucket.
func (s *S3Store) DeleteObject(ctx context.Context, key string) error {
	cleanKey := strings.TrimLeft(strings.TrimSpace(key), "/")
	if cleanKey == "" {
		return nil
	}
	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(cleanKey),
	})
	if err != nil {
		return fmt.Errorf("delete s3 object %q: %w", cleanKey, err)
	}
	return nil
}

// PublicURL returns the public HTTPS/HTTP URL for an uploaded object key.
func (s *S3Store) PublicURL(key string) string {
	cleanKey := strings.TrimLeft(strings.TrimSpace(key), "/")
	return s.publicURL + "/" + cleanKey
}

// DeleteUserMedia also removes uploads that were never attached to a place.
func (s *S3Store) DeleteUserMedia(ctx context.Context, id uuid.UUID) error {
	prefix := "users/" + id.String() + "/"
	pages := s3.NewListObjectsV2Paginator(s.client, &s3.ListObjectsV2Input{Bucket: aws.String(s.bucket), Prefix: aws.String(prefix)})
	for pages.HasMorePages() {
		page, err := pages.NextPage(ctx)
		if err != nil {
			return fmt.Errorf("list user media: %w", err)
		}
		for _, item := range page.Contents {
			key := aws.ToString(item.Key)
			if !strings.HasPrefix(key, prefix) {
				return fmt.Errorf("unexpected object prefix")
			}
			if err := s.DeleteObject(ctx, key); err != nil {
				return fmt.Errorf("remove user media: %w", err)
			}
		}
	}
	return nil
}
