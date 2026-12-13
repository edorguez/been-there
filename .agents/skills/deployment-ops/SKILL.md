---
name: deployment-ops
description: >-
  Guides low-cost (~$4.50/mo) production deployment of been-there on a Hetzner Cloud US-East
  VPS using Docker Compose, Caddy automatic HTTPS, PostgreSQL+PostGIS daily backups to
  Cloudflare R2, and health verification. Use during Phase 5 deployment and ops tasks.
---

# Low-Cost Production Deployment Runbook (`been-there`)

Target architecture: **1 Hetzner Cloud VPS (US-East Ashburn)** + **Docker Compose** + **Caddy TLS** + **Cloudflare R2** (~$4.50/month total).

## Production Stack (`deploy/`)
- `caddy`: Automatic Let's Encrypt HTTPS, HTTP/2 & HTTP/3, compression, security headers, reverse proxy to `api:8080`.
- `api`: Multi-stage compiled Go binary (minimal Alpine/distroless image, non-root user, embedded River worker).
- `postgres`: `postgis/postgis:17-3.5-alpine` on persistent named volume (bound to internal Docker network only — never exposed publicly).
- `redis`: `redis:7-alpine` with `maxmemory` cap and `allkeys-lru` policy (internal network only).

## Mandatory Safety & Backup Procedures
1. **Automated Daily Postgres Backups:** Cron/systemd timer running `pg_dump --format=custom` -> compressed & uploaded via S3 CLI to a private **Cloudflare R2** backup bucket with 14-day retention.
2. **Firewall Hardening:** UFW allowing only ports `22` (SSH key-only), `80`, and `443`.
3. **Zero-Secrets-in-Git:** Production `.env` lives strictly on the VPS (`chmod 600`); verify via `.gitignore`.
4. **Rollout & Verification:**
   - Pull/build immutable container image -> run `goose up` migrations -> restart `api` -> verify `GET https://api.<domain>/v1/health` returns `200 OK` with `postgres: ok` and `redis: ok`.
   - Test backup restore quarterly on a staging container.
