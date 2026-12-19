package enrichment

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
)

var (
	ErrJobNotFound        = errors.New("enrichment job not found")
	ErrInvalidSourceType  = errors.New("source_type must be instagram_screenshot or menu_screenshot")
	ErrMissingImageSource = errors.New("source_url is required")
	ErrDisallowedImageURL = errors.New("source_url must be a public https URL or configured media URL")
	ErrJobsNotConfigured  = errors.New("enrichment job repository is not configured")
)

// validateScreenshotURL prevents SSRF by rejecting non-HTTP(S) schemes and
// loopback/private/link-local hosts unless the URL matches the configured S3 public prefix.
func validateScreenshotURL(rawURL, allowedPrefix string) error {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" {
		return ErrMissingImageSource
	}
	if allowedPrefix != "" && strings.HasPrefix(trimmed, strings.TrimRight(allowedPrefix, "/")+"/") {
		return nil
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || parsed.Scheme != "https" || parsed.Hostname() == "" {
		return ErrDisallowedImageURL
	}
	host := strings.ToLower(parsed.Hostname())
	if host == "localhost" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") {
		return ErrDisallowedImageURL
	}
	if ip := net.ParseIP(host); ip != nil {
		if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified() {
			return ErrDisallowedImageURL
		}
	}
	return nil
}

// EnrichmentJob represents an async screenshot/menu extraction task owned by a user.
type EnrichmentJob struct {
	ID              uuid.UUID            `json:"id" doc:"Job UUID"`
	UserID          uuid.UUID            `json:"user_id" doc:"Owner user UUID"`
	SourceType      string               `json:"source_type" doc:"instagram_screenshot or menu_screenshot"`
	SourceObjectKey string               `json:"source_object_key" doc:"S3 object key for uploaded screenshot"`
	SourceURL       string               `json:"source_url" doc:"Public or presigned GET URL for screenshot"`
	Status          string               `json:"status" doc:"pending, processing, completed, or failed"`
	ExtractedDraft  *ExtractedPlaceDraft `json:"extracted_draft,omitempty" doc:"Structured place draft when completed"`
	ErrorMessage    string               `json:"error_message,omitempty" doc:"Failure detail when status is failed"`
	CreatedAt       time.Time            `json:"created_at" doc:"Creation timestamp"`
	UpdatedAt       time.Time            `json:"updated_at" doc:"Last update timestamp"`
}

// JobRepository persists enrichment jobs with strict per-user ownership checks.
type JobRepository interface {
	Create(ctx context.Context, userID uuid.UUID, sourceType, objectKey, sourceURL string) (EnrichmentJob, error)
	GetByID(ctx context.Context, id, userID uuid.UUID) (EnrichmentJob, error)
	UpdateStatus(ctx context.Context, id, userID uuid.UUID, status string, draft *ExtractedPlaceDraft, errMsg string) (EnrichmentJob, error)
}

// PostgresJobRepository implements JobRepository using SQLC queries.
type PostgresJobRepository struct {
	queries *sqlcdb.Queries
}

// NewPostgresJobRepository returns a SQLC-backed JobRepository.
func NewPostgresJobRepository(queries *sqlcdb.Queries) *PostgresJobRepository {
	if queries == nil {
		return nil
	}
	return &PostgresJobRepository{queries: queries}
}

func (r *PostgresJobRepository) Create(ctx context.Context, userID uuid.UUID, sourceType, objectKey, sourceURL string) (EnrichmentJob, error) {
	row, err := r.queries.CreateEnrichmentJob(ctx, sqlcdb.CreateEnrichmentJobParams{
		UserID:          userID,
		SourceType:      sourceType,
		SourceObjectKey: objectKey,
		SourceUrl:       sourceURL,
	})
	if err != nil {
		return EnrichmentJob{}, fmt.Errorf("create enrichment job: %w", err)
	}
	return mapSQLCJob(row), nil
}

func (r *PostgresJobRepository) GetByID(ctx context.Context, id, userID uuid.UUID) (EnrichmentJob, error) {
	row, err := r.queries.GetEnrichmentJobByID(ctx, sqlcdb.GetEnrichmentJobByIDParams{
		ID:     id,
		UserID: userID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return EnrichmentJob{}, ErrJobNotFound
		}
		return EnrichmentJob{}, fmt.Errorf("get enrichment job: %w", err)
	}
	return mapSQLCJob(row), nil
}

func (r *PostgresJobRepository) UpdateStatus(ctx context.Context, id, userID uuid.UUID, status string, draft *ExtractedPlaceDraft, errMsg string) (EnrichmentJob, error) {
	draftBytes := []byte("{}")
	if draft != nil {
		if encoded, err := json.Marshal(draft); err == nil {
			draftBytes = encoded
		}
	}
	row, err := r.queries.UpdateEnrichmentJobStatus(ctx, sqlcdb.UpdateEnrichmentJobStatusParams{
		ID:             id,
		UserID:         userID,
		Status:         status,
		ExtractedDraft: draftBytes,
		ErrorMessage:   errMsg,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return EnrichmentJob{}, ErrJobNotFound
		}
		return EnrichmentJob{}, fmt.Errorf("update enrichment job status: %w", err)
	}
	return mapSQLCJob(row), nil
}

func mapSQLCJob(row sqlcdb.EnrichmentJob) EnrichmentJob {
	job := EnrichmentJob{
		ID:              row.ID,
		UserID:          row.UserID,
		SourceType:      row.SourceType,
		SourceObjectKey: row.SourceObjectKey,
		SourceURL:       row.SourceUrl,
		Status:          row.Status,
		ErrorMessage:    row.ErrorMessage,
		CreatedAt:       row.CreatedAt,
		UpdatedAt:       row.UpdatedAt,
	}
	if len(row.ExtractedDraft) > 2 {
		var draft ExtractedPlaceDraft
		if err := json.Unmarshal(row.ExtractedDraft, &draft); err == nil && draft.Name != "" {
			job.ExtractedDraft = &draft
		}
	}
	return job
}

// RunScreenshotExtraction processes a job synchronously (invoked asynchronously by the service).
func RunScreenshotExtraction(ctx context.Context, repo JobRepository, parser VisionParser, job EnrichmentJob) {
	if repo == nil {
		return
	}
	_, _ = repo.UpdateStatus(ctx, job.ID, job.UserID, "processing", nil, "")

	if parser == nil {
		_, _ = repo.UpdateStatus(ctx, job.ID, job.UserID, "failed", nil, ErrProviderNotConfigured.Error())
		return
	}

	draft, err := parser.ParseScreenshot(ctx, job.SourceType, job.SourceURL)
	if err != nil {
		_, _ = repo.UpdateStatus(ctx, job.ID, job.UserID, "failed", nil, err.Error())
		return
	}
	_, _ = repo.UpdateStatus(ctx, job.ID, job.UserID, "completed", &draft, "")
}
