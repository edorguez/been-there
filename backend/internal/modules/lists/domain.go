package lists

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// Domain errors for personal lists.
var (
	ErrListNotFound     = errors.New("list not found")
	ErrPlaceNotFound    = errors.New("place not found")
	ErrInvalidListName  = errors.New("list name must be between 1 and 100 characters")
	ErrInvalidListEmoji = errors.New("list emoji must be 16 characters or fewer")
)

// List represents a personal curated collection (e.g. "Friday Crew", "Date Night").
type List struct {
	ID          uuid.UUID `json:"id" doc:"List UUID"`
	UserID      uuid.UUID `json:"user_id" doc:"Owner user UUID"`
	Name        string    `json:"name" doc:"Collection name"`
	Description string    `json:"description" doc:"Optional collection description"`
	Emoji       string    `json:"emoji" doc:"Collection emoji icon"`
	PlaceCount  int32     `json:"place_count" doc:"Number of places in this list"`
	CreatedAt   time.Time `json:"created_at" doc:"Creation timestamp"`
	UpdatedAt   time.Time `json:"updated_at" doc:"Last update timestamp"`
}

// ListPlaceSummary is a compact venue item returned inside a list detail view.
type ListPlaceSummary struct {
	ID                uuid.UUID `json:"id" doc:"Place UUID"`
	Name              string    `json:"name" doc:"Venue name"`
	Status            string    `json:"status" doc:"been_there or want_to_go"`
	IsFavorite        bool      `json:"is_favorite" doc:"Favorite flag"`
	Latitude          float64   `json:"latitude" doc:"Latitude"`
	Longitude         float64   `json:"longitude" doc:"Longitude"`
	City              string    `json:"city" doc:"City"`
	Neighborhood      string    `json:"neighborhood" doc:"Neighborhood / zona"`
	PrimaryCategory   string    `json:"primary_category" doc:"Primary category"`
	PriceTier         *int16    `json:"price_tier,omitempty" doc:"Price tier 1..4"`
	AvgPricePerPerson *float64  `json:"avg_price_per_person,omitempty" doc:"Average spend per person"`
	Currency          string    `json:"currency" doc:"3-letter currency code"`
	Verdict           *string   `json:"verdict,omitempty" doc:"Personal verdict"`
	AddedAt           time.Time `json:"added_at" doc:"Timestamp when place was added to the list"`
}

// ListDetail extends List with its ordered places.
type ListDetail struct {
	List
	Places []ListPlaceSummary `json:"places" doc:"Places saved inside this collection"`
}

// CreateListInput defines the payload for POST /v1/lists.
type CreateListInput struct {
	Name        string `json:"name" minLength:"1" maxLength:"100" doc:"Collection name"`
	Description string `json:"description,omitempty" maxLength:"400" doc:"Optional description"`
	Emoji       string `json:"emoji,omitempty" maxLength:"16" doc:"Optional emoji icon (defaults to 📍)"`
}

// UpdateListInput defines optional fields for PATCH /v1/lists/{id}.
type UpdateListInput struct {
	Name        *string `json:"name,omitempty" minLength:"1" maxLength:"100" doc:"Updated collection name"`
	Description *string `json:"description,omitempty" maxLength:"400" doc:"Updated description"`
	Emoji       *string `json:"emoji,omitempty" maxLength:"16" doc:"Updated emoji icon"`
}
