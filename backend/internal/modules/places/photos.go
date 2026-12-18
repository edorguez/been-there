package places

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"path"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

// AddPhotoInput defines the request body for POST /v1/places/{id}/photos.
type AddPhotoInput struct {
	ObjectKey string `json:"object_key,omitempty" maxLength:"300" doc:"Optional S3 object key returned by POST /v1/media/presign"`
	URL       string `json:"url,omitempty" maxLength:"1000" doc:"Public photo URL (auto-resolved from object_key when omitted)"`
	Kind      string `json:"kind,omitempty" enum:",place,menu" doc:"Photo kind: place (default) or menu"`
	Caption   string `json:"caption,omitempty" maxLength:"200" doc:"Optional caption"`
	SortOrder int32  `json:"sort_order,omitempty" minimum:"0" doc:"Display order"`
}

// AddPhotoRequest wraps path and body for POST /v1/places/{id}/photos.
type AddPhotoRequest struct {
	ID   uuid.UUID `path:"id" doc:"Place UUID"`
	Body AddPhotoInput
}

// PlacePhotoOutput wraps a single PlacePhoto response.
type PlacePhotoOutput struct {
	Body PlacePhoto
}

// DeletePhotoRequest wraps path parameters for DELETE /v1/places/{id}/photos/{photo_id}.
type DeletePhotoRequest struct {
	ID      uuid.UUID `path:"id" doc:"Place UUID"`
	PhotoID uuid.UUID `path:"photo_id" doc:"Photo UUID"`
}

// AddPhoto validates and attaches a photo or menu image to a user-owned place.
func (s *Service) AddPhoto(ctx context.Context, userID, placeID uuid.UUID, in AddPhotoInput) (PlacePhoto, error) {
	kind := strings.ToLower(strings.TrimSpace(in.Kind))
	if kind == "" {
		kind = PhotoKindPlace
	}
	if kind != PhotoKindPlace && kind != PhotoKindMenu {
		return PlacePhoto{}, ErrInvalidPhotoKind
	}

	objectKey := strings.TrimSpace(in.ObjectKey)
	if objectKey != "" && !isUserScopedObjectKey(userID, objectKey) {
		return PlacePhoto{}, ErrInvalidObjectKey
	}

	photoURL := strings.TrimSpace(in.URL)
	if photoURL == "" && objectKey != "" && s.store != nil {
		photoURL = s.store.PublicURL(objectKey)
	}
	if !isValidHTTPURL(photoURL) {
		return PlacePhoto{}, ErrInvalidPhotoURL
	}

	photo, err := s.repo.AddPhoto(ctx, userID, placeID, objectKey, photoURL, kind, strings.TrimSpace(in.Caption), in.SortOrder)
	if err != nil {
		return PlacePhoto{}, err
	}
	s.invalidateCache(ctx, userID)
	return photo, nil
}

// DeletePhoto removes a photo from a user-owned place and cleans up its user-scoped S3 object.
func (s *Service) DeletePhoto(ctx context.Context, userID, placeID, photoID uuid.UUID) error {
	existing, err := s.repo.GetPhotoByID(ctx, userID, placeID, photoID)
	if err != nil {
		return err
	}
	if err := s.repo.DeletePhoto(ctx, userID, placeID, photoID); err != nil {
		return err
	}
	if existing.ObjectKey != "" && s.store != nil && isUserScopedObjectKey(userID, existing.ObjectKey) {
		_ = s.store.DeleteObject(ctx, existing.ObjectKey)
	}
	s.invalidateCache(ctx, userID)
	return nil
}

func registerPhotoRoutes(api huma.API, svc *Service, authMiddleware func(ctx huma.Context, next func(huma.Context)), sec []map[string][]string) {
	huma.Register(api, huma.Operation{
		OperationID:   "add-place-photo",
		Method:        http.MethodPost,
		Path:          "/v1/places/{id}/photos",
		DefaultStatus: http.StatusCreated,
		Summary:       "Attach a photo or menu image to a place",
		Description:   "Attaches an uploaded S3 photo (or external Google photo URL) to a user-owned place.",
		Tags:          []string{"Places"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *AddPhotoRequest) (*PlacePhotoOutput, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		photo, err := svc.AddPhoto(ctx, u.ID, input.ID, input.Body)
		if err != nil {
			return nil, mapPlaceError(err)
		}
		return &PlacePhotoOutput{Body: photo}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID:   "delete-place-photo",
		Method:        http.MethodDelete,
		Path:          "/v1/places/{id}/photos/{photo_id}",
		DefaultStatus: http.StatusNoContent,
		Summary:       "Delete a place photo",
		Description:   "Deletes a photo from a user-owned place and removes its underlying object from S3 storage if owned.",
		Tags:          []string{"Places"},
		Security:      sec,
		Middlewares:   huma.Middlewares{authMiddleware},
	}, func(ctx context.Context, input *DeletePhotoRequest) (*struct{}, error) {
		if svc == nil {
			return nil, huma.Error503ServiceUnavailable("Places service is not configured")
		}
		u, ok := auth.UserFromContext(ctx)
		if !ok {
			return nil, huma.Error401Unauthorized("Authentication required")
		}
		if err := svc.DeletePhoto(ctx, u.ID, input.ID, input.PhotoID); err != nil {
			return nil, mapPlaceError(err)
		}
		return &struct{}{}, nil
	})
}

func isUserScopedObjectKey(userID uuid.UUID, key string) bool {
	if strings.HasPrefix(key, "/") || strings.Contains(key, "..") || strings.Contains(key, "\\") {
		return false
	}
	cleaned := path.Clean(key)
	if cleaned != key {
		return false
	}
	prefix := fmt.Sprintf("users/%s/", userID.String())
	return strings.HasPrefix(cleaned, prefix) && len(cleaned) > len(prefix)
}

func isValidHTTPURL(raw string) bool {
	if raw == "" {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}
