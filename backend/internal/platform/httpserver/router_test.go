package httpserver_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
)

func TestNew_ServesHealthAndOpenAPI(t *testing.T) {
	handler, api := httpserver.New(httpserver.Dependencies{})

	// Verify /v1/health route works through the assembled router.
	req := httptest.NewRequest(http.MethodGet, "/v1/health", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /v1/health = %d, want 200", rec.Code)
	}

	// Verify OpenAPI 3.1 document contains the health path.
	raw, err := api.OpenAPI().MarshalJSON()
	if err != nil {
		t.Fatalf("marshal openapi: %v", err)
	}

	var spec struct {
		OpenAPI string                 `json:"openapi"`
		Paths   map[string]interface{} `json:"paths"`
	}
	if err := json.Unmarshal(raw, &spec); err != nil {
		t.Fatalf("unmarshal openapi: %v", err)
	}
	if spec.OpenAPI == "" {
		t.Fatal("expected non-empty openapi version")
	}
	if _, ok := spec.Paths["/v1/health"]; !ok {
		t.Fatal("expected /v1/health path in OpenAPI spec")
	}
}
