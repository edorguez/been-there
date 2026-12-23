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
  - Verify the fixed palette, English and Spanish labels, light/dark contrast, reduced transparency and Glass fallbacks on both platforms.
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
- [x] **T5.2 — App Logo/Icon & App Store / Google Play Screenshots** *(Depends on: T5.1)*
  - Generate brand icon/adaptive icon (`logo-design` skill) and exportable iOS & Android store screenshots (`app-store-screenshots` skill) + EAS production build profiles.
- [x] **T5.3 — E2E Verification & Production Hetzner VPS Deployment Stack** *(Depends on: T5.2)*
  - Production `docker-compose.prod.yml`, `Caddyfile` (auto HTTPS), automated daily Postgres -> Cloudflare R2 backup script, GitHub Actions release build, and Hetzner deployment runbook (`deployment-ops` skill).
- [x] **🛑 HUMAN CHECKPOINT 5** — [PR #6](https://github.com/edorguez/been-there/pull/6) passed CI and merged into `main`.

---

### Mobile redesign follow-up to Checkpoint 5

- [x] **T5.4 — Mobile redesign and account controls** *(Depends on Checkpoint 5)*
  - Apply [approved mobile design](MOBILE-DESIGN.md) to onboarding, Explore, Settings and shared surfaces. Remove decorative backgrounds, preview controls, palette generation and replay logic throughout.
  - Verify the 18 bundled avatars, translations, preferences, API contract, deletion isolation and retry behavior. Keep native glass on navigation and floating controls.

## Phase 6 — Automated E2E Testing (Playwright), Hardening & Store Assets
**Branch:** `feat/phase-6-e2e-and-store-prep`

- [ ] **T6.1 — Playwright E2E Suite (Expo Web) & GitHub Actions CI Job** *(Depends on: Checkpoint 5)*
  - Configure Playwright against `apps/mobile` web export (`expo export --platform web`).
  - Cover core journeys: onboarding walkthrough -> preview/auth gate -> Explore map & city switch -> 3-detent sheet & filters -> Tonight Mode roulette -> Settings (`es-419` / `en-US`, Light/Dark, system Reduce Transparency, pixel avatar persistence, logout, deletion confirmation).
  - Add a free Ubuntu Playwright job to `.github/workflows/ci.yml` with trace/screenshot artifacts on failure.
- [ ] **T6.2 — SDK Hardening & Native Dev Build QA Pass** *(Depends on: T6.1)*
  - Migrate `@clerk/clerk-expo` -> `@clerk/expo` (removes deprecation warning).
  - Run iOS & Android Dev Builds (`npx expo run:ios` / `run:android`), verify native Liquid Glass, Android `BlurTargetView`, GPS/ATT prompts, camera/gallery upload, and offline airplane-mode persistence.
- [ ] **T6.3 — Final Store PNG Exports & EAS Builds** *(Depends on: T6.2)*
  - Rasterize `apps/mobile/assets/logo-master.svg` into final store PNGs (`icon.png`, Android adaptive foreground/background, splash, favicon).
  - Capture & export the 6-slide bilingual (`en-US` & `es-419`) App Store & Google Play screenshots + `1024×500` feature graphics.
  - Verify `eas build --profile preview` for iOS & Android.
- [ ] **🛑 HUMAN CHECKPOINT 6:** Open Checkpoint 6 PR, confirm CI (including Playwright) is green, pause for review & merge.

---

## Phase 7 — Production Launch (Hetzner VPS), Backups & Monitoring
**Branch:** `feat/phase-7-prod-launch`

- [ ] **T7.1 — Hetzner US-East VPS Provisioning & Caddy Auto-HTTPS** *(Depends on: Checkpoint 6)*
  - Provision Hetzner VPS (~$4.50/mo), harden UFW (`22/80/443`), configure DNS for `api.<domain>`, and deploy `deploy/docker-compose.prod.yml` with production `.env` (`CLERK_PEM_PUBLIC_KEY` RS256, Cloudflare R2, Google Places, Gemini).
  - Verify `GET https://api.<domain>/v1/health` returns `postgres: ok` and `redis: ok`.
- [ ] **T7.2 — Cloudflare R2 Backups & Restore Drill** *(Depends on: T7.1)*
  - Configure private R2 backup bucket with 14-day lifecycle rule, enable daily cron for `deploy/backup-postgres-r2.sh`, and run one verified `pg_restore` drill into a staging container.
- [ ] **T7.3 — Production Observability & Store Submission** *(Depends on: T7.2)*
  - Add free-tier uptime checks on `/v1/health` and mobile/API error tracking (e.g., Sentry free tier).
  - Ship `eas build --profile production` to **TestFlight** and **Google Play Internal Testing**, verify live production tile provider & Unity LevelPlay policy compliance, then promote to public release.
- [ ] **🛑 HUMAN CHECKPOINT 7:** Final production launch sign-off!

---

## Phase 8 — Web App (`apps/web/`) & Shared UI Reuse *(Post-Launch)*
**Branch:** `feat/phase-8-web-app`

- [ ] **T8.1 — `apps/web/` Scaffold & Shared Theme/API Integration** *(Depends on: Checkpoint 7)*
  - Extract reusable fixed brand tokens into a shared workspace package and wire `packages/api-client/` + Clerk web auth.
- [ ] **T8.2 — Web Map Explore, Lists & Cross-Browser Playwright E2E** *(Depends on: T8.1)*
  - Build web Explore map, filters, Place Detail, and Personal Lists using compatible Glass surfaces + CSS backdrop-blur fallbacks, verified across Chromium/WebKit/Firefox with Playwright.
- [ ] **🛑 HUMAN CHECKPOINT 8:** Open Checkpoint 8 PR, confirm CI passes, review & merge.
