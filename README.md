# 📍 been-there

> **Your personal city radar — never forget a spot you've loved or a place you want to try.**

`been-there` is a design-forward, personal city-discovery mobile app (iOS & Android) inspired by the tactile polish of **Apple Maps** and the visual richness of **Airbnb**. Built to solve the classic *"where are we going tonight?"* dilemma (starting in Caracas, built for anywhere in the world).

## ✨ Highlights

- 🗺️ **City-Aware Interactive Map:** Centers automatically on your current city via GPS, displaying Airbnb-style photo pins that smoothly collapse into animated cluster bubbles as you zoom out.
- 🏷️ **3-Layer Taxonomy + Custom Tags:** Filter by primary category (*Bar, Nightclub, Restaurant, Cinema...*), multi-select activities (*Pool, Bowling, Burgers, Live Music...*), practical attributes (*Valet, Open Late, Reservation*), and your own custom tags.
- ⚡ **Zero-Friction Place Capture:** Log via 5-second GPS *"I'm Here"*, Google Maps search / Share Sheet link, AI Instagram screenshot/menu extraction (Gemini Vision), or manual entry.
- 🎲 **"Tonight Mode":** Filter by mood, budget (`$/person`), and open status — or spin **"Pick for Us"** with haptic feedback.
- 🎨 **One-Variable Theme Switching:** Warm editorial terracotta/amber by default (Light & Dark modes), designed so changing **one variable** (`ACTIVE_BRAND_PRESET`) re-themes the entire app instantly.
- 🌍 **Bilingual:** Live switching between **Spanish (LATAM `es-419`)** and **English (US `en-US`)**.

## 🏗️ Monorepo Structure

```text
been-there/
├── apps/
│   └── mobile/          # Expo (Dev Builds) + React Native + Unistyles v3 (Phase 3 adds ExpoKit Pro Glass and Map → Explore)
├── backend/             # Go Modular Monolith (chi + Huma v2 OpenAPI + SQLC + PostGIS + Redis)
├── packages/
│   └── api-client/      # Auto-generated TypeScript SDK from Go OpenAPI 3.1 (shared with future apps/web)
├── docs/
│   ├── SPEC.md          # Living product, UX, database & architecture specification
│   └── TASKS.md         # Ordered 5-phase Spec-Driven Development (SDD) task backlog
├── .agents/
│   └── skills/          # Antigravity SDD, Go, RN/Unistyles, QA, Logo, Screenshots & Deploy skills
├── docker-compose.yml   # Local PostgreSQL 17 + PostGIS, Redis & RustFS (S3)
└── Makefile             # Unified dev, test, lint & codegen commands
```

## 🚀 Quick Start

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Start local Postgres+PostGIS, Redis & RustFS (S3)
make up

# 3. Run backend tests & API
make backend-test
make backend-run

# 4. Install JS dependencies & run mobile checks
pnpm install
make mobile-test
```

## 📄 License

MIT © 2026 [EdoRguez](./LICENSE)
