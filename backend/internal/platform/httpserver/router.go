package httpserver

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"github.com/edorguez/been-there/backend/internal/modules/health"
)

const (
	APITitle   = "been-there API"
	APIVersion = "0.1.0"
)

// Dependencies wires all module services required by HTTP routes.
type Dependencies struct {
	AllowedOrigins []string
	HealthService  *health.Service
}

// New constructs the chi HTTP handler and its underlying Huma v2 OpenAPI instance.
func New(deps Dependencies) (http.Handler, huma.API) {
	router := chi.NewMux()
	router.Use(middleware.RequestID)
	router.Use(middleware.RealIP)
	router.Use(middleware.Recoverer)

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

	api := humachi.New(router, humaCfg)

	healthSvc := deps.HealthService
	if healthSvc == nil {
		healthSvc = health.NewService(APIVersion, nil, nil)
	}
	health.RegisterRoutes(api, healthSvc)

	return router, api
}
