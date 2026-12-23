package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/edorguez/been-there/backend/internal/modules/enrichment"
	"github.com/edorguez/been-there/backend/internal/modules/health"
	"github.com/edorguez/been-there/backend/internal/modules/lists"
	"github.com/edorguez/been-there/backend/internal/modules/media"
	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/modules/tags"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/config"
	"github.com/edorguez/been-there/backend/internal/platform/db"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
	"github.com/edorguez/been-there/backend/internal/platform/redis"
	"github.com/edorguez/been-there/backend/internal/platform/storage"
)

func main() {
	if err := run(); err != nil {
		slog.Error("server exited with error", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("load configuration: %w", err)
	}

	logger := newLogger(cfg.LogLevel)
	slog.SetDefault(logger)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	var (
		redisPinger health.DependencyPinger
		placesCache places.QueryCache
		enrichCache enrichment.Cache
	)
	if cfg.RedisURL != "" {
		redisClient, err := redis.NewClient(ctx, cfg.RedisURL)
		if err != nil {
			return fmt.Errorf("connect to redis: %w", err)
		}
		defer func() {
			if closeErr := redisClient.Close(); closeErr != nil {
				logger.Warn("failed to close redis client", "error", closeErr)
			}
		}()
		redisPinger = redisClient
		placesCache = places.NewRedisQueryCache(redisClient)
		enrichCache = enrichment.NewRedisCache(redisClient)
		logger.Info("connected to redis")
	}

	var (
		objectStore *storage.S3Store
		mediaSvc    *media.Service
	)
	if cfg.S3Endpoint != "" && cfg.S3Bucket != "" {
		s3Store, err := storage.NewS3Store(storage.S3Config{
			Endpoint:     cfg.S3Endpoint,
			PublicURL:    cfg.S3PublicURL,
			Region:       cfg.S3Region,
			Bucket:       cfg.S3Bucket,
			AccessKey:    cfg.S3AccessKey,
			SecretKey:    cfg.S3SecretKey,
			UsePathStyle: cfg.S3UsePathStyle,
		})
		if err != nil {
			return fmt.Errorf("initialize s3 object store: %w", err)
		}
		objectStore = s3Store
		mediaSvc = media.NewService(objectStore)
		logger.Info("configured s3 object storage", "bucket", cfg.S3Bucket)
	}

	var (
		pgPinger   health.DependencyPinger
		userSvc    *users.Service
		tagsSvc    *tags.Service
		placesSvc  *places.Service
		listsSvc   *lists.Service
		enrichRepo enrichment.JobRepository
	)
	if cfg.DatabaseURL != "" {
		pool, err := db.NewPool(ctx, cfg.DatabaseURL)
		if err != nil {
			return fmt.Errorf("connect to postgres: %w", err)
		}
		defer pool.Close()

		if err := db.Migrate(ctx, pool); err != nil {
			return fmt.Errorf("run database migrations: %w", err)
		}
		pgPinger = pool
		queries := sqlcdb.New(pool)
		userSvc = users.NewService(users.NewPostgresRepository(queries))
		tagsSvc = tags.NewService(tags.NewPostgresRepository(queries), placesCache)
		placesSvc = places.NewService(places.NewPostgresRepository(queries).WithTxPool(pool), placesCache)
		if objectStore != nil {
			placesSvc = placesSvc.WithObjectStore(objectStore)
			if cfg.ClerkSecretKey != "" {
				cleanup := userSvc.ConfigureDeletions(queries, auth.ClerkAdmin{Secret: cfg.ClerkSecretKey}, objectStore)
				go cleanup.Run(ctx)
			}
		}
		listsSvc = lists.NewService(lists.NewPostgresRepository(queries))
		enrichRepo = enrichment.NewPostgresJobRepository(queries)
		logger.Info("connected to postgresql and applied migrations")
	}

	hsSecret := cfg.ClerkSecretKey
	if cfg.IsProduction() {
		// Enforce RS256-only Clerk JWT verification in production.
		hsSecret = ""
	}
	jwtVerifier, err := auth.NewJWTVerifier(cfg.ClerkPEMPublicKey, hsSecret)
	if err != nil {
		return fmt.Errorf("initialize clerk jwt verifier: %w", err)
	}

	var placesProvider enrichment.PlacesProvider
	if gp := enrichment.NewGooglePlacesClient(cfg.GooglePlacesAPIKey); gp != nil {
		placesProvider = gp
	}
	var visionParser enrichment.VisionParser
	if gv := enrichment.NewGeminiVisionClient(cfg.GeminiAPIKey); gv != nil {
		visionParser = gv
	}
	enrichmentSvc := enrichment.NewService(placesProvider, enrichCache).
		WithVision(enrichRepo, visionParser).
		WithAllowedMediaPrefix(cfg.S3PublicURL)

	handler, _ := httpserver.New(httpserver.Dependencies{
		AllowedOrigins:    cfg.CORSAllowedOrigins,
		HealthService:     health.NewService(httpserver.APIVersion, pgPinger, redisPinger),
		UserService:       userSvc,
		TagsService:       tagsSvc,
		PlacesService:     placesSvc,
		ListsService:      listsSvc,
		MediaService:      mediaSvc,
		EnrichmentService: enrichmentSvc,
		TokenVerifier:     jwtVerifier,
		Logger:            logger,
	})

	srv := &http.Server{
		Addr:              cfg.Addr(),
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("starting been-there API server", "addr", cfg.Addr(), "env", cfg.AppEnv)
		if serveErr := srv.ListenAndServe(); serveErr != nil && !errors.Is(serveErr, http.ErrServerClosed) {
			errCh <- serveErr
		}
	}()

	select {
	case <-ctx.Done():
		logger.Info("shutdown signal received")
	case serveErr := <-errCh:
		return fmt.Errorf("http server error: %w", serveErr)
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("graceful shutdown failed: %w", err)
	}

	logger.Info("server stopped cleanly")
	return nil
}

func newLogger(level string) *slog.Logger {
	var slogLevel slog.Level
	switch level {
	case "debug":
		slogLevel = slog.LevelDebug
	case "warn":
		slogLevel = slog.LevelWarn
	case "error":
		slogLevel = slog.LevelError
	default:
		slogLevel = slog.LevelInfo
	}
	return slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slogLevel}))
}
