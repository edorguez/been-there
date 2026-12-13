package redis_test

import (
	"context"
	"os"
	"testing"

	"github.com/edorguez/been-there/backend/internal/platform/redis"
)

func TestNewClient_Integration(t *testing.T) {
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		t.Skip("skipping Redis integration test: REDIS_URL not set")
	}

	ctx := context.Background()
	client, err := redis.NewClient(ctx, redisURL)
	if err != nil {
		t.Fatalf("NewClient failed: %v", err)
	}
	defer func() {
		if closeErr := client.Close(); closeErr != nil {
			t.Errorf("Close failed: %v", closeErr)
		}
	}()

	if err := client.Ping(ctx); err != nil {
		t.Fatalf("Ping failed: %v", err)
	}
}
