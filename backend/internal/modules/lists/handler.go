package lists

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// ListListsOutput wraps GET /v1/lists.
type ListListsOutput struct {
	Body struct {
		Items []List `json:"items" doc:"Personal collections owned by the authenticated user"`
	}
}

// ListOutput wraps a single List response.
type ListOutput struct {
	Body List
}

// ListDetailOutput wraps GET /v1/lists/{id}.
type ListDetailOutput struct {
	Body ListDetail
}

// CreateListRequest wraps POST /v1/lists.
type CreateListRequest struct {
	Body CreateListInput
}

// ListIDRequest wraps path parameter {id}.
type ListIDRequest struct {
	ID uuid.UUID `path:"id" doc:"List UUID"`
}

// UpdateListRequest wraps PATCH /v1/lists/{id}.
type UpdateListRequest struct {
	ID   uuid.UUID `path:"id" doc:"List UUID"`
	Body UpdateListInput
}

// AddPlaceToListRequest wraps POST /v1/lists/{id}/places.
type AddPlaceToListRequest struct {
	ID   uuid.UUID `path:"id" doc:"List UUID"`
	Body struct {
		PlaceID uuid.UUID `json:"place_id" doc:"Place UUID to add to the collection"`
	}
}

// RemovePlaceFromListRequest wraps DELETE /v1/lists/{id}/places/{place_id}.
type RemovePlaceFromListRequest struct {
	ID      uuid.UUID `path:"id" doc:"List UUID"`
	PlaceID uuid.UUID `path:"place_id" doc:"Place UUID to remove"`
}

// RegisterRoutes attaches personal list endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}

	huma.Register(api, huma.Operation{
		OperationID: "list-lists",
		Method:      http.MethodGet,
		Path:        "/v1/lists",
		Summary:     "List personal collections",
		Description: "Returns all personal lists/collections owned by the authenticated user along with place counts.",
		Tags:        []string{"Lists"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, _ *struct{}) (*ListListsOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		items, err := svc.ListUserLists(ctx, u.ID)
		if err != nil {
			return nil, huma.Error500InternalServerError("Failed to list collections")
		}
		out := &ListListsOutput{}
		out.Body.Items = items
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "create-list",
		Method:        http.MethodPost,
		Path:          "/v1/lists",
		DefaultStatus: http.StatusCreated,
		Summary:       "Create a personal collection",
		Description:   "Creates a new personal collection (e.g. 'Friday Crew', 'Date Night').",
		Tags:          []string{"Lists"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *CreateListRequest) (*ListOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		list, err := svc.CreateList(ctx, u.ID, input.Body)
		if err != nil {
			return nil, mapListError(err)
		}
		return &ListOutput{Body: list}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "get-list",
		Method:      http.MethodGet,
		Path:        "/v1/lists/{id}",
		Summary:     "Get a personal collection with its places",
		Description: "Returns collection metadata and all user-owned places saved inside it.",
		Tags:        []string{"Lists"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *ListIDRequest) (*ListDetailOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		detail, err := svc.GetListDetail(ctx, u.ID, input.ID)
		if err != nil {
			return nil, mapListError(err)
		}
		return &ListDetailOutput{Body: detail}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "update-list",
		Method:      http.MethodPatch,
		Path:        "/v1/lists/{id}",
		Summary:     "Update a personal collection",
		Description: "Partially updates name, description, or emoji of a user-owned collection.",
		Tags:        []string{"Lists"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *UpdateListRequest) (*ListOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		list, err := svc.UpdateList(ctx, u.ID, input.ID, input.Body)
		if err != nil {
			return nil, mapListError(err)
		}
		return &ListOutput{Body: list}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "delete-list",
		Method:        http.MethodDelete,
		Path:          "/v1/lists/{id}",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Delete a personal collection",
		Description:   "Deletes a user-owned collection without deleting the places themselves.",
		Tags:          []string{"Lists"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *ListIDRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.DeleteList(ctx, u.ID, input.ID); err != nil {
			return nil, mapListError(err)
		}
		return &struct{}{}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "add-place-to-list",
		Method:        http.MethodPost,
		Path:          "/v1/lists/{id}/places",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Add a place to a collection",
		Description:   "Idempotently adds a user-owned place to a user-owned collection.",
		Tags:          []string{"Lists"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *AddPlaceToListRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.AddPlaceToList(ctx, u.ID, input.ID, input.Body.PlaceID); err != nil {
			return nil, mapListError(err)
		}
		return &struct{}{}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "remove-place-from-list",
		Method:        http.MethodDelete,
		Path:          "/v1/lists/{id}/places/{place_id}",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Remove a place from a collection",
		Description:   "Removes a place from a user-owned collection.",
		Tags:          []string{"Lists"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *RemovePlaceFromListRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Lists service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.RemovePlaceFromList(ctx, u.ID, input.ID, input.PlaceID); err != nil {
			return nil, mapListError(err)
		}
		return &struct{}{}, nil
	})
}

func mapListError(err error) error {
	switch {
	case errors.Is(err, ErrListNotFound), errors.Is(err, ErrPlaceNotFound):
		return huma.Error404NotFound(err.Error())
	case errors.Is(err, ErrInvalidListName), errors.Is(err, ErrInvalidListEmoji):
		return huma.Error422UnprocessableEntity(err.Error())
	default:
		return huma.Error500InternalServerError("List operation failed")
	}
}
