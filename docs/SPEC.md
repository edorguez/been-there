# `been-there` — Living Product & Technical Specification

> **Status:** Active MVP Specification (Locked)
> **License:** MIT
> **Target Scale (MVP):** 1,000+ active users at minimum operational cost (~$4.50/month)

---

## 1. Core Problem & Product Vision

When deciding where to hang out with friends (e.g., bars, nightclubs, restaurants, cinemas, pool halls, karting, live music in Caracas), Google Maps surfaces hundreds of irrelevant venues and makes it hard to remember which spots you actually loved — or which places you saw on Instagram last week and wanted to try.

**`been-there`** is a **personal-only city radar** where every user maintains their own curated, map-first catalog of:
- **`Been There`** — spots they have visited, with a personal verdict (`must_return` 🔥 / `solid` 👍 / `skip` 👎), notes, photos, and average spend.
- **`Want to Go`** — bucket-list places saved in seconds before they are forgotten.
- **`Favorite`** — quick-access highlight flag on top spots.

---

## 2. User Experience & Functional Requirements

### 2.1 First-Launch Onboarding & Permissions
1. **Animated Walkthrough (First Launch Only):** three animated SVG slides with a reduced-motion fallback with custom visuals and concise summaries explaining:
   - Your personal city map (photo pins + clusters)
   - Zero-friction saving (Google Maps, GPS, Instagram screenshots)
   - Smart filtering & "Tonight Mode"
2. **Contextual Permissions Step** (also reached via Skip)
   - **Location (Foreground GPS):** Explains why GPS is needed to center on the user's current city. If denied, gracefully falls back to manual city selection (defaulting to Caracas).
   - **iOS App Tracking Transparency (ATT):** Requested politely on iOS for Unity LevelPlay ad compliance.
3. **Authentication Gate:** Transitions smoothly into **Clerk** Sign In / Sign Up (**Google OAuth**, **Sign in with Apple** [mandatory for iOS App Store], and **Email + Password**). Account is mandatory.

