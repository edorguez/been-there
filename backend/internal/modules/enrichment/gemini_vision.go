package enrichment

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	geminiDefaultModel = "gemini-2.0-flash"
	geminiAPIBaseURL   = "https://generativelanguage.googleapis.com/v1beta/models"
	maxScreenshotBytes = 10 * 1024 * 1024 // 10 MB safety cap
)

// ExtractedPlaceDraft represents structured venue metadata extracted from an
// Instagram profile or menu screenshot by Gemini Flash Vision.
type ExtractedPlaceDraft struct {
	Name              string   `json:"name" doc:"Detected venue name"`
	City              string   `json:"city,omitempty" doc:"Detected city (e.g. Caracas)"`
	Neighborhood      string   `json:"neighborhood,omitempty" doc:"Detected neighborhood / zona"`
	PrimaryCategory   string   `json:"primary_category" doc:"Suggested been-there primary category"`
	TagSlugs          []string `json:"tag_slugs,omitempty" doc:"Suggested activity/attribute tag slugs"`
	AvgPricePerPerson *float64 `json:"avg_price_per_person,omitempty" doc:"Estimated average spend per person in USD"`
	PriceTier         *int     `json:"price_tier,omitempty" doc:"Suggested price tier (1..4)"`
	InstagramHandle   string   `json:"instagram_handle,omitempty" doc:"Detected Instagram handle"`
	Notes             string   `json:"notes,omitempty" doc:"Helpful summary or opening hours snippet"`
	MenuHighlights    []string `json:"menu_highlights,omitempty" doc:"Notable dishes or drinks extracted from the menu"`
}

// VisionParser extracts a structured place draft from a screenshot URL.
type VisionParser interface {
	ParseScreenshot(ctx context.Context, sourceType, imageURL string) (ExtractedPlaceDraft, error)
}

// GeminiVisionClient calls the Gemini Flash REST API with structured JSON output.
type GeminiVisionClient struct {
	apiKey     string
	model      string
	httpClient *http.Client
}

// NewGeminiVisionClient returns a configured client, or nil if apiKey is empty/placeholder.
func NewGeminiVisionClient(apiKey string) *GeminiVisionClient {
	trimmed := strings.TrimSpace(apiKey)
	if trimmed == "" || strings.Contains(trimmed, "replace_me") {
		return nil
	}
	return &GeminiVisionClient{
		apiKey: trimmed,
		model:  geminiDefaultModel,
		httpClient: &http.Client{
			Timeout: 25 * time.Second,
		},
	}
}

type geminiGenerateRequest struct {
	Contents         []geminiContent  `json:"contents"`
	GenerationConfig geminiGenConfig  `json:"generationConfig"`
}

type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text       string            `json:"text,omitempty"`
	InlineData *geminiInlineData `json:"inlineData,omitempty"`
}

type geminiInlineData struct {
	MimeType string `json:"mimeType"`
	Data     string `json:"data"`
}

type geminiGenConfig struct {
	ResponseMimeType string `json:"responseMimeType"`
	Temperature      float64 `json:"temperature"`
}

type geminiGenerateResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

// ParseScreenshot downloads the image bytes and asks Gemini Flash Vision for structured JSON.
func (c *GeminiVisionClient) ParseScreenshot(ctx context.Context, sourceType, imageURL string) (ExtractedPlaceDraft, error) {
	if c == nil || c.apiKey == "" {
		return ExtractedPlaceDraft{}, ErrProviderNotConfigured
	}

	imgReq, err := http.NewRequestWithContext(ctx, http.MethodGet, imageURL, nil)
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("build screenshot download request: %w", err)
	}
	imgResp, err := c.httpClient.Do(imgReq)
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("download screenshot: %w", err)
	}
	defer func() {
		_ = imgResp.Body.Close()
	}()
	if imgResp.StatusCode < 200 || imgResp.StatusCode >= 300 {
		return ExtractedPlaceDraft{}, fmt.Errorf("download screenshot returned status %d", imgResp.StatusCode)
	}

	imgBytes, err := io.ReadAll(io.LimitReader(imgResp.Body, maxScreenshotBytes))
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("read screenshot bytes: %w", err)
	}
	mimeType := imgResp.Header.Get("Content-Type")
	if !strings.HasPrefix(mimeType, "image/") {
		mimeType = "image/jpeg"
	}

	prompt := buildExtractionPrompt(sourceType)
	reqPayload := geminiGenerateRequest{
		Contents: []geminiContent{
			{
				Parts: []geminiPart{
					{Text: prompt},
					{
						InlineData: &geminiInlineData{
							MimeType: mimeType,
							Data:     base64.StdEncoding.EncodeToString(imgBytes),
						},
					},
				},
			},
		},
		GenerationConfig: geminiGenConfig{
			ResponseMimeType: "application/json",
			Temperature:      0.1,
		},
	}

	encoded, err := json.Marshal(reqPayload)
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("marshal gemini request: %w", err)
	}

	endpoint := fmt.Sprintf("%s/%s:generateContent?key=%s", geminiAPIBaseURL, c.model, c.apiKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(encoded))
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("build gemini request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("call gemini api: %w", err)
	}
	defer func() {
		_ = resp.Body.Close()
	}()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		snippet, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return ExtractedPlaceDraft{}, fmt.Errorf("gemini returned status %d: %s", resp.StatusCode, strings.TrimSpace(string(snippet)))
	}

	var parsed geminiGenerateResponse
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("decode gemini response: %w", err)
	}
	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return ExtractedPlaceDraft{}, fmt.Errorf("gemini returned empty candidates")
	}

	return parseGeminiDraftJSON(parsed.Candidates[0].Content.Parts[0].Text)
}

func buildExtractionPrompt(sourceType string) string {
	return fmt.Sprintf(
		"Extract structured venue info from this %s image as JSON with keys: "+
			"name (string), city (string), neighborhood (string), primary_category (one of bar, nightclub, restaurant, fast_food, cafe, cinema, entertainment, live_music, outdoors, other), "+
			"tag_slugs (array of short lowercase snake_case strings), avg_price_per_person (number in USD or null), "+
			"price_tier (integer 1-4 or null), instagram_handle (string without @), notes (string), menu_highlights (array of short dish/drink strings). "+
			"Respond ONLY with valid JSON.",
		sourceType,
	)
}

var validPrimaryCategories = map[string]bool{
	"bar": true, "nightclub": true, "restaurant": true, "fast_food": true,
	"cafe": true, "cinema": true, "entertainment": true, "live_music": true,
	"outdoors": true, "other": true,
}

func parseGeminiDraftJSON(raw string) (ExtractedPlaceDraft, error) {
	cleaned := strings.TrimSpace(raw)
	cleaned = strings.TrimPrefix(cleaned, "```json")
	cleaned = strings.TrimPrefix(cleaned, "```")
	cleaned = strings.TrimSuffix(cleaned, "```")
	cleaned = strings.TrimSpace(cleaned)

	var draft ExtractedPlaceDraft
	if err := json.Unmarshal([]byte(cleaned), &draft); err != nil {
		return ExtractedPlaceDraft{}, fmt.Errorf("parse gemini draft json: %w", err)
	}

	draft.Name = strings.TrimSpace(draft.Name)
	draft.InstagramHandle = strings.TrimPrefix(strings.TrimSpace(draft.InstagramHandle), "@")
	if !validPrimaryCategories[draft.PrimaryCategory] {
		draft.PrimaryCategory = "other"
	}
	return draft, nil
}
