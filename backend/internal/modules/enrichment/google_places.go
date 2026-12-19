package enrichment

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	googlePlacesSearchURL = "https://places.googleapis.com/v1/places:searchText"
	googlePlacesFieldMask = "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.priceLevel,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri"
	maxRedirects          = 5
)

var allowedGoogleMapsHosts = map[string]bool{
	"maps.app.goo.gl": true,
	"goo.gl":          true,
	"maps.google.com": true,
	"www.google.com":  true,
	"google.com":      true,
}

var (
	reAtCoords    = regexp.MustCompile(`@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)`)
	reDataCoords  = regexp.MustCompile(`!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)`)
	rePlaceSegment = regexp.MustCompile(`/maps/place/([^/]+)`)
)

// GooglePlacesClient calls Google Places API (New) with a minimal field mask.
type GooglePlacesClient struct {
	apiKey     string
	endpoint   string
	httpClient *http.Client
}

// NewGooglePlacesClient returns a configured client, or nil if apiKey is empty/placeholder.
func NewGooglePlacesClient(apiKey string) *GooglePlacesClient {
	trimmed := strings.TrimSpace(apiKey)
	if trimmed == "" || strings.Contains(trimmed, "replace_me") {
		return nil
	}
	return &GooglePlacesClient{
		apiKey:   trimmed,
		endpoint: googlePlacesSearchURL,
		httpClient: &http.Client{
			Timeout: 8 * time.Second,
		},
	}
}

type searchTextRequest struct {
	TextQuery      string         `json:"textQuery"`
	MaxResultCount int            `json:"maxResultCount"`
	LocationBias   *locationBias  `json:"locationBias,omitempty"`
}

type locationBias struct {
	Circle circleArea `json:"circle"`
}

type circleArea struct {
	Center latLng  `json:"center"`
	Radius float64 `json:"radius"`
}

type latLng struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type searchTextResponse struct {
	Places []struct {
		ID               string `json:"id"`
		DisplayName      struct {
			Text string `json:"text"`
		} `json:"displayName"`
		FormattedAddress string `json:"formattedAddress"`
		Location         struct {
			Latitude  float64 `json:"latitude"`
			Longitude float64 `json:"longitude"`
		} `json:"location"`
		Types               []string `json:"types"`
		PriceLevel          string   `json:"priceLevel"`
		NationalPhoneNumber string   `json:"nationalPhoneNumber"`
		WebsiteURI          string   `json:"websiteUri"`
		GoogleMapsURI       string   `json:"googleMapsUri"`
	} `json:"places"`
}

// SearchText executes a cached-friendly Google Places API (New) text search.
func (c *GooglePlacesClient) SearchText(ctx context.Context, q SearchPlacesQuery) ([]PlaceCandidate, error) {
	if c == nil || c.apiKey == "" {
		return nil, ErrProviderNotConfigured
	}

	reqBody := searchTextRequest{
		TextQuery:      strings.TrimSpace(q.Query),
		MaxResultCount: 8,
	}
	if q.Lat != nil && q.Lng != nil {
		reqBody.LocationBias = &locationBias{
			Circle: circleArea{
				Center: latLng{
					Latitude:  *q.Lat,
					Longitude: *q.Lng,
				},
				Radius: 25000,
			},
		}
	}

	encoded, err := json.Marshal(reqBody)
	if err != nil {
		return nil, fmt.Errorf("marshal search text request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(encoded))
	if err != nil {
		return nil, fmt.Errorf("build search text request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Goog-Api-Key", c.apiKey)
	req.Header.Set("X-Goog-FieldMask", googlePlacesFieldMask)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("call google places api: %w", err)
	}
	defer func() {
		_ = resp.Body.Close()
	}()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		snippet, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return nil, fmt.Errorf("google places returned status %d: %s", resp.StatusCode, strings.TrimSpace(string(snippet)))
	}

	var parsed searchTextResponse
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil, fmt.Errorf("decode google places response: %w", err)
	}

	results := make([]PlaceCandidate, 0, len(parsed.Places))
	for _, p := range parsed.Places {
		results = append(results, PlaceCandidate{
			GooglePlaceID:   p.ID,
			Name:            p.DisplayName.Text,
			Address:         p.FormattedAddress,
			City:            "",
			Neighborhood:    "",
			Latitude:        p.Location.Latitude,
			Longitude:       p.Location.Longitude,
			PrimaryCategory: mapGoogleTypesToCategory(p.Types),
			PriceTier:       mapGooglePriceLevel(p.PriceLevel),
			Phone:           p.NationalPhoneNumber,
			Website:         p.WebsiteURI,
			GoogleMapsURL:   p.GoogleMapsURI,
		})
	}
	return results, nil
}

func isAllowedGoogleMapsURL(raw string) (*url.URL, error) {
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || parsed.Scheme != "https" {
		return nil, ErrInvalidShareURL
	}
	host := strings.ToLower(parsed.Hostname())
	if !allowedGoogleMapsHosts[host] {
		return nil, ErrDisallowedHost
	}
	return parsed, nil
}

