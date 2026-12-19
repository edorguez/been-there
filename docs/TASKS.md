# `been-there` — Spec-Driven Development (SDD) Task Backlog

> **Workflow Rule:** Work strictly **1 task at a time** following `DEFINE -> PLAN -> BUILD -> VERIFY -> REVIEW -> SHIP`.
> **PR & Review Cadence:** **1 Checkpoint PR per Phase** (`feat/phase-<N>-<slug>` -> `main`). Complete all tasks in the phase, run independent `code-reviewer` QA pass, verify GitHub Actions CI is green, and **STOP for Human Review** before starting the next phase.

---

## Phase 1 — Foundation, Antigravity SDD Harness & CI
**Branch:** `feat/phase-1-foundation` | **Checkpoint PR:** `#1`

- [x] **T1.1 — Monorepo, Docs & Antigravity Customization Harness** *(Depends on: none)*
  - **Scope:** Root `LICENSE` (MIT), `README.md`, `AGENTS.md`, `docs/SPEC.md`, `docs/TASKS.md`, and 7 `.agents/skills/` (`sdd-lifecycle`, `go-sqlc-backend`, `rn-unistyles-motion`, `code-reviewer`, `logo-design`, `app-store-screenshots`, `deployment-ops`).
  - **Done when:** All rules and skills follow Antigravity frontmatter/structure conventions and cleanly document the full SDD loop.
- [x] **T1.2 — Local Infrastructure (`docker-compose.yml`, `.env.example`, `Makefile`)** *(Depends on: T1.1)*
  - **Scope:** PostgreSQL 17 + PostGIS 3.5 + `pg_trgm` init SQL, Redis 7, RustFS (Apache 2.0 S3-compatible local storage), `.env.example`, unified `Makefile`.
  - **Done when:** `docker compose up -d` brings all services healthy, PostGIS & `pg_trgm` are active, and RustFS S3 endpoint responds cleanly.
- [x] **T1.3 — Go Modular Monolith Skeleton & OpenAPI 3.1 Export** *(Depends on: T1.2)*
  - **Scope:** `backend/AGENTS.md`, `go.mod`, `internal/platform/{config,db,redis,storage,httpserver}`, `internal/modules/health`, `cmd/api`, `cmd/openapi`, `sqlc.yaml`, `.golangci.yml`, `Dockerfile`, unit & HTTP tests.
  - **Done when:** `go test -race ./...` passes, `golangci-lint run` is clean, `/v1/health` responds with DB/Redis checks, and `cmd/openapi` outputs deterministic `packages/api-client/openapi.json`.
- [x] **T1.4 — Expo + Unistyles v3 Mobile Skeleton, API Client & GitHub Actions CI** *(Depends on: T1.3)*
  - **Scope:** `pnpm-workspace.yaml`, `packages/api-client` (`openapi-typescript` codegen + typed client + tests), `apps/mobile` (Expo + Unistyles v3 `*.styles.ts` + single-variable `ACTIVE_BRAND_PRESET` light/dark theme + `i18next` `es-419`/`en-US` + Jest tests), `.github/workflows/ci.yml`.
  - **Done when:** `pnpm typecheck`, `pnpm lint`, `pnpm test`, and OpenAPI codegen all pass locally and in GitHub Actions CI.
- [x] **🛑 HUMAN CHECKPOINT 1:** Open Checkpoint 1 PR, confirm CI passes, pause for human review & merge.

---

## Phase 2 — Identity, PostGIS Geo Engine & Media API
**Branch:** `feat/phase-2-geo-backend` | **Checkpoint PR:** `#2`

- [x] **T2.1 — Core Database Schema, PostGIS Indexes & SQLC Layer** *(Depends on: Checkpoint 1)*
  - Migrations (`users`, `places`, `tags`, `place_tags`, `place_photos`, `lists`, `list_places`, `enrichment_jobs`), PostGIS GIST spatial index, `pg_trgm` fuzzy search index, seed curated EN/ES tags, SQLC generation.
- [x] **T2.2 — Clerk JWT Middleware & User Profile/Preferences API** *(Depends on: T2.1)*
  - Clerk JWT verification middleware, lazy/JIT user provisioning, `GET/PATCH /v1/me` (preferred language `es-419`/`en-US`, default currency, default city).
- [x] **T2.3 — Places CRUD, 3-Layer Taxonomy & Custom User Tags API** *(Depends on: T2.2)*
  - Full CRUD for personal places (`been_there` / `want_to_go` / `is_favorite`, price tier, avg spend, verdict, notes, opening hours, external links) + curated & custom user tags CRUD with strict per-user ownership isolation.
- [x] **T2.4 — PostGIS Spatial Query, City/Viewport Filtering & Fuzzy Search API** *(Depends on: T2.3)*
  - Viewport bounding-box (`min_lat/max_lat/min_lng/max_lng`), radius from GPS, city/zona, category, multi-tag (`AND`/`OR`), max budget, status, open-now filter, fuzzy name search (`pg_trgm`), and Redis query caching.
- [x] **T2.5 — S3/MinIO/R2 Presigned Uploads, Lists API & Shared TS SDK** *(Depends on: T2.4)*
  - Direct presigned photo/menu upload URLs, photo attachment/deletion, Personal Lists CRUD, OpenAPI export -> regenerate `packages/api-client/`, full Postgres/PostGIS + Redis integration test suite.
