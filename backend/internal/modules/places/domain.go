package places

import (
	"errors"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Place status constants.
const (
	StatusBeenThere = "been_there"
	StatusWantToGo  = "want_to_go"
)

// Place verdict constants.
const (
	VerdictMustReturn = "must_return"
	VerdictSolid      = "solid"
	VerdictSkip       = "skip"
)

// Photo kind constants.
const (
	PhotoKindPlace = "place"
	PhotoKindMenu  = "menu"
)

// ValidPrimaryCategories enumerates Layer 1 of the 3-layer taxonomy.
var ValidPrimaryCategories = map[string]bool{
	"bar":           true,
	"nightclub":     true,
	"restaurant":    true,
	"fast_food":     true,
	"cafe":          true,
	"cinema":        true,
	"entertainment": true,
	"live_music":    true,
	"outdoors":      true,
	"other":         true,
}

// Domain errors for the places module.
var (
	ErrPlaceNotFound      = errors.New("place not found")
	ErrPhotoNotFound      = errors.New("place photo not found")
	ErrInvalidName        = errors.New("name is required and must be at most 140 characters")
	ErrInvalidStatus      = errors.New("status must be 'been_there' or 'want_to_go'")
	ErrInvalidCoordinates = errors.New("latitude must be in [-90, 90] and longitude in [-180, 180]")
	ErrInvalidCategory    = errors.New("primary_category must be one of the 10 supported taxonomy categories")
	ErrInvalidPriceTier   = errors.New("price_tier must be between 1 and 4")
	ErrInvalidAvgPrice    = errors.New("avg_price_per_person must be greater than or equal to 0")
	ErrInvalidCurrency    = errors.New("currency must be a 3-letter ISO currency code")
	ErrInvalidVerdict     = errors.New("verdict must be 'must_return', 'solid', or 'skip'")
	ErrInvalidVisitCount  = errors.New("visit_count must be greater than or equal to 0")
	ErrInvalidPhotoKind   = errors.New("photo kind must be 'place' or 'menu'")
	ErrInvalidPhotoURL    = errors.New("photo url is required")
	ErrInvalidObjectKey   = errors.New("object_key must be scoped to the authenticated user's media prefix")
	ErrUnknownTag         = errors.New("one or more specified tags do not exist or belong to another user")
	ErrInvalidBoundingBox = errors.New("viewport bounding box requires valid min_lat <= max_lat and min_lng <= max_lng")
	ErrInvalidRadius      = errors.New("radius query requires valid lat, lng, and radius_meters between 1 and 100000")
)

// PlaceTag represents a tag attached to a place (Layer 2 activity, Layer 3 attribute, or custom user tag).
type PlaceTag struct {
	ID        uuid.UUID `json:"id" doc:"Tag UUID"`
	Slug      string    `json:"slug" doc:"Normalized tag slug"`
	TagGroup  string    `json:"tag_group" enum:"activity,attribute,custom" doc:"Taxonomy group"`
	LabelEn   string    `json:"label_en" doc:"English label"`
	LabelEs   string    `json:"label_es" doc:"Spanish (LATAM) label"`
	Icon      string    `json:"icon" doc:"Emoji icon"`
	IsCurated bool      `json:"is_curated" doc:"Whether this tag is a built-in curated tag"`
}

// PlacePhoto represents a user-uploaded or imported photo for a place or its menu.
type PlacePhoto struct {
	ID        uuid.UUID `json:"id" doc:"Photo UUID"`
	PlaceID   uuid.UUID `json:"place_id" doc:"Parent place UUID"`
	ObjectKey string    `json:"object_key" doc:"S3 object key in RustFS/Cloudflare R2 (empty for external URLs)"`
	URL       string    `json:"url" doc:"Public photo URL"`
	Kind      string    `json:"kind" enum:"place,menu" doc:"Photo kind: place or menu"`
	Caption   string    `json:"caption" doc:"Optional photo caption"`
	SortOrder int32     `json:"sort_order" doc:"Display sort order"`
	CreatedAt time.Time `json:"created_at" doc:"Upload timestamp (UTC)"`
}

// ExternalLinks holds external references for a place.
type ExternalLinks struct {
	GoogleMapsURL   string `json:"google_maps_url,omitempty" doc:"Google Maps link"`
	InstagramHandle string `json:"instagram_handle,omitempty" doc:"Instagram handle (e.g. @venue)"`
	WhatsApp        string `json:"whatsapp,omitempty" doc:"WhatsApp contact number or link"`
	Phone           string `json:"phone,omitempty" doc:"Phone number"`
	Website         string `json:"website,omitempty" doc:"Official website URL"`
}

// OpeningHours maps day keys ("mon".."sun") to 24h time ranges (e.g. ["12:00-23:00", "18:00-03:00"]).
type OpeningHours map[string][]string

// Place represents a user's personal curated venue in been-there.
type Place struct {
	ID                uuid.UUID     `json:"id" doc:"Place UUID"`
	UserID            uuid.UUID     `json:"user_id" doc:"Owner user UUID"`
	Name              string        `json:"name" doc:"Venue name"`
	Status            string        `json:"status" enum:"been_there,want_to_go" doc:"Personal status: been_there or want_to_go"`
	IsFavorite        bool          `json:"is_favorite" doc:"Highlighted favorite flag"`
	Latitude          float64       `json:"latitude" doc:"WGS84 latitude (-90 to 90)"`
	Longitude         float64       `json:"longitude" doc:"WGS84 longitude (-180 to 180)"`
	City              string        `json:"city" doc:"City name (e.g. Caracas)"`
	Neighborhood      string        `json:"neighborhood" doc:"Neighborhood / zona (e.g. Las Mercedes, Chacao)"`
	Address           string        `json:"address" doc:"Street address"`
	PrimaryCategory   string        `json:"primary_category" enum:"bar,nightclub,restaurant,fast_food,cafe,cinema,entertainment,live_music,outdoors,other" doc:"Layer 1 primary category"`
	Tags              []PlaceTag    `json:"tags" doc:"Attached Layer 2 activities, Layer 3 attributes, and custom tags"`
	PriceTier         *int16        `json:"price_tier,omitempty" doc:"Price tier 1 ($) to 4 ($$$$)"`
	AvgPricePerPerson *float64      `json:"avg_price_per_person,omitempty" doc:"Estimated average spend per person"`
	Currency          string        `json:"currency" doc:"3-letter currency code (default USD)"`
	Verdict           *string       `json:"verdict,omitempty" doc:"Personal verdict: must_return, solid, or skip"`
	Notes             string        `json:"notes" doc:"Personal notes and recommendations"`
	VisitCount        int32         `json:"visit_count" doc:"Number of times visited"`
	LastVisitedAt     *time.Time    `json:"last_visited_at,omitempty" doc:"Timestamp of most recent visit"`
	OpeningHours      OpeningHours  `json:"opening_hours" doc:"Weekly opening hours by day (mon..sun)"`
	IsOpenNow         *bool         `json:"is_open_now,omitempty" doc:"Computed live open status when opening_hours are present"`
	MenuURL           string        `json:"menu_url" doc:"External digital menu URL"`
	ExternalLinks     ExternalLinks `json:"external_links" doc:"External links (Google Maps, Instagram, WhatsApp, phone, website)"`
	GooglePlaceID     string        `json:"google_place_id" doc:"Optional Google Places ID"`
	Photos            []PlacePhoto  `json:"photos" doc:"Venue photos"`
	MenuPhotos        []PlacePhoto  `json:"menu_photos" doc:"Menu photos"`
	DistanceMeters    *float64      `json:"distance_meters,omitempty" doc:"Distance in meters from query coordinates when near_lat/near_lng are provided"`
	CreatedAt         time.Time     `json:"created_at" doc:"Creation timestamp (UTC)"`
	UpdatedAt         time.Time     `json:"updated_at" doc:"Last update timestamp (UTC)"`
}

// CreatePlaceInput holds the payload for POST /v1/places.
type CreatePlaceInput struct {
	Name              string        `json:"name" minLength:"1" maxLength:"140" doc:"Venue name"`
	Status            string        `json:"status,omitempty" enum:"been_there,want_to_go" doc:"been_there or want_to_go (defaults to want_to_go)"`
	IsFavorite        bool          `json:"is_favorite,omitempty" doc:"Mark as favorite"`
	Latitude          float64       `json:"latitude" minimum:"-90" maximum:"90" doc:"WGS84 latitude"`
	Longitude         float64       `json:"longitude" minimum:"-180" maximum:"180" doc:"WGS84 longitude"`
	City              string        `json:"city,omitempty" maxLength:"100" doc:"City name (defaults to Caracas)"`
	Neighborhood      string        `json:"neighborhood,omitempty" maxLength:"100" doc:"Neighborhood / zona"`
	Address           string        `json:"address,omitempty" maxLength:"250" doc:"Street address"`
	PrimaryCategory   string        `json:"primary_category" enum:"bar,nightclub,restaurant,fast_food,cafe,cinema,entertainment,live_music,outdoors,other" doc:"Layer 1 primary category"`
	TagSlugs          []string      `json:"tag_slugs,omitempty" doc:"Slugs of curated or custom tags to attach"`
	PriceTier         *int16        `json:"price_tier,omitempty" minimum:"1" maximum:"4" doc:"Price tier 1..4"`
	AvgPricePerPerson *float64      `json:"avg_price_per_person,omitempty" minimum:"0" doc:"Average spend per person"`
	Currency          string        `json:"currency,omitempty" maxLength:"3" doc:"Currency code (defaults to USD)"`
	Verdict           *string       `json:"verdict,omitempty" doc:"Personal verdict: must_return, solid, or skip"`
	Notes             string        `json:"notes,omitempty" maxLength:"2000" doc:"Personal notes"`
	VisitCount        *int32        `json:"visit_count,omitempty" minimum:"0" doc:"Number of visits"`
	LastVisitedAt     *time.Time    `json:"last_visited_at,omitempty" doc:"Last visited timestamp"`
	OpeningHours      OpeningHours  `json:"opening_hours,omitempty" doc:"Weekly opening hours by day (mon..sun)"`
	MenuURL           string        `json:"menu_url,omitempty" maxLength:"500" doc:"Menu URL"`
	ExternalLinks     ExternalLinks `json:"external_links,omitempty" doc:"External links"`
	GooglePlaceID     string        `json:"google_place_id,omitempty" maxLength:"120" doc:"Google Place ID"`
}

// UpdatePlaceInput holds optional fields for PATCH /v1/places/{id}.
type UpdatePlaceInput struct {
	Name              *string        `json:"name,omitempty" maxLength:"140" doc:"Updated venue name"`
	Status            *string        `json:"status,omitempty" enum:"been_there,want_to_go" doc:"Updated status"`
	IsFavorite        *bool          `json:"is_favorite,omitempty" doc:"Updated favorite flag"`
	Latitude          *float64       `json:"latitude,omitempty" minimum:"-90" maximum:"90" doc:"Updated latitude"`
	Longitude         *float64       `json:"longitude,omitempty" minimum:"-180" maximum:"180" doc:"Updated longitude"`
	City              *string        `json:"city,omitempty" maxLength:"100" doc:"Updated city"`
	Neighborhood      *string        `json:"neighborhood,omitempty" maxLength:"100" doc:"Updated neighborhood / zona"`
	Address           *string        `json:"address,omitempty" maxLength:"250" doc:"Updated address"`
	PrimaryCategory   *string        `json:"primary_category,omitempty" enum:"bar,nightclub,restaurant,fast_food,cafe,cinema,entertainment,live_music,outdoors,other" doc:"Updated primary category"`
	TagSlugs          *[]string      `json:"tag_slugs,omitempty" doc:"Replacement list of tag slugs"`
	PriceTier         *int16         `json:"price_tier,omitempty" minimum:"1" maximum:"4" doc:"Updated price tier 1..4"`
	AvgPricePerPerson *float64       `json:"avg_price_per_person,omitempty" minimum:"0" doc:"Updated average price per person"`
	Currency          *string        `json:"currency,omitempty" maxLength:"3" doc:"Updated 3-letter currency"`
	Verdict           *string        `json:"verdict,omitempty" doc:"Updated verdict (must_return, solid, skip, or empty string to clear)"`
	Notes             *string        `json:"notes,omitempty" maxLength:"2000" doc:"Updated notes"`
	VisitCount        *int32         `json:"visit_count,omitempty" minimum:"0" doc:"Updated visit count"`
	LastVisitedAt     *time.Time     `json:"last_visited_at,omitempty" doc:"Updated last visited timestamp"`
	OpeningHours      *OpeningHours  `json:"opening_hours,omitempty" doc:"Updated opening hours"`
	MenuURL           *string        `json:"menu_url,omitempty" maxLength:"500" doc:"Updated menu URL"`
	ExternalLinks     *ExternalLinks `json:"external_links,omitempty" doc:"Updated external links"`
	GooglePlaceID     *string        `json:"google_place_id,omitempty" maxLength:"120" doc:"Updated Google Place ID"`
}

// SearchPlacesFilter holds spatial, taxonomy, budget, status, and fuzzy search filters for GET /v1/places.
type SearchPlacesFilter struct {
	Status            *string
	IsFavorite        *bool
	City              *string
	Neighborhood      *string
	PrimaryCategory   *string
	Verdict           *string
	MaxPriceTier      *int16
	MaxPricePerPerson *float64
	MinLat            *float64
	MaxLat            *float64
	MinLng            *float64
	MaxLng            *float64
	NearLat           *float64
	NearLng           *float64
	RadiusMeters      *float64
	SearchQuery       *string
	TagSlugs          []string
	TagMatchAll       bool
	OpenNow           *bool
	Limit             int32
	Offset            int32
}

var weekdayKeys = [7]string{"sun", "mon", "tue", "wed", "thu", "fri", "sat"}

// EvaluateIsOpenNow checks whether opening_hours indicates the venue is open at `now` (supports overnight ranges like "18:00-03:00").
// Returns nil if opening_hours has no day intervals configured.
func EvaluateIsOpenNow(hours OpeningHours, now time.Time) *bool {
	if len(hours) == 0 {
		return nil
	}

	// Default evaluation in America/Caracas (UTC-4) unless a specific timezone offset is used.
	caracasLoc := time.FixedZone("VET", -4*3600)
	localNow := now.In(caracasLoc)
	curMinutes := localNow.Hour()*60 + localNow.Minute()
	todayIdx := int(localNow.Weekday())
	yesterdayIdx := (todayIdx + 6) % 7

	hasIntervals := false
	for _, k := range weekdayKeys {
		if len(hours[k]) > 0 {
			hasIntervals = true
			break
		}
	}
	if !hasIntervals {
		return nil
	}

	// 1. Check today's intervals
	for _, span := range hours[weekdayKeys[todayIdx]] {
		startMin, endMin, ok := parseHourSpan(span)
		if !ok {
			continue
		}
		if endMin >= startMin {
			if curMinutes >= startMin && curMinutes <= endMin {
				open := true
				return &open
			}
		} else {
			// Overnight span starting today (e.g., 18:00-03:00)
			if curMinutes >= startMin {
				open := true
				return &open
			}
		}
	}

	// 2. Check yesterday's overnight intervals spilling into early morning today
	for _, span := range hours[weekdayKeys[yesterdayIdx]] {
		startMin, endMin, ok := parseHourSpan(span)
		if !ok {
			continue
		}
		if endMin < startMin && curMinutes <= endMin {
			open := true
			return &open
		}
	}

	closed := false
	return &closed
}

func parseHourSpan(span string) (int, int, bool) {
	parts := strings.Split(strings.TrimSpace(span), "-")
	if len(parts) != 2 {
		return 0, 0, false
	}
	start, ok1 := parseHHMM(parts[0])
	end, ok2 := parseHHMM(parts[1])
	if !ok1 || !ok2 {
		return 0, 0, false
	}
	return start, end, true
}

func parseHHMM(raw string) (int, bool) {
	hm := strings.Split(strings.TrimSpace(raw), ":")
	if len(hm) != 2 {
		return 0, false
	}
	h, err1 := strconv.Atoi(hm[0])
	m, err2 := strconv.Atoi(hm[1])
	if err1 != nil || err2 != nil || h < 0 || h > 24 || m < 0 || m > 59 {
		return 0, false
	}
	total := h*60 + m
	if total > 24*60 {
		return 0, false
	}
	return total, true
}