// ParseGoogleMapsURL extracts venue name and coordinates directly from a Google Maps URL.
func ParseGoogleMapsURL(rawURL string) (PlaceCandidate, error) {
	parsed, err := isAllowedGoogleMapsURL(rawURL)
	if err != nil {
		return PlaceCandidate{}, err
	}

	candidate := PlaceCandidate{
		PrimaryCategory: "other",
		GoogleMapsURL:   parsed.String(),
	}

	// Extract venue name from /maps/place/<Name>/...
	if m := rePlaceSegment.FindStringSubmatch(parsed.EscapedPath()); len(m) == 2 {
		if unescaped, err := url.PathUnescape(m[1]); err == nil {
			candidate.Name = strings.TrimSpace(strings.ReplaceAll(unescaped, "+", " "))
		}
	}

	// Prefer exact place pin coords (!3d<lat>!4d<lng>) over viewport @lat,lng.
	if m := reDataCoords.FindStringSubmatch(parsed.String()); len(m) == 3 {
		lat, errLat := strconv.ParseFloat(m[1], 64)
		lng, errLng := strconv.ParseFloat(m[2], 64)
		if errLat == nil && errLng == nil {
			candidate.Latitude = lat
			candidate.Longitude = lng
		}
	} else if m := reAtCoords.FindStringSubmatch(parsed.String()); len(m) == 3 {
		lat, errLat := strconv.ParseFloat(m[1], 64)
		lng, errLng := strconv.ParseFloat(m[2], 64)
		if errLat == nil && errLng == nil {
			candidate.Latitude = lat
			candidate.Longitude = lng
		}
	} else if q := parsed.Query().Get("q"); q != "" {
		parts := strings.Split(q, ",")
		if len(parts) == 2 {
			lat, errLat := strconv.ParseFloat(strings.TrimSpace(parts[0]), 64)
			lng, errLng := strconv.ParseFloat(strings.TrimSpace(parts[1]), 64)
			if errLat == nil && errLng == nil {
				candidate.Latitude = lat
				candidate.Longitude = lng
			}
		} else if candidate.Name == "" {
			candidate.Name = strings.TrimSpace(q)
		}
	}

	return candidate, nil
}

// ResolveGoogleMapsURL safely follows short-link redirects restricted strictly to
// Google Maps hosts (preventing SSRF) and extracts candidate metadata.
func ResolveGoogleMapsURL(ctx context.Context, rawURL string, httpClient *http.Client) (PlaceCandidate, error) {
	parsed, err := isAllowedGoogleMapsURL(rawURL)
	if err != nil {
		return PlaceCandidate{}, err
	}

	client := httpClient
	if client == nil {
		client = &http.Client{Timeout: 6 * time.Second}
	}

	// Clone client with strict SSRF-safe redirect check.
	safeClient := *client
	safeClient.CheckRedirect = func(req *http.Request, via []*http.Request) error {
		if len(via) >= maxRedirects {
			return fmt.Errorf("too many redirects resolving share link")
		}
		if _, err := isAllowedGoogleMapsURL(req.URL.String()); err != nil {
			return err
		}
		return nil
	}

	finalURL := parsed.String()
	host := strings.ToLower(parsed.Hostname())
	if host == "maps.app.goo.gl" || host == "goo.gl" {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, finalURL, nil)
		if err != nil {
			return PlaceCandidate{}, fmt.Errorf("build share-link request: %w", err)
		}
		resp, err := safeClient.Do(req)
		if err != nil {
			return PlaceCandidate{}, fmt.Errorf("resolve share link: %w", err)
		}
		_ = resp.Body.Close()
		if resp.Request != nil && resp.Request.URL != nil {
			finalURL = resp.Request.URL.String()
		}
	}

	return ParseGoogleMapsURL(finalURL)
}

func mapGoogleTypesToCategory(types []string) string {
	for _, t := range types {
		switch t {
		case "night_club":
			return "nightclub"
		case "bar", "wine_bar", "cocktail_bar", "pub":
			return "bar"
		case "cafe", "coffee_shop", "bakery":
			return "cafe"
		case "fast_food_restaurant":
			return "fast_food"
		case "restaurant":
			return "restaurant"
		case "movie_theater":
			return "cinema"
		case "live_music_venue", "concert_hall":
			return "live_music"
		case "bowling_alley", "amusement_center", "video_arcade":
			return "entertainment"
		case "park", "hiking_area", "tourist_attraction":
			return "outdoors"
		}
	}
	return "other"
}

func mapGooglePriceLevel(level string) *int {
	var tier int
	switch level {
	case "PRICE_LEVEL_INEXPENSIVE":
		tier = 1
	case "PRICE_LEVEL_MODERATE":
		tier = 2
	case "PRICE_LEVEL_EXPENSIVE":
		tier = 3
	case "PRICE_LEVEL_VERY_EXPENSIVE":
		tier = 4
	default:
		return nil
	}
	return &tier
}
