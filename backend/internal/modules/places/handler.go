package places

import (
	"context"
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// ListPlacesOutput wraps the response for GET /v1/places.
type ListPlacesOutput struct {
	Body struct {
		Items  []Place `json:"items" doc:"Matching personal places"`
		Limit  int32   `json:"limit" doc:"Page size applied"`
		Offset int32   `json:"offset" doc:"Pagination offset applied"`
	}
}

// SearchPlacesRequest holds query parameters for GET /v1/places.
type SearchPlacesRequest struct {
	Status            string `query:"status" enum:",been_there,want_to_go" doc:"Filter by status (been_there or want_to_go)"`
	IsFavorite        string `query:"is_favorite" enum:",true,false" doc:"Filter by favorite flag"`
	City              string `query:"city" maxLength:"100" doc:"Filter by city (case-insensitive)"`
	Neighborhood      string `query:"neighborhood" maxLength:"100" doc:"Filter by neighborhood / zona (case-insensitive)"`
	PrimaryCategory   string `query:"primary_category" enum:",bar,nightclub,restaurant,fast_food,cafe,cinema,entertainment,live_music,outdoors,other" doc:"Filter by primary category"`
	Verdict           string `query:"verdict" enum:",must_return,solid,skip" doc:"Filter by personal verdict"`
	MaxPriceTier      string `query:"max_price_tier" doc:"Maximum price tier (1..4)"`
	MaxPricePerPerson string `query:"max_price_per_person" doc:"Maximum average spend per person"`
	MinLat            string `query:"min_lat" doc:"Viewport bounding-box south latitude"`
	MaxLat            string `query:"max_lat" doc:"Viewport bounding-box north latitude"`
	MinLng            string `query:"min_lng" doc:"Viewport bounding-box west longitude"`
	MaxLng            string `query:"max_lng" doc:"Viewport bounding-box east longitude"`
	NearLat           string `query:"near_lat" doc:"Reference latitude for distance sorting and radius filter"`
	NearLng           string `query:"near_lng" doc:"Reference longitude for distance sorting and radius filter"`
	RadiusMeters      string `query:"radius_meters" doc:"Search radius in meters around near_lat/near_lng (max 100000)"`
	Query             string `query:"q" maxLength:"100" doc:"Fuzzy search query matching venue name or neighborhood"`
	Tags              string `query:"tags" doc:"Comma-separated tag slugs (e.g. pool,burgers)"`
	TagMatch          string `query:"tag_match" enum:",any,all" doc:"Multi-tag matching mode: any (OR, default) or all (AND)"`
	OpenNow           string `query:"open_now" enum:",true,false" doc:"Filter by live open-now status"`
	Limit             int32  `query:"limit" default:"50" minimum:"1" maximum:"200" doc:"Maximum places to return"`
	Offset            int32  `query:"offset" default:"0" minimum:"0" doc:"Pagination offset"`
}

// PlaceOutput wraps a single Place response.
type PlaceOutput struct {
	Body Place
}

// CreatePlaceRequest wraps the body for POST /v1/places.
type CreatePlaceRequest struct {
	Body CreatePlaceInput
}

// GetPlaceRequest wraps the path parameter for GET /v1/places/{id}.
type GetPlaceRequest struct {
	ID uuid.UUID `path:"id" doc:"Place UUID"`
}

// UpdatePlaceRequest wraps path and body for PATCH /v1/places/{id}.
type UpdatePlaceRequest struct {
	ID   uuid.UUID `path:"id" doc:"Place UUID"`
	Body UpdatePlaceInput
}

// DeletePlaceRequest wraps the path parameter for DELETE /v1/places/{id}.
type DeletePlaceRequest struct {
	ID uuid.UUID `path:"id" doc:"Place UUID"`
}

// RegisterRoutes attaches personal places endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}

	huma.Register(api, huma.Operation{
		OperationID: "list-places",
		Method:      http.MethodGet,
		Path:        "/v1/places",
		Summary:     "Search and filter personal places",
		Description: "Supports PostGIS viewport bounding-box, GPS radius proximity, city/zona, category, multi-tag (AND/OR), budget, status, live open-now, and pg_trgm fuzzy text search.",
		Tags:        []string{"Places"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *SearchPlacesRequest) (*ListPlacesOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}

		filter, err := parseSearchRequest(input)
		if err != nil {
			return nil, huma.Error422UnprocessableEntity(err.Error())
		}

		items, err := svc.SearchPlaces(ctx, u.ID, filter)
		if err != nil {
			return nil, mapPlaceError(err)
		}

		out := &ListPlacesOutput{}
		out.Body.Items = items
		out.Body.Limit = filter.Limit
		out.Body.Offset = filter.Offset
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "create-place",
		Method:        http.MethodPost,
		Path:          "/v1/places",
		DefaultStatus: http.StatusCreated,
		Summary:       "Create a personal place",
		Description:   "Saves a personal venue (been_there or want_to_go) with coordinates, 3-layer taxonomy tags, price tier, verdict, notes, opening hours, and external links.",
		Tags:          []string{"Places"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *CreatePlaceRequest) (*PlaceOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		place, err := svc.CreatePlace(ctx, u.ID, input.Body)
		if err != nil {
			return nil, mapPlaceError(err)
		}
		return &PlaceOutput{Body: place}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "get-place",
		Method:      http.MethodGet,
		Path:        "/v1/places/{id}",
		Summary:     "Get a personal place by ID",
		Description: "Returns full details for a single venue owned by the authenticated user.",
		Tags:        []string{"Places"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *GetPlaceRequest) (*PlaceOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		place, err := svc.GetPlace(ctx, u.ID, input.ID)
		if err != nil {
			return nil, mapPlaceError(err)
		}
		return &PlaceOutput{Body: place}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "update-place",
		Method:      http.MethodPatch,
		Path:        "/v1/places/{id}",
		Summary:     "Update a personal place",
		Description: "Partially updates status, favorite flag, coordinates, taxonomy tags, price tier, verdict, notes, opening hours, or links for a user-owned place.",
		Tags:        []string{"Places"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *UpdatePlaceRequest) (*PlaceOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		place, err := svc.UpdatePlace(ctx, u.ID, input.ID, input.Body)
		if err != nil {
			return nil, mapPlaceError(err)
		}
		return &PlaceOutput{Body: place}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "delete-place",
		Method:        http.MethodDelete,
		Path:          "/v1/places/{id}",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Delete a personal place",
		Description:   "Deletes a personal place owned by the authenticated user.",
		Tags:          []string{"Places"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *DeletePlaceRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.DeletePlace(ctx, u.ID, input.ID); err != nil {
			return nil, mapPlaceError(err)
		}
		return &struct{}{}, nil
	})

	registerPhotoRoutes(api, svc, authMiddleware, sec)
}

func mapPlaceError(err error) error {
	switch {
	case errors.Is(err, ErrPlaceNotFound), errors.Is(err, ErrPhotoNotFound):
		return huma.Error404NotFound(err.Error())
	case errors.Is(err, ErrInvalidName),
		errors.Is(err, ErrInvalidStatus),
		errors.Is(err, ErrInvalidCoordinates),
		errors.Is(err, ErrInvalidCategory),
		errors.Is(err, ErrInvalidPriceTier),
		errors.Is(err, ErrInvalidAvgPrice),
		errors.Is(err, ErrInvalidCurrency),
		errors.Is(err, ErrInvalidVerdict),
		errors.Is(err, ErrInvalidVisitCount),
		errors.Is(err, ErrInvalidPhotoKind),
		errors.Is(err, ErrInvalidPhotoURL),
		errors.Is(err, ErrInvalidObjectKey),
		errors.Is(err, ErrUnknownTag),
		errors.Is(err, ErrInvalidBoundingBox),
		errors.Is(err, ErrInvalidRadius):
		return huma.Error422UnprocessableEntity(err.Error())
	default:
		return huma.Error500InternalServerError("Place operation failed")
	}
}

func parseSearchRequest(req *SearchPlacesRequest) (SearchPlacesFilter, error) {
	f := SearchPlacesFilter{
		Limit:       req.Limit,
		Offset:      req.Offset,
		TagMatchAll: strings.EqualFold(strings.TrimSpace(req.TagMatch), "all"),
	}
	if f.Limit <= 0 {
		f.Limit = 50
	}

	if v := strings.TrimSpace(req.Status); v != "" {
		f.Status = &v
	}
	if v := strings.TrimSpace(req.City); v != "" {
		f.City = &v
	}
	if v := strings.TrimSpace(req.Neighborhood); v != "" {
		f.Neighborhood = &v
	}
	if v := strings.TrimSpace(req.PrimaryCategory); v != "" {
		f.PrimaryCategory = &v
	}
	if v := strings.TrimSpace(req.Verdict); v != "" {
		f.Verdict = &v
	}
	if v := strings.TrimSpace(req.Query); v != "" {
		f.SearchQuery = &v
	}
	if v := strings.TrimSpace(req.Tags); v != "" {
		f.TagSlugs = strings.Split(v, ",")
	}

	var err error
	if f.IsFavorite, err = parseOptionalBool(req.IsFavorite, "is_favorite"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.OpenNow, err = parseOptionalBool(req.OpenNow, "open_now"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MaxPriceTier, err = parseOptionalInt16(req.MaxPriceTier, "max_price_tier"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MaxPricePerPerson, err = parseOptionalFloat(req.MaxPricePerPerson, "max_price_per_person"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MinLat, err = parseOptionalFloat(req.MinLat, "min_lat"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MaxLat, err = parseOptionalFloat(req.MaxLat, "max_lat"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MinLng, err = parseOptionalFloat(req.MinLng, "min_lng"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.MaxLng, err = parseOptionalFloat(req.MaxLng, "max_lng"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.NearLat, err = parseOptionalFloat(req.NearLat, "near_lat"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.NearLng, err = parseOptionalFloat(req.NearLng, "near_lng"); err != nil {
		return SearchPlacesFilter{}, err
	}
	if f.RadiusMeters, err = parseOptionalFloat(req.RadiusMeters, "radius_meters"); err != nil {
		return SearchPlacesFilter{}, err
	}

	return f, nil
}

func parseOptionalBool(raw, field string) (*bool, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, nil
	}
	val, err := strconv.ParseBool(trimmed)
	if err != nil {
		return nil, errors.New("invalid boolean for " + field)
	}
	return &val, nil
}

func parseOptionalInt16(raw, field string) (*int16, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, nil
	}
	n, err := strconv.ParseInt(trimmed, 10, 16)
	if err != nil {
		return nil, errors.New("invalid integer for " + field)
	}
	val := int16(n)
	return &val, nil
}

func parseOptionalFloat(raw, field string) (*float64, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, nil
	}
	val, err := strconv.ParseFloat(trimmed, 64)
	if err != nil || math.IsNaN(val) || math.IsInf(val, 0) {
		return nil, errors.New("invalid number for " + field)
	}
	return &val, nil
}
