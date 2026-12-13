package health

import (
	"context"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"
)

// Output wraps the Huma response for GET /v1/health.
type Output struct {
	Status int
	Body   Report
}

// RegisterRoutes attaches health endpoints to the Huma v2 API.
func RegisterRoutes(api huma.API, svc *Service) {
	reportSchema := huma.SchemaFromType(api.OpenAPI().Components.Schemas, reflect.TypeOf(Report{}))

	huma.Register(api, huma.Operation{
		OperationID: "get-health",
		Method:      http.MethodGet,
		Path:        "/v1/health",
		Summary:     "Check API and dependency health",
		Description: "Returns overall liveness along with PostgreSQL and Redis connectivity status.",
		Tags:        []string{"Health"},
		Responses: map[string]*huma.Response{
			"200": {Description: "Service is healthy"},
			"503": {
				Description: "One or more dependencies are unavailable",
				Content: map[string]*huma.MediaType{
					"application/json": {
						Schema: reportSchema,
					},
				},
			},
		},
	}, func(ctx context.Context, _ *struct{}) (*Output, error) {
		report := svc.Check(ctx)
		statusCode := http.StatusOK
		if report.Status != StatusOK {
			statusCode = http.StatusServiceUnavailable
		}
		return &Output{
			Status: statusCode,
			Body:   report,
		}, nil
	})
}
