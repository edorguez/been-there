package tags

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// Tag groups in the 3-layer taxonomy + custom tags.
const (
	GroupActivity  = "activity"
	GroupAttribute = "attribute"
	GroupCustom    = "custom"
)

// Domain errors for the tags module.
var (
	ErrTagNotFound           = errors.New("tag not found")
	ErrInvalidTagLabel       = errors.New("tag label must be between 1 and 60 characters")
	ErrInvalidTagSlug        = errors.New("tag slug must contain at least one alphanumeric character")
	ErrDuplicateTagSlug      = errors.New("a tag with this slug already exists")
	ErrCannotMutateCurated   = errors.New("curated global tags cannot be modified or deleted")
)

// Tag represents either a curated bilingual tag (Layer 2 activity / Layer 3 attribute) or a user's custom tag.
type Tag struct {
	ID        uuid.UUID `json:"id" doc:"Tag UUID"`
	Slug      string    `json:"slug" doc:"Normalized snake_case tag identifier (e.g. pool, las_mercedes_crew)"`
	TagGroup  string    `json:"tag_group" enum:"activity,attribute,custom" doc:"Taxonomy layer: activity, attribute, or custom"`
	LabelEn   string    `json:"label_en" doc:"English display label"`
	LabelEs   string    `json:"label_es" doc:"Spanish (LATAM) display label"`
	Icon      string    `json:"icon" doc:"Emoji or icon identifier"`
	IsCurated bool      `json:"is_curated" doc:"True for built-in curated tags, false for custom user tags"`
	CreatedAt time.Time `json:"created_at" doc:"Creation timestamp (UTC)"`
}

// CreateCustomTagInput holds payload fields for POST /v1/tags.
type CreateCustomTagInput struct {
	Slug    string `json:"slug,omitempty" maxLength:"60" doc:"Optional custom slug (auto-generated from label if omitted)"`
	LabelEn string `json:"label_en" minLength:"1" maxLength:"60" doc:"English label (or single label copied to both locales)"`
	LabelEs string `json:"label_es,omitempty" maxLength:"60" doc:"Optional Spanish label (defaults to label_en if omitted)"`
	Icon    string `json:"icon,omitempty" maxLength:"16" doc:"Optional emoji icon (defaults to 🏷️)"`
}

// UpdateCustomTagInput holds optional fields for PATCH /v1/tags/{id}.
type UpdateCustomTagInput struct {
	Slug    *string `json:"slug,omitempty" maxLength:"60" doc:"Optional updated slug"`
	LabelEn *string `json:"label_en,omitempty" maxLength:"60" doc:"Optional updated English label"`
	LabelEs *string `json:"label_es,omitempty" maxLength:"60" doc:"Optional updated Spanish label"`
	Icon    *string `json:"icon,omitempty" maxLength:"16" doc:"Optional updated emoji icon"`
}
