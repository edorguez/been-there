package tags

import (
	"context"
	"errors"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
)

// CacheInvalidator invalidates cached user query results when custom tags change.
type CacheInvalidator interface {
	InvalidateUser(ctx context.Context, userID uuid.UUID)
}

// Service manages curated and custom user tags.
type Service struct {
	repo  Repository
	cache CacheInvalidator
}

// NewService creates a tags Service with an optional cache invalidator.
func NewService(repo Repository, cache ...CacheInvalidator) *Service {
	var inv CacheInvalidator
	if len(cache) > 0 {
		inv = cache[0]
	}
	return &Service{repo: repo, cache: inv}
}

// ListTags returns all curated and personal custom tags available to userID.
func (s *Service) ListTags(ctx context.Context, userID uuid.UUID) ([]Tag, error) {
	return s.repo.ListForUser(ctx, userID)
}

// CreateCustomTag validates and creates a new custom user tag.
func (s *Service) CreateCustomTag(ctx context.Context, userID uuid.UUID, in CreateCustomTagInput) (Tag, error) {
	labelEn := strings.TrimSpace(in.LabelEn)
	labelEs := strings.TrimSpace(in.LabelEs)
	if labelEn == "" && labelEs != "" {
		labelEn = labelEs
	}
	if labelEs == "" {
		labelEs = labelEn
	}
	if utf8.RuneCountInString(labelEn) == 0 || utf8.RuneCountInString(labelEn) > 60 || utf8.RuneCountInString(labelEs) > 60 {
		return Tag{}, ErrInvalidTagLabel
	}

	rawSlug := strings.TrimSpace(in.Slug)
	if rawSlug == "" {
		rawSlug = labelEn
	}
	slug := NormalizeSlug(rawSlug)
	if slug == "" {
		return Tag{}, ErrInvalidTagSlug
	}

	// Prevent duplicate slug against existing curated or user custom tags.
	if _, err := s.repo.GetBySlugForUser(ctx, userID, slug); err == nil {
		return Tag{}, ErrDuplicateTagSlug
	} else if !errors.Is(err, ErrTagNotFound) {
		return Tag{}, err
	}

	icon := strings.TrimSpace(in.Icon)
	if icon == "" {
		icon = "🏷️"
	}

	return s.repo.CreateCustom(ctx, userID, slug, labelEn, labelEs, icon)
}

// UpdateCustomTag validates and updates an existing personal custom tag owned by userID.
func (s *Service) UpdateCustomTag(ctx context.Context, userID, tagID uuid.UUID, in UpdateCustomTagInput) (Tag, error) {
	existing, err := s.repo.GetByIDForUser(ctx, userID, tagID)
	if err != nil {
		return Tag{}, err
	}
	if existing.IsCurated {
		return Tag{}, ErrCannotMutateCurated
	}

	labelEn := existing.LabelEn
	if in.LabelEn != nil {
		labelEn = strings.TrimSpace(*in.LabelEn)
		if utf8.RuneCountInString(labelEn) == 0 || utf8.RuneCountInString(labelEn) > 60 {
			return Tag{}, ErrInvalidTagLabel
		}
	}

	labelEs := existing.LabelEs
	if in.LabelEs != nil {
		labelEs = strings.TrimSpace(*in.LabelEs)
		if utf8.RuneCountInString(labelEs) == 0 || utf8.RuneCountInString(labelEs) > 60 {
			return Tag{}, ErrInvalidTagLabel
		}
	}

	slug := existing.Slug
	if in.Slug != nil {
		slug = NormalizeSlug(*in.Slug)
		if slug == "" {
			return Tag{}, ErrInvalidTagSlug
		}
		if slug != existing.Slug {
			if other, err := s.repo.GetBySlugForUser(ctx, userID, slug); err == nil && other.ID != existing.ID {
				return Tag{}, ErrDuplicateTagSlug
			} else if err != nil && !errors.Is(err, ErrTagNotFound) {
				return Tag{}, err
			}
		}
	}

	icon := existing.Icon
	if in.Icon != nil {
		trimmed := strings.TrimSpace(*in.Icon)
		if trimmed != "" {
			icon = trimmed
		}
	}

	updated, err := s.repo.UpdateCustom(ctx, userID, tagID, slug, labelEn, labelEs, icon)
	if err != nil {
		return Tag{}, err
	}
	if s.cache != nil {
		s.cache.InvalidateUser(ctx, userID)
	}
	return updated, nil
}

// DeleteCustomTag removes a personal custom tag owned by userID.
func (s *Service) DeleteCustomTag(ctx context.Context, userID, tagID uuid.UUID) error {
	existing, err := s.repo.GetByIDForUser(ctx, userID, tagID)
	if err != nil {
		return err
	}
	if existing.IsCurated {
		return ErrCannotMutateCurated
	}
	if err := s.repo.DeleteCustom(ctx, userID, tagID); err != nil {
		return err
	}
	if s.cache != nil {
		s.cache.InvalidateUser(ctx, userID)
	}
	return nil
}

// NormalizeSlug converts an arbitrary label into a lowercase snake_case slug.
func NormalizeSlug(raw string) string {
	var b strings.Builder
	prevUnderscore := false
	for _, r := range strings.ToLower(strings.TrimSpace(raw)) {
		switch {
		case (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'):
			b.WriteRune(r)
			prevUnderscore = false
		case r == 'á' || r == 'à' || r == 'ä' || r == 'â':
			b.WriteRune('a')
			prevUnderscore = false
		case r == 'é' || r == 'è' || r == 'ë' || r == 'ê':
			b.WriteRune('e')
			prevUnderscore = false
		case r == 'í' || r == 'ì' || r == 'ï' || r == 'î':
			b.WriteRune('i')
			prevUnderscore = false
		case r == 'ó' || r == 'ò' || r == 'ö' || r == 'ô':
			b.WriteRune('o')
			prevUnderscore = false
		case r == 'ú' || r == 'ù' || r == 'ü' || r == 'û':
			b.WriteRune('u')
			prevUnderscore = false
		case r == 'ñ':
			b.WriteRune('n')
			prevUnderscore = false
		case unicode.IsSpace(r) || r == '-' || r == '_' || r == '/':
			if b.Len() > 0 && !prevUnderscore {
				b.WriteRune('_')
				prevUnderscore = true
			}
		}
	}
	out := strings.Trim(b.String(), "_")
	if len(out) > 60 {
		out = strings.Trim(out[:60], "_")
	}
	return out
}
