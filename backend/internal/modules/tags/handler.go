package tags

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// ListTagsOutput wraps the response for GET /v1/tags.
type ListTagsOutput struct {
	Body struct {
		Items []Tag `json:"items" doc:"Curated and personal custom tags available to the user"`
	}
}

// TagOutput wraps a single Tag response.
type TagOutput struct {
	Body Tag
}

// CreateTagRequest wraps the body for POST /v1/tags.
type CreateTagRequest struct {
	Body CreateCustomTagInput
}

// UpdateTagRequest wraps path and body for PATCH /v1/tags/{id}.
type UpdateTagRequest struct {
	ID   uuid.UUID `path:"id" doc:"Custom tag UUID"`
	Body UpdateCustomTagInput
}

// DeleteTagRequest wraps path parameter for DELETE /v1/tags/{id}.
type DeleteTagRequest struct {
	ID uuid.UUID `path:"id" doc:"Custom tag UUID"`
}

// RegisterRoutes attaches /v1/tags endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}

	huma.Register(api, huma.Operation{
		OperationID: "list-tags",
		Method:      http.MethodGet,
		Path:        "/v1/tags",
		Summary:     "List curated and custom user tags",
		Description: "Returns all seeded bilingual curated tags (activities and attributes) plus the authenticated user's custom tags.",
		Tags:        []string{"Tags"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, _ *struct{}) (*ListTagsOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Tags service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		items, err := svc.ListTags(ctx, u.ID)
		if err != nil {
			return nil, huma.Error500InternalServerError("Failed to list tags")
		}
		out := &ListTagsOutput{}
		out.Body.Items = items
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "create-custom-tag",
		Method:        http.MethodPost,
		Path:          "/v1/tags",
		DefaultStatus: http.StatusCreated,
		Summary:       "Create a personal custom tag",
		Description:   "Creates a user-scoped custom tag (e.g. 'Las Mercedes Crew', 'Cheap Beers') isolated to the authenticated user.",
		Tags:          []string{"Tags"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *CreateTagRequest) (*TagOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Tags service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		tag, err := svc.CreateCustomTag(ctx, u.ID, input.Body)
		if err != nil {
			return nil, mapTagError(err)
		}
		return &TagOutput{Body: tag}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "update-custom-tag",
		Method:      http.MethodPatch,
		Path:        "/v1/tags/{id}",
		Summary:     "Update a personal custom tag",
		Description: "Updates label, slug, or icon of a custom tag owned by the authenticated user.",
		Tags:        []string{"Tags"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *UpdateTagRequest) (*TagOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Tags service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		tag, err := svc.UpdateCustomTag(ctx, u.ID, input.ID, input.Body)
		if err != nil {
			return nil, mapTagError(err)
		}
		return &TagOutput{Body: tag}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "delete-custom-tag",
		Method:        http.MethodDelete,
		Path:          "/v1/tags/{id}",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Delete a personal custom tag",
		Description:   "Deletes a custom tag owned by the authenticated user.",
		Tags:          []string{"Tags"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *DeleteTagRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Tags service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.DeleteCustomTag(ctx, u.ID, input.ID); err != nil {
			return nil, mapTagError(err)
		}
		return &struct{}{}, nil
	})
}

func mapTagError(err error) error {
	switch {
	case errors.Is(err, ErrTagNotFound):
		return huma.Error404NotFound("Tag not found")
	case errors.Is(err, ErrDuplicateTagSlug):
		return huma.Error409Conflict(err.Error())
	case errors.Is(err, ErrCannotMutateCurated):
		return huma.Error403Forbidden(err.Error())
	case errors.Is(err, ErrInvalidTagLabel), errors.Is(err, ErrInvalidTagSlug):
		return huma.Error422UnprocessableEntity(err.Error())
	default:
		return huma.Error500InternalServerError("Tag operation failed")
	}
}
