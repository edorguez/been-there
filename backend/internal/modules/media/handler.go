package media

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

// PresignUploadRequest wraps the JSON body for POST /v1/media/presign.
type PresignUploadRequest struct {
	Body PresignUploadInput
}

// PresignUploadOutput wraps the presigned upload payload.
type PresignUploadOutput struct {
	Body storage.PresignedPutResult
}

// RegisterRoutes attaches media upload endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}

	huma.Register(api, huma.Operation{
		OperationID: "presign-media-upload",
		Method:      http.MethodPost,
		Path:        "/v1/media/presign",
		Summary:     "Generate a direct S3 presigned upload URL",
		Description: "Issues a short-lived presigned PUT URL (RustFS locally, Cloudflare R2 in production) so mobile/web clients upload photos directly without routing bytes through the API.",
		Tags:        []string{"Media"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *PresignUploadRequest) (*PresignUploadOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Media service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		res, err := svc.PresignUpload(ctx, u.ID, input.Body)
		if err != nil {
			switch {
			case errors.Is(err, ErrStorageNotConfigured):
				return nil, huma.Error503ServiceUnavailable(err.Error())
			case errors.Is(err, ErrUnsupportedContentType), errors.Is(err, ErrInvalidUploadKind), errors.Is(err, ErrInvalidContentLength):
				return nil, huma.Error422UnprocessableEntity(err.Error())
			default:
				return nil, huma.Error500InternalServerError("Failed to generate presigned upload URL")
			}
		}
		return &PresignUploadOutput{Body: res}, nil
	})
}
