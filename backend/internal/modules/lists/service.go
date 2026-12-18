package lists

import (
	"context"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
)

// Service orchestrates personal curated lists and membership operations.
type Service struct {
	repo Repository
}

// NewService constructs a lists Service.
func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

// ListUserLists returns all collections owned by userID.
func (s *Service) ListUserLists(ctx context.Context, userID uuid.UUID) ([]List, error) {
	return s.repo.ListByUser(ctx, userID)
}

// CreateList validates and creates a new collection owned by userID.
func (s *Service) CreateList(ctx context.Context, userID uuid.UUID, in CreateListInput) (List, error) {
	name := strings.TrimSpace(in.Name)
	nameLen := utf8.RuneCountInString(name)
	if nameLen == 0 || nameLen > 100 {
		return List{}, ErrInvalidListName
	}
	emoji := strings.TrimSpace(in.Emoji)
	if emoji == "" {
		emoji = "📍"
	}
	if utf8.RuneCountInString(emoji) > 16 {
		return List{}, ErrInvalidListEmoji
	}
	return s.repo.Create(ctx, userID, name, strings.TrimSpace(in.Description), emoji)
}

// GetListDetail returns a user-owned collection and its places.
func (s *Service) GetListDetail(ctx context.Context, userID, listID uuid.UUID) (ListDetail, error) {
	return s.repo.GetDetail(ctx, userID, listID)
}

// UpdateList partially updates a collection owned by userID.
func (s *Service) UpdateList(ctx context.Context, userID, listID uuid.UUID, in UpdateListInput) (List, error) {
	existing, err := s.repo.GetByID(ctx, userID, listID)
	if err != nil {
		return List{}, err
	}

	name := existing.Name
	if in.Name != nil {
		name = strings.TrimSpace(*in.Name)
		nameLen := utf8.RuneCountInString(name)
		if nameLen == 0 || nameLen > 100 {
			return List{}, ErrInvalidListName
		}
	}

	desc := existing.Description
	if in.Description != nil {
		desc = strings.TrimSpace(*in.Description)
	}

	emoji := existing.Emoji
	if in.Emoji != nil {
		trimmed := strings.TrimSpace(*in.Emoji)
		if utf8.RuneCountInString(trimmed) > 16 {
			return List{}, ErrInvalidListEmoji
		}
		if trimmed != "" {
			emoji = trimmed
		}
	}

	return s.repo.Update(ctx, userID, listID, name, desc, emoji)
}

// DeleteList deletes a collection owned by userID.
func (s *Service) DeleteList(ctx context.Context, userID, listID uuid.UUID) error {
	return s.repo.Delete(ctx, userID, listID)
}

// AddPlaceToList adds a user-owned place to a user-owned list.
func (s *Service) AddPlaceToList(ctx context.Context, userID, listID, placeID uuid.UUID) error {
	return s.repo.AddPlace(ctx, userID, listID, placeID)
}

// RemovePlaceFromList removes a place from a user-owned list.
func (s *Service) RemovePlaceFromList(ctx context.Context, userID, listID, placeID uuid.UUID) error {
	return s.repo.RemovePlace(ctx, userID, listID, placeID)
}
