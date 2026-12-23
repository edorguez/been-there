package users

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// ProfileOutput wraps a user profile response for Huma v2.
type ProfileOutput struct {
	Body Profile
}

// UpdateMeRequest wraps the request body for PATCH /v1/me.
type UpdateMeRequest struct {
	Body UpdatePreferencesInput
}

// RegisterRoutes attaches /v1/me endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context))) {
	sec := []map[string][]string{{"BearerAuth": {}}}
	huma.Register(api, huma.Operation{
		OperationID: "delete-me", Method: http.MethodDelete, Path: "/v1/me", DefaultStatus: http.StatusAccepted,
		Summary: "Delete my data and queue permanent identity and media removal", Tags: []string{"Users"}, Security: sec, Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, _ *struct{}) (*struct{}, error) {
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if svc == nil || svc.deletions == nil {
			return nil, huma.Error503ServiceUnavailable("Account deletion unavailable")
		}
		if err := svc.deletions.request(ctx, u); err != nil {
			return nil, huma.Error500InternalServerError("Could not request deletion")
		}
		return nil, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "get-me",
		Method:      http.MethodGet,
		Path:        "/v1/me",
		Summary:     "Get current user profile and preferences",
		Description: "Returns the authenticated user's profile and preferences, lazily provisioning the account on first Clerk sign-in.",
		Tags:        []string{"Users"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, _ *struct{}) (*ProfileOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("User service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		profile, err := svc.GetMe(ctx, u.ID)
		if err != nil {
			if errors.Is(err, ErrUserNotFound) {
				return nil, huma.Error404NotFound("User profile not found")
			}
			return nil, huma.Error500InternalServerError("Failed to load user profile")
		}
		return &ProfileOutput{Body: profile}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "update-me",
		Method:      http.MethodPatch,
		Path:        "/v1/me",
		Summary:     "Update current user preferences",
		Description: "Updates preferred language (es-419 or en-US), default currency, default city, or display name.",
		Tags:        []string{"Users"},
		Security:    sec,
		Middlewares: huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *UpdateMeRequest) (*ProfileOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("User service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		profile, err := svc.UpdateMe(ctx, u.ID, input.Body)
		if err != nil {
			switch {
			case errors.Is(err, ErrInvalidLanguage),
				errors.Is(err, ErrInvalidCurrency),
				errors.Is(err, ErrInvalidCity):
				return nil, huma.Error422UnprocessableEntity(err.Error())
			case errors.Is(err, ErrUserNotFound):
				return nil, huma.Error404NotFound("User profile not found")
			default:
				return nil, huma.Error500InternalServerError("Failed to update user preferences")
			}
		}
		return &ProfileOutput{Body: profile}, nil
	})
}