### 2.2 City-Aware Interactive Map (ExpoKit Pro Map → Explore)
- **Auto City Framing:** On open, uses GPS to identify the user's current city and frame the map there. Users can pan/zoom to any city worldwide at any time.
- **Map implementation** — Build on [ExpoKit Pro Map → Explore](https://expokit.in/docs/components/map). Adapt the Explore example from the Code tab using `MapView`, `MapMarker` and `MapClusters`. Explore names the example, not a `variant` prop. Reuse this map for place picking. Google Places and shared Google Maps links remain capture inputs.
- **Viewport search** — Convert the settled camera (`onCameraChange`, center in longitude/latitude order), zoom and layout to geographic bounds for the Phase 2 search API. Ignore stale responses. Keep manual city selection available if GPS fails or permission is denied.
- **Tiles** — Verify production usage rights, attribution and cost for the selected raster tiles before rollout. Keep provider credits visible at every sheet position and show a usable results list if tiles fail.
- **Dynamic Photo Pins & Clustering:**
  - Zoomed in / low pin density -> Airbnb-style rounded **photo cards** on the map with distinct styling for `Been There` vs. `Want to Go` and verdict badge.
  - Zoomed out / high pin density -> smooth animated **cluster bubbles** showing count, expanding cleanly on tap.
- **Frosted-Glass Bottom Sheet:** Three-detent draggable sheet with an ExpoKit Glass surface displaying matching places in a swipeable card list synchronized with map pins + subtle haptic feedback (`expo-haptics`).
- **Pin and card selection** — Tapping a pin brings its card into view. Swiping to a card highlights its pin and keeps it above the sheet. Changing the sheet height preserves the selection. If a filter removes the selected place, clear both highlights.
- **Offline discovery** — When tiles fail, keep matching places available in the sheet. If only cached results are available, identify them as cached and keep place details accessible.

### 2.3 Three-Layer Taxonomy + Custom User Tags
Every place supports rich multi-dimensional filtering (solving *"a nightclub that also has pool and burgers"*):
1. **Primary Category** *(exactly 1 per place)*: `bar`, `nightclub`, `restaurant`, `fast_food`, `cafe`, `cinema`, `entertainment`, `live_music`, `outdoors`, `other`.
2. **Activities & Offerings** *(multi-select, curated EN/ES + user-extensible)*: `pool`, `bowling`, `karting`, `burgers`, `sushi`, `pizza`, `craft_beer`, `cocktails`, `live_music`, `karaoke`, `rooftop`, `arcade`, `board_games`, `dancing`, etc.
3. **Practical Attributes** *(multi-select)*: `valet_parking`, `reservation_required`, `cover_charge`, `open_late`, `good_for_groups`, `date_spot`, `outdoor_seating`, `pet_friendly`, `wifi`.
4. **Custom User Tags:** Users can create unlimited personal tags (e.g., *"Las Mercedes Crew"*, *"Cheap Beers"*, *"Quiet Work"*) and filter by them alongside built-in tags.

### 2.4 Place Data Model
- **Must-Have Fields:**
  - `name`, `status` (`been_there` | `want_to_go`), `is_favorite`
  - `location` (PostGIS `GEOGRAPHY(POINT, 4326)`), `city`, `neighborhood` (*zona*), `address`
  - `primary_category`, `tags` (built-in + custom)
  - `price_tier` (`1`–`4`, displayed as `$`–`$$$$`) & `avg_price_per_person` (numeric, currency default `USD`)
  - `verdict` (`must_return` | `solid` | `skip` | `null`), `notes`, `visit_count`, `last_visited_at`
- **Nice-to-Have Fields (Schema-ready in Phase 2, UX in Phases 3–4):**
  - `photos[]` — auto-imported from Google Maps if user doesn't upload + optional direct user photo upload (RustFS S3 locally / Cloudflare R2 in production)
  - `opening_hours` (`JSONB`, powering live *"Open Now"* / *"Closes soon"* badges)
  - `menu_url` & `menu_photos[]`
  - `external_links` (`JSONB`: `google_maps_url`, `instagram_handle`, `whatsapp`, `phone`, `website`)

### 2.5 Smart Place Capture Flows
1. **Google Maps Search & OS Share Link:** Search via Google Places API (New) or share a Google Maps link into `been-there` to auto-populate name, coordinates, address, hours, phone, and fallback photos.
2. **5-Second GPS "I'm Here Right Now":** One-tap capture at the user's current coordinates with quick photo + category/tag chips.
3. **AI Instagram Screenshot / Menu Parser (Gemini Flash Vision):** Upload or share a screenshot of an Instagram profile or menu -> async Go worker extracts structured draft (name, zona, hours, activities, avg USD price, menu highlights) for 1-tap user confirmation.
4. **Manual Entry:** Fast, clean fallback form with interactive map pin picker.

### 2.6 "Tonight Mode" & Curated Lists
- **Quick Mood Filter Bar:** Instant toggles for `Open Now`, `Status`, `Category`, `Activities/Tags`, `Max Budget ($/pp)`, and `Zona`.
- **"Pick for Us" Roulette:** Animated card-shuffle / spin reveal with haptic ticks selecting from currently filtered spots.
- **Personal Lists / Collections:** Group places into named collections (e.g., *Date Night*, *Rainy Day*, *Friday Plans*).

### 2.7 Monetization (Unity LevelPlay Banners)
- Integrated via `unity-levelplay-mediation` in Expo Development Builds.
- **Banner-only** for MVP, rendered through a single reusable `AdBannerSlot` component:
  - Gracefully collapses when offline or on no-fill (zero blank gaps).
  - Strictly placed outside tile provider attribution zones to comply with Maps & Ad network policies.
  - Compliant with iOS ATT (`expo-tracking-transparency`), `SKAdNetworkItems`, Apple Privacy Manifest, and Android `AD_ID`.

### 2.8 Internationalization (i18n)
- Full support for **Spanish (LATAM `es-419`)** and **English (US `en-US`)**.
- Auto-detects device locale on first launch (`expo-localization`) with an instant in-app language switcher stored in user preferences.

---

### 2.9 Profile and account
- Settings shows a circular profile with 18 bundled ExpoKit pixel avatars, light or dark appearance, language, log out and confirmed account deletion. No avatar uploads, design controls or onboarding replay.
- Authenticated `DELETE /v1/me` removes owned database data and accepts durable Clerk and media cleanup with HTTP 202. See [mobile design and deletion operations](MOBILE-DESIGN.md).

## 3. Design System and Brand Theme

- **ExpoKit Pro first** — Start every screen, navigation element and control with [ExpoKit](https://expokit.in). Adapt its local TypeScript components and compose missing patterns from kit primitives. Feed `KitProvider` from the existing Unistyles theme so color mode and brand stay in sync. Keep colocated styles and bilingual labels throughout.
- **Apple-inspired Liquid Glass** — Use ExpoKit Glass for tabs, floating controls and sheet shells. Keep photography crisp and text legible over busy maps. Use native Liquid Glass where supported, Android blur via `GlassProvider` and `GlassBackdrop` where available, and frosted or opaque surfaces when blur is unavailable or transparency is reduced. Support light and dark modes.
- **Fixed palette and opaque surfaces** — Use the single `ACTIVE_BRAND_PRESET` in `apps/mobile/src/theme/brandPalette.ts`. Apply semantic tokens to a solid neutral canvas, opaque cards, dialogs and toasts. Use deep blue for primary light-mode actions, cyan for highlights, and pink sparingly.
- **Motion Craft:** `react-native-reanimated` springs, shared-element-style transitions, gesture-driven bottom sheets, skeleton shimmers, and calibrated `expo-haptics` on key interactions.

---

## 4. System Architecture & Tech Stack

### 4.1 Monorepo Layout (Web-Ready)
- `apps/mobile/` — Expo (Dev Builds / Prebuild), React Native New Architecture, Expo Router, TypeScript strict, `react-native-unistyles` v3 (`*.styles.ts`), TanStack Query v5 + MMKV persistence, Zustand, `i18next`, ExpoKit Pro Glass and Map → Explore, Unity LevelPlay.
- `apps/web/` *(future)* — Apply the same ExpoKit Glass design with web backdrop blur and a readable opaque fallback. Reuse compatible kit components. Plugs directly into `packages/api-client/` and Clerk auth.
- `backend/` — Go Modular Monolith (Clean/Hexagonal + lightweight DDD):
  - `cmd/api/` — HTTP server (`chi` + `Huma v2` OpenAPI 3.1).
  - `cmd/openapi/` — Exports deterministic OpenAPI 3.1 schema to `packages/api-client/openapi.json`.
  - `internal/platform/` — Config, PostgreSQL (`pgxpool`), Redis, S3 storage (RustFS/R2), Clerk JWT verifier, River worker, structured `slog` logging.
  - `internal/modules/` — Domain-isolated vertical modules (`health`, `users`, `places`, `tags`, `lists`, `media`, `enrichment`).
  - `migrations/` — SQL migrations managed by `goose`.
  - `sqlc.yaml` — Type-safe SQL codegen via `sqlc` (zero ORM).
- `packages/api-client/` — Auto-generated TypeScript types & typed `openapi-fetch` client shared across mobile and future web.

### 4.2 Production Infrastructure (~$4.50/month)
- **Compute & Data:** Single **Hetzner Cloud VPS (US-East Ashburn)** running Docker Compose:
  - `caddy` (automatic Let's Encrypt HTTPS + gzip/zstd)
  - `api` (Go modular monolith binary + embedded River background worker)
  - `postgres` (`postgis/postgis:17-3.5-alpine` with daily automated `pg_dump` backups to Cloudflare R2)
  - `redis` (`redis:7-alpine` for caching & rate limiting)
- **Object Storage:** **Cloudflare R2** (10GB free, $0 egress) in production; **RustFS** (Apache 2.0 S3-compatible) in local Docker Compose.
- **Auth:** **Clerk** free tier (up to 10,000 MAU).
- **CI/CD:** **GitHub Actions** (free for public MIT repos).
