package health_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"

	"github.com/edorguez/been-there/backend/internal/modules/health"
)

type stubPinger struct {
	err error
}

func (s stubPinger) Ping(_ context.Context) error {
	return s.err
}

func TestGetHealth(t *testing.T) {
	tests := []struct {
		name           string
		postgres       health.DependencyPinger
		redis          health.DependencyPinger
		wantHTTPStatus int
		wantStatus     string
		wantPG         string
		wantRedis      string
	}{
		{
			name:           "all dependencies healthy",
			postgres:       stubPinger{},
			redis:          stubPinger{},
			wantHTTPStatus: http.StatusOK,
			wantStatus:     health.StatusOK,
			wantPG:         health.StatusOK,
			wantRedis:      health.StatusOK,
		},
		{
			name:           "postgres unavailable degrades service",
			postgres:       stubPinger{err: errors.New("connection refused")},
			redis:          stubPinger{},
			wantHTTPStatus: http.StatusServiceUnavailable,
			wantStatus:     health.StatusDegraded,
			wantPG:         health.StatusDown,
			wantRedis:      health.StatusOK,
		},
		{
			name:           "redis unavailable degrades service",
			postgres:       stubPinger{},
			redis:          stubPinger{err: errors.New("timeout")},
			wantHTTPStatus: http.StatusServiceUnavailable,
			wantStatus:     health.StatusDegraded,
			wantPG:         health.StatusOK,
			wantRedis:      health.StatusDown,
		},
		{
			name:           "unconfigured dependencies return ok",
			postgres:       nil,
			redis:          nil,
			wantHTTPStatus: http.StatusOK,
			wantStatus:     health.StatusOK,
			wantPG:         health.StatusDisabled,
			wantRedis:      health.StatusDisabled,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			r := chi.NewMux()
			api := humachi.New(r, huma.DefaultConfig("been-there API", "0.1.0"))
			svc := health.NewService("0.1.0-test", tc.postgres, tc.redis)
			health.RegisterRoutes(api, svc)

			req := httptest.NewRequest(http.MethodGet, "/v1/health", nil)
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)

			if rec.Code != tc.wantHTTPStatus {
				t.Fatalf("status code = %d, want %d (body: %s)", rec.Code, tc.wantHTTPStatus, rec.Body.String())
			}

			var body health.Report
			if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
				t.Fatalf("unmarshal response: %v", err)
			}
			if body.Status != tc.wantStatus {
				t.Fatalf("status = %q, want %q", body.Status, tc.wantStatus)
			}
			if body.Dependencies["postgres"] != tc.wantPG {
				t.Fatalf("postgres = %q, want %q", body.Dependencies["postgres"], tc.wantPG)
			}
			if body.Dependencies["redis"] != tc.wantRedis {
				t.Fatalf("redis = %q, want %q", body.Dependencies["redis"], tc.wantRedis)
			}
			if body.Version != "0.1.0-test" {
				t.Fatalf("version = %q, want %q", body.Version, "0.1.0-test")
			}
		})
	}
}
