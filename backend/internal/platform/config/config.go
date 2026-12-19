package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

// Config holds runtime configuration for the been-there backend.
type Config struct {
	AppEnv             string
	Port               int
	LogLevel           string
	CORSAllowedOrigins []string
	DatabaseURL        string
	RedisURL           string
	S3Endpoint         string
	S3PublicURL        string
	S3Region           string
	S3Bucket           string
	S3AccessKey        string
	S3SecretKey        string
	S3UsePathStyle     bool
	ClerkSecretKey     string
	ClerkPEMPublicKey  string
	GooglePlacesAPIKey string
	GeminiAPIKey       string
}

// Load reads configuration from environment variables with safe development defaults.
func Load() (Config, error) {
	port, err := envInt("API_PORT", 8080)
	if err != nil {
		return Config{}, fmt.Errorf("invalid API_PORT: %w", err)
	}
	if port < 1 || port > 65535 {
		return Config{}, fmt.Errorf("invalid API_PORT: must be between 1 and 65535, got %d", port)
	}

	usePathStyle, err := envBool("S3_USE_PATH_STYLE", true)
	if err != nil {
		return Config{}, fmt.Errorf("invalid S3_USE_PATH_STYLE: %w", err)
	}

	origins := splitCSV(envString("CORS_ALLOWED_ORIGINS", "http://localhost:8081,http://localhost:3000"))
	for _, origin := range origins {
		if origin == "*" {
			return Config{}, fmt.Errorf("invalid CORS_ALLOWED_ORIGINS: wildcard '*' is not allowed when credentials are enabled")
		}
	}

	cfg := Config{
		AppEnv:             envString("APP_ENV", "development"),
		Port:               port,
		LogLevel:           strings.ToLower(envString("LOG_LEVEL", "info")),
		CORSAllowedOrigins: origins,
		DatabaseURL:        envString("DATABASE_URL", ""),
		RedisURL:           envString("REDIS_URL", ""),
		S3Endpoint:         envString("S3_ENDPOINT", ""),
		S3PublicURL:        envString("S3_PUBLIC_URL", ""),
		S3Region:           envString("S3_REGION", "auto"),
		S3Bucket:           envString("S3_BUCKET", "been-there-media"),
		S3AccessKey:        envString("S3_ACCESS_KEY", ""),
		S3SecretKey:        envString("S3_SECRET_KEY", ""),
		S3UsePathStyle:     usePathStyle,
		ClerkSecretKey:     envString("CLERK_SECRET_KEY", ""),
		ClerkPEMPublicKey:  envString("CLERK_PEM_PUBLIC_KEY", ""),
		GooglePlacesAPIKey: envString("GOOGLE_PLACES_API_KEY", ""),
		GeminiAPIKey:       envString("GEMINI_API_KEY", ""),
	}

	if cfg.IsProduction() {
		if cfg.DatabaseURL == "" {
			return Config{}, fmt.Errorf("DATABASE_URL is required in production")
		}
		if cfg.RedisURL == "" {
			return Config{}, fmt.Errorf("REDIS_URL is required in production")
		}
		if cfg.ClerkPEMPublicKey == "" {
			return Config{}, fmt.Errorf("CLERK_PEM_PUBLIC_KEY is required in production")
		}
	}

	return cfg, nil
}

// IsProduction returns true when APP_ENV is set to "production".
func (c Config) IsProduction() bool {
	return strings.EqualFold(c.AppEnv, "production")
}

// Addr returns the HTTP listen address (e.g., ":8080").
func (c Config) Addr() string {
	return fmt.Sprintf(":%d", c.Port)
}

func envString(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && strings.TrimSpace(val) != "" {
		return strings.TrimSpace(val)
	}
	return fallback
}

func envInt(key string, fallback int) (int, error) {
	raw, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback, nil
	}
	return strconv.Atoi(strings.TrimSpace(raw))
}

func envBool(key string, fallback bool) (bool, error) {
	raw, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback, nil
	}
	return strconv.ParseBool(strings.TrimSpace(raw))
}

func splitCSV(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}
