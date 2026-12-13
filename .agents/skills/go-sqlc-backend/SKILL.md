---
name: go-sqlc-backend
description: >-
  Guides Go Modular Monolith development for been-there using chi, Huma v2 OpenAPI 3.1,
  PostgreSQL + PostGIS, SQLC (no ORM), goose migrations, Redis, River jobs, Clerk auth,
  and S3 (MinIO/R2). Use when building or modifying anything under backend/.
---

# Go + SQLC + PostGIS Backend Skill

## Architecture Rules
- **Modular Monolith (Clean/Hexagonal + pragmatic DDD):**
  - `internal/platform/`: reusable infra (`config`, `db`, `redis`, `storage`, `auth`, `httpserver`, `jobs`).
  - `internal/modules/<domain>/`: self-contained vertical slice (`domain.go`, `service.go`, `repository.go`, `handler.go`, `*_test.go`).
  - Modules never reach into another module's repository or SQL tables directly — communicate via exported service interfaces or domain events.
- **Zero ORM Policy:** All SQL lives in `migrations/` (goose) and `internal/platform/db/queries/` (SQLC). Run `sqlc generate` and `sqlc vet` whenever queries change.
- **PostGIS First:** Store coordinates as `GEOGRAPHY(POINT, 4326)` with `GIST` indexes; use `ST_MakeEnvelope` / `ST_DWithin` for viewport & radius queries and `pg_trgm` GIN indexes for fuzzy text search.
- **Strict Ownership Isolation:** Every place, custom tag, photo, and list query MUST filter by authenticated `user_id` (derived exclusively from verified Clerk JWT).
- **Contract First (Huma v2):** Register typed handlers in Huma v2 so `cmd/openapi` exports an accurate OpenAPI 3.1 spec. Immediately run `make openapi` after changing any endpoint or DTO.
- **Storage Interface:** Depend only on `storage.ObjectStore` (`PresignPut`, `DeleteObject`, `PublicURL`), implemented over AWS SDK v2 S3 targeting RustFS locally and Cloudflare R2 in production.

## Verification Checklist
1. `cd backend && go test -race -v ./...`
2. `make backend-lint` (runs `golangci-lint` v2)
3. `cd backend && sqlc vet` (once queries exist)
4. `make openapi` (verify zero uncommitted OpenAPI drift)
