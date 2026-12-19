package enrichment

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// SearchPlacesInput defines query parameters for GET /v1/enrichment/places/search.
type SearchPlacesInput struct {
	Query string `query:"q" doc:"Text query to search Google Places"`
	Lat   string `query:"lat" doc:"Optional bias latitude"`
	Lng   string `query:"lng" doc:"Optional bias longitude"`
}

// SearchPlacesOutput wraps SearchPlacesResult for Huma v2.
type SearchPlacesOutput struct {
	Body SearchPlacesResult
}

// ResolveShareLinkInput defines the body for POST /v1/enrichment/share-link.
type ResolveShareLinkInput struct {
	Body struct {
		URL string `json:"url" doc:"Shared Google Maps URL"`
	}
}

// ResolveShareLinkOutput wraps a resolved PlaceCandidate.
type ResolveShareLinkOutput struct {
	Body PlaceCandidate
}

// CreateScreenshotJobInput defines the body for POST /v1/enrichment/screenshot.
type CreateScreenshotJobInput struct {
	Body struct {
		SourceType      string `json:"source_type" enum:"instagram_screenshot,menu_screenshot" doc:"Screenshot type"`
		SourceObjectKey string `json:"source_object_key,omitempty" doc:"S3 object key returned by POST /v1/media/presign"`
		SourceURL       string `json:"source_url" doc:"Accessible image URL to parse with Gemini Vision"`
	}
}

// JobOutput wraps an EnrichmentJob for Huma v2.
type JobOutput struct {
	Body EnrichmentJob
}

// GetJobInput defines path params for GET /v1/enrichment/jobs/{id}.
type GetJobInput struct {
	ID string `path:"id" doc:"Enrichment job UUID"`
}

// RegisterRoutes attaches enrichment endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}

	huma.Register(api, huma.Operation{
		OperationID: "search-google-places",
		Method:      http.MethodGet,
		Path:        "/v1/enrichment/places/search",
		Summary:     "Search Google Places (New) with Redis caching",
		Description: "Proxies Google Places API (New) text search with a minimal field mask and 24-hour Redis caching to minimize API billing.",
		Tags:        []string{"Enrichment"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *SearchPlacesInput) (*SearchPlacesOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Enrichment service is not configured")
		}
		if _, ok := auth.UserFromContext(ctx); !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}

		q := SearchPlacesQuery{Query: input.Query}
		if latStr := strings.TrimSpace(input.Lat); latStr != "" {
			lat, err := strconv.ParseFloat(latStr, 64)
			if err != nil {
				return nil, huma.Error422UnprocessableEntity("Invalid lat query parameter")
			}
			q.Lat = &lat
		}
		if lngStr := strings.TrimSpace(input.Lng); lngStr != "" {
			lng, err := strconv.ParseFloat(lngStr, 64)
			if err != nil {
				return nil, huma.Error422UnprocessableEntity("Invalid lng query parameter")
			}
			q.Lng = &lng
		}

		res, err := svc.SearchPlaces(ctx, q)
		if err != nil {
			switch {
			case errors.Is(err, ErrInvalidSearchQuery):
				return nil, huma.Error422UnprocessableEntity(err.Error())
			case errors.Is(err, ErrProviderNotConfigured):
				return nil, huma.Error503ServiceUnavailable(err.Error())
			default:
				return nil, huma.Error502BadGateway("Failed to query Google Places")
			}
		}
		return &SearchPlacesOutput{Body: res}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "resolve-google-maps-share-link",
		Method:      http.MethodPost,
		Path:        "/v1/enrichment/share-link",
		Summary:     "Resolve a shared Google Maps URL into place fields",
		Description: "Safely follows allowed Google Maps redirects (SSRF-protected) and extracts name and coordinates with 7-day Redis caching.",
		Tags:        []string{"Enrichment"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *ResolveShareLinkInput) (*ResolveShareLinkOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Enrichment service is not configured")
		}
		if _, ok := auth.UserFromContext(ctx); !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}

		candidate, err := svc.ResolveShareLink(ctx, input.Body.URL)
		if err != nil {
			switch {
			case errors.Is(err, ErrInvalidShareURL), errors.Is(err, ErrDisallowedHost):
				return nil, huma.Error422UnprocessableEntity(err.Error())
			default:
				return nil, huma.Error502BadGateway("Failed to resolve Google Maps link")
			}
		}
		return &ResolveShareLinkOutput{Body: candidate}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "create-screenshot-enrichment-job",
		Method:      http.MethodPost,
		Path:        "/v1/enrichment/screenshot",
		Summary:     "Queue async Instagram/menu screenshot extraction via Gemini Vision",
		Description: "Creates an enrichment job and extracts a structured place draft asynchronously.",
		Tags:        []string{"Enrichment"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *CreateScreenshotJobInput) (*JobOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Enrichment service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}

		job, err := svc.CreateScreenshotJob(ctx, u.ID, input.Body.SourceType, input.Body.SourceObjectKey, input.Body.SourceURL)
		if err != nil {
			switch {
			case errors.Is(err, ErrJobsNotConfigured):
				return nil, huma.Error503ServiceUnavailable(err.Error())
			case errors.Is(err, ErrInvalidSourceType), errors.Is(err, ErrMissingImageSource), errors.Is(err, ErrDisallowedImageURL):
				return nil, huma.Error422UnprocessableEntity(err.Error())
			default:
				return nil, huma.Error500InternalServerError("Failed to create enrichment job")
			}
		}
		return &JobOutput{Body: job}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "get-enrichment-job",
		Method:      http.MethodGet,
		Path:        "/v1/enrichment/jobs/{id}",
		Summary:     "Get screenshot enrichment job status and draft",
		Description: "Returns status and extracted place draft strictly for the owning user.",
		Tags:        []string{"Enrichment"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *GetJobInput) (*JobOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Enrichment service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		jobID, err := uuid.Parse(input.ID)
		if err != nil {
			return nil, huma.Error422UnprocessableEntity("Invalid job UUID")
		}

		job, err := svc.GetJob(ctx, jobID, u.ID)
		if err != nil {
			switch {
			case errors.Is(err, ErrJobsNotConfigured):
				return nil, huma.Error503ServiceUnavailable(err.Error())
			case errors.Is(err, ErrJobNotFound):
				return nil, huma.Error404NotFound(err.Error())
			default:
				return nil, huma.Error500InternalServerError("Failed to fetch enrichment job")
			}
		}
		return &JobOutput{Body: job}, nil
	})
}
