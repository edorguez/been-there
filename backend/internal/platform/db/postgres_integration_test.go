package db_test

import (
	"context"
	"os"
	"testing"

	"github.com/edorguez/been-there/backend/internal/platform/db"
)

func TestNewPool_Integration(t *testing.T) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Skip("skipping Postgres integration test: DATABASE_URL not set")
	}

	ctx := context.Background()
	pool, err := db.NewPool(ctx, dsn)
	if err != nil {
		t.Fatalf("NewPool failed: %v", err)
	}
	defer pool.Close()

	var postgisVersion string
	if err := pool.QueryRow(ctx, "SELECT PostGIS_Version()").Scan(&postgisVersion); err != nil {
		t.Fatalf("PostGIS extension check failed: %v", err)
	}
	if postgisVersion == "" {
		t.Fatal("expected non-empty PostGIS_Version()")
	}
}
