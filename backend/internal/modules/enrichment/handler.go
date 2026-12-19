package enrichment

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/danielgtaylor/huma/v2"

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
}
