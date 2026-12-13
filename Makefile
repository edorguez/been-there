.PHONY: up down logs backend-run backend-test backend-lint sqlc openapi mobile-test mobile-lint mobile-typecheck check

## Infrastructure
up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f

## Backend (Go + SQLC + OpenAPI)
backend-run:
	cd backend && go run ./cmd/api

backend-test:
	cd backend && go test -race -v ./...

backend-lint:
	cd backend && golangci-lint run

sqlc:
	cd backend && sqlc generate && sqlc verify

openapi:
	cd backend && go run ./cmd/openapi --out ../packages/api-client/openapi.json
	pnpm --filter @been-there/api-client generate

## Mobile & Shared Packages
mobile-typecheck:
	pnpm --filter @been-there/api-client typecheck
	pnpm --filter mobile typecheck

mobile-lint:
	pnpm --filter mobile lint

mobile-test:
	pnpm --filter mobile test

## Full Verification Gate
check: backend-test backend-lint mobile-typecheck mobile-lint mobile-test
