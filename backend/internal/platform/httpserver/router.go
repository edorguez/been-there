package httpserver

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"github.com/edorguez/been-there/backend/internal/modules/enrichment"
	"github.com/edorguez/been-there/backend/internal/modules/health"
	"github.com/edorguez/been-there/backend/internal/modules/lists"
	"github.com/edorguez/been-there/backend/internal/modules/media"
	"github.com/edorguez/been-there/backend/internal/modules/places"
	"github.com/edorguez/been-there/backend/internal/modules/tags"
	"github.com/edorguez/been-there/backend/internal/modules/users"
	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

const (
	APITitle   = "been-there API"
	APIVersion = "0.1.0"
)

// Dependencies wires all module services required by HTTP routes.
type Dependencies struct {
	AllowedOrigins []string
	HealthService  *health.Service
	UserService    *users.Service
	TagsService    *tags.Service
	PlacesService  *places.Service
	ListsService      *lists.Service
	MediaService      *media.Service
	EnrichmentService *enrichment.Service
	TokenVerifier     auth.TokenVerifier
	Logger         *slog.Logger
}

// New constructs the chi HTTP handler and its underlying Huma v2 OpenAPI instance.
func New(deps Dependencies) (http.Handler, huma.API) {
	router := chi.NewMux()
	router.Use(middleware.RequestID)
	router.Use(middleware.Recoverer)
	if deps.Logger != nil {
		router.Use(requestLogger(deps.Logger))
	}

	allowedOrigins := deps.AllowedOrigins
	if len(allowedOrigins) == 0 {
		allowedOrigins = []string{"http://localhost:8081", "http://localhost:3000"}
	}
	router.Use(cors.Handler(cors.Options{
		AllowedOrigins:   allowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Request-ID"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	humaCfg := huma.DefaultConfig(APITitle, APIVersion)
	humaCfg.Info.Description = "Personal city-discovery API for been-there (Mobile & Web)."
	if humaCfg.Components.SecuritySchemes == nil {
		humaCfg.Components.SecuritySchemes = map[string]*huma.SecurityScheme{}
	}
	humaCfg.Components.SecuritySchemes["BearerAuth"] = &huma.SecurityScheme{
		Type:         "http",
		Scheme:       "bearer",
		BearerFormat: "JWT",
		Description:  "Clerk session JWT passed as Authorization: Bearer <token>",
	}

	api := humachi.New(router, humaCfg)

	var provisioner auth.UserProvisioner
	if deps.UserService != nil {
		provisioner = deps.UserService
	}
	authMiddleware := auth.NewHumaAuthMiddleware(api, deps.TokenVerifier, provisioner)

	healthSvc := deps.HealthService
	if healthSvc == nil {
		healthSvc = health.NewService(APIVersion, nil, nil)
	}
	health.RegisterRoutes(api, healthSvc)
	users.RegisterRoutes(api, deps.UserService, authMiddleware)
	tags.RegisterRoutes(api, deps.TagsService, authMiddleware)
	places.RegisterRoutes(api, deps.PlacesService, authMiddleware)
	lists.RegisterRoutes(api, deps.ListsService, authMiddleware)
	media.RegisterRoutes(api, deps.MediaService, authMiddleware)
	enrichment.RegisterRoutes(api, deps.EnrichmentService, authMiddleware)

	return router, api
}

func requestLogger(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
			next.ServeHTTP(ww, r)
			logger.Info("http request",
				"method", r.Method,
				"path", r.URL.Path,
				"status", ww.Status(),
				"duration_ms", time.Since(start).Milliseconds(),
				"request_id", middleware.GetReqID(r.Context()),
			)
		})
	}
}
