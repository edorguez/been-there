---
description: Core Spec-Driven Development (SDD), architecture, and shipping rules for the been-there monorepo.
---

# been-there — Agent Workspace Rules

You are working on **`been-there`**, a monorepo following strict **Spec-Driven Development (SDD)**.

## 1. Mandatory SDD Execution Loop (1 Task at a Time)

Never work on multiple tasks simultaneously. For every task in `docs/TASKS.md`, load the `sdd-lifecycle` skill and follow all 6 stages in order:

```text
DEFINE -> PLAN -> BUILD -> VERIFY -> REVIEW -> SHIP
```

1. **DEFINE:** Confirm task scope, dependencies, business rules, and acceptance criteria against `docs/SPEC.md` and `docs/TASKS.md`.
2. **PLAN:** Identify exact files to create/modify and test cases required to prove completion.
3. **BUILD:** Implement following best practices, strict typing, and scoped rules (`backend/AGENTS.md` / `apps/mobile/AGENTS.md`).
4. **VERIFY:** Run builds, linters, typechecks, and unit/integration tests. Zero skipped tests, zero broken builds.
5. **REVIEW:** Run an independent QA review using the `code-reviewer` skill. Fix **all** `Critical`, `High`, and actionable `Normal`/`Low` findings before committing.
6. **SHIP:** Commit cleanly on the current phase branch (`feat/phase-<N>-<slug>`). At the end of each **Phase**, open **1 Checkpoint PR** to `main`, wait for GitHub Actions CI (`gh pr checks --watch`), fix any CI failure automatically until green, and **STOP for Human Review**.

## 2. Branch, Commit & PR Conventions

- **Phase Branch Naming:** `feat/phase-<N>-<short-kebab-slug>` (or `fix/<slug>`, `chore/<slug>` for standalone fixes).
- **Commits:** Conventional Commits (`feat(backend): ...`, `feat(mobile): ...`, `test(geo): ...`, `chore(ci): ...`), 1 logical commit per SDD task.
- **Checkpoint PR Summary:** Must be **scannable, concise, and well-formatted with emojis** (no walls of text):
  - `## 🎯 Summary` (2–4 crisp bullets)
  - `## ✨ Key Changes` (grouped by Backend / Mobile / Infra / Docs)
  - `## 📂 Files Touched` (compact table or grouped list)
  - `## ✅ Verification` (commands run + CI status)
  - `## 👀 Human Checkpoint Notes` (specific items for the reviewer to verify)

## 3. Architecture Invariants (Do Not Violate)

- **Backend (`backend/`):** Go Modular Monolith (Clean/Hexagonal + pragmatic DDD), `chi` + `Huma v2` (OpenAPI 3.1 source of truth), **PostgreSQL + PostGIS + `pg_trgm`**, **SQLC** (never use an ORM), **goose** migrations, **Redis** cache, **River** async jobs, **Clerk** auth (no Resend), S3 interface (**RustFS** local / **Cloudflare R2** prod). No MongoDB, no Kafka, no microservices.
- **Mobile (`apps/mobile/`):** Expo (Dev Builds) + React Native New Arch + Expo Router + TypeScript strict + ExpoKit Pro (primary UI kit, Glass surfaces, Map → Explore) + **`react-native-unistyles` v3** with colocated `*.styles.ts` files (never TailwindCSS, never `.scss`).
- **Single-Variable Brand Palette:** Never hardcode brand accent hex colors in components or styles. Always read semantic tokens from the Unistyles theme derived from `ACTIVE_BRAND_PRESET` in `apps/mobile/src/theme/brandPalette.ts`.
- **Shared Contract (`packages/api-client/`):** Always regenerate TypeScript types from `backend/cmd/openapi` whenever any HTTP endpoint or schema changes.
- **Bilingual i18n:** Zero hardcoded user-facing copy in mobile UI — every string lives in `en-US` and `es-419` locale files.
- **Cost Discipline:** Keep production infrastructure within ~$4.50/mo (Hetzner US-East VPS + Docker Compose + Caddy + Cloudflare R2 + free tiers of Clerk/Maps/GitHub Actions).
