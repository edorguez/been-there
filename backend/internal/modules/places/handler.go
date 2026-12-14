package places

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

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
		errors.Is(err, ErrUnknownTag),
		errors.Is(err, ErrInvalidBoundingBox),
		errors.Is(err, ErrInvalidRadius):
		return huma.Error422UnprocessableEntity(err.Error())
	default:
		return huma.Error500InternalServerError("Place operation failed")
	}
}
