package config_test

import (
	"testing"

	"github.com/edorguez/been-there/backend/internal/platform/config"
)

func TestLoad_Defaults(t *testing.T) {
	t.Setenv("APP_ENV", "")
	t.Setenv("API_PORT", "")
	t.Setenv("LOG_LEVEL", "")
	t.Setenv("CORS_ALLOWED_ORIGINS", "")
	t.Setenv("S3_USE_PATH_STYLE", "")

	cfg, err := config.Load()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if cfg.AppEnv != "development" {
		t.Fatalf("expected development env, got %q", cfg.AppEnv)
	}
	if cfg.Port != 8080 || cfg.Addr() != ":8080" {
		t.Fatalf("expected port 8080, got %d (%s)", cfg.Port, cfg.Addr())
	}
	if len(cfg.CORSAllowedOrigins) != 2 {
		t.Fatalf("expected 2 default CORS origins, got %d", len(cfg.CORSAllowedOrigins))
	}
}

func TestLoad_InvalidPort(t *testing.T) {
	cases := []struct {
		name string
		port string
	}{
		{name: "non-numeric", port: "abc"},
		{name: "zero", port: "0"},
		{name: "overflow", port: "70000"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("API_PORT", tc.port)
			if _, err := config.Load(); err == nil {
				t.Fatalf("expected error for port %q, got nil", tc.port)
			}
		})
	}
}

func TestLoad_InvalidBoolAndWildcardCORS(t *testing.T) {
	t.Run("invalid S3_USE_PATH_STYLE", func(t *testing.T) {
		t.Setenv("S3_USE_PATH_STYLE", "not-a-bool")
		if _, err := config.Load(); err == nil {
			t.Fatal("expected error for invalid S3_USE_PATH_STYLE")
		}
	})

	t.Run("rejects wildcard CORS origin", func(t *testing.T) {
		t.Setenv("CORS_ALLOWED_ORIGINS", "https://beenthere.app, *")
		if _, err := config.Load(); err == nil {
			t.Fatal("expected error when CORS_ALLOWED_ORIGINS contains '*'")
		}
	})
}

func TestLoad_ProductionRequiresSecrets(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("DATABASE_URL", "")
	t.Setenv("REDIS_URL", "")
	t.Setenv("CLERK_PEM_PUBLIC_KEY", "")

	if _, err := config.Load(); err == nil {
		t.Fatal("expected error in production when DATABASE_URL is missing")
	}

	t.Setenv("DATABASE_URL", "postgres://user:pass@localhost:5432/db")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected error in production when REDIS_URL is missing")
	}

	t.Setenv("REDIS_URL", "redis://localhost:6379/0")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected error in production when CLERK_PEM_PUBLIC_KEY is missing")
	}

	t.Setenv("CLERK_PEM_PUBLIC_KEY", "-----BEGIN PUBLIC KEY-----\ntest\n-----END PUBLIC KEY-----")
	cfg, err := config.Load()
	if err != nil {
		t.Fatalf("expected valid production config, got %v", err)
	}
	if !cfg.IsProduction() {
		t.Fatal("expected IsProduction() to return true")
	}
}