- [x] **🛑 HUMAN CHECKPOINT 2** — [PR #2](https://github.com/edorguez/been-there/pull/2) passed CI and merged into `main`.

---

## Phase 3 — Onboarding, Interactive Map & Signature Mobile UI
**Branch:** `feat/phase-3-mobile-core`

- [x] **T3.1 — Expo Router, ExpoKit Pro Glass & Unistyles Theme Integration** *(Depends on: Checkpoint 2)*
  - In `apps/mobile`, authenticate the ExpoKit CLI locally, add Glass and Map, and verify the Explore demo runs on iOS and Android development builds. Check [Pro terms](https://expokit.in/terms) before publishing source in this public MIT repository. Keep credentials private and document reproducible CI setup.
  - Wrap Expo Router in `KitProvider` driven by Unistyles. Build tabs, modals, buttons, cards, chips, sheets, loading states and haptics with ExpoKit. Carry this system through onboarding, auth and all later screens.
  - Verify brand switching, English and Spanish labels, light/dark contrast, reduced transparency and Glass fallbacks on both platforms.
- [x] **T3.2 — Animated First-Launch Onboarding, Permissions & Clerk Auth** *(Depends on: T3.1)*
  - Multi-step animated onboarding slides -> contextual Location + iOS ATT permission step -> Clerk Login/Sign Up (Google, Apple, Email) -> persisted onboarding flag.
- [x] **T3.3 — ExpoKit Map → Explore, Photo Pins & Smooth Clustering** *(Depends on: T3.2)*
  - Adapt the [ExpoKit Pro Map → Explore](https://expokit.in/docs/components/map) example. Frame the GPS city or offer manual selection with Caracas as the default. Connect camera changes to T2.4 viewport search via the shared client.
  - Use `MapMarker` for animated photo pins with status, verdict and focus states. Use `MapClusters` for counts and tap-to-expand behavior.
  - Test denied GPS, rapid pans with out-of-order results, coordinate ordering, dense clusters, empty results and tile outages. Validate tile terms, cost and attribution.
- [x] **T3.4 — Frosted-Glass Bottom Sheet & Rich Place Detail Screen** *(Depends on: T3.3)*
  - Build the three-detent ExpoKit Glass sheet, swipeable cards and Place Detail view (photo carousel, price, verdict, hours, tags, menu, external links, visit log).
  - At each sheet height, tap a pin and verify its card appears. Swipe to another card and verify its pin stays visible above the sheet. Resize the sheet and confirm the same place stays selected.
- [x] **T3.5 — Multi-Filter Search, Unity LevelPlay Banner & Live EN/ES Switcher** *(Depends on: T3.4)*
  - Full filter sheet (Category, Activities, Custom Tags, Budget slider, Status, Open Now), Settings screen with live `es-419` / `en-US` toggle & Dark/Light mode, policy-compliant `AdBannerSlot` (Unity LevelPlay). Verify tile credits remain visible at all three sheet positions with and without ads.
  - Filter out the selected place and verify the pin and card selection clear together. Check that Glass controls, labels and tile credits remain legible over light and dark maps with reduced transparency on and off.
- [x] **🛑 HUMAN CHECKPOINT 3** — [PR #4](https://github.com/edorguez/been-there/pull/4) passed CI and merged into `main`.

---

## Phase 4 — Smart Place Capture & "Tonight Mode"
**Branch:** `feat/phase-4-smart-capture`

- [x] **T4.1 — 5-Second GPS "I'm Here" & Manual Place Create/Edit Flow** *(Depends on: Checkpoint 3)*
  - One-tap GPS pin drop, picker using the T3.3 ExpoKit map, photo gallery/camera upload via presigned R2/MinIO URL, custom tag creation inline.
- [x] **T4.2 — Google Maps Search & OS Share Sheet Auto-Fill** *(Depends on: T4.1)*
  - Backend Google Places API (New) proxy with Redis caching (minimizing API cost), share-link URL resolver, fallback Google photo import, mobile search-to-prefill & Share Sheet deep link.
- [x] **T4.3 — AI Instagram Screenshot & Menu Parser (Gemini Vision)** *(Depends on: T4.1)*
  - River async background job calling Gemini Flash Vision on uploaded IG/menu screenshot -> returns structured place draft (name, zona, hours, activities, avg USD price) for 1-tap user confirmation.
- [x] **T4.4 — "Tonight Mode", Animated "Pick for Us" Roulette & Personal Lists** *(Depends on: T4.1)*
  - Quick mood filter mode dimming non-matching map pins, tactile haptic roulette card reveal, and full Personal Lists / Collections UI.
- [x] **🛑 HUMAN CHECKPOINT 4** — [PR #5](https://github.com/edorguez/been-there/pull/5) passed CI and merged into `main`.

---

## Phase 5 — Offline Resilience, Store Assets & Production Launch
**Branch:** `feat/phase-5-launch`

- [x] **T5.1 — Offline MMKV Query Persistence, Optimistic Updates & UI Polish** *(Depends on: Checkpoint 4)*
  - Instant offline startup with cached pins/places, optimistic favorite/status toggles, empty/error states, accessibility & 60fps animation audit.
  - Test Explore with tile requests blocked, then with the device offline. Verify the sheet still opens matching places, identifies cached results and shows a clear empty state when no data is available.
- [ ] **T5.2 — App Logo/Icon & App Store / Google Play Screenshots** *(Depends on: T5.1)*
  - Generate brand icon/adaptive icon (`logo-design` skill) and exportable iOS & Android store screenshots (`app-store-screenshots` skill) + EAS production build profiles.
- [ ] **T5.3 — E2E Verification & Production Hetzner VPS Deployment Stack** *(Depends on: T5.2)*
  - Production `docker-compose.prod.yml`, `Caddyfile` (auto HTTPS), automated daily Postgres -> Cloudflare R2 backup script, GitHub Actions release build, and Hetzner deployment runbook (`deployment-ops` skill).
- [ ] **🛑 HUMAN CHECKPOINT 5:** Open Checkpoint 5 PR, confirm CI passes, final launch sign-off!
