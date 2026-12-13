---
description: Go Modular Monolith, SQLC, PostGIS, and Huma v2 backend rules for been-there.
---

# Backend Rules (`backend/`)

- **Modular Monolith:** Place reusable infrastructure in `internal/platform/` and business domains in `internal/modules/<domain>/`. Never import another module's repository directly.
- **No ORM:** Use `goose` SQL migrations (`migrations/`) and `sqlc` (`internal/platform/db/queries/`) exclusively.
- **OpenAPI 3.1 Source of Truth:** Register all HTTP endpoints via Huma v2 (`internal/platform/httpserver/router.go`). Run `make openapi` after any route or schema change.
- **Error Handling & Context:** Propagate `context.Context` everywhere; wrap errors with `%w`; never ignore errors (`errcheck`).
- **Testing:** Write table-driven unit tests for every service/handler and real Postgres/PostGIS integration tests for SQLC repositories. Always run `go test -race ./...` and `golangci-lint run`.
