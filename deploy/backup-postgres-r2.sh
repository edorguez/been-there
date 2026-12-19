#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL + PostGIS backup to private Cloudflare R2 bucket.
# Required env vars: R2_ENDPOINT, R2_BACKUP_BUCKET, POSTGRES_USER, POSTGRES_DB, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.

BACKUP_DIR="${BACKUP_DIR:-/tmp/beenthere-backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/beenthere-${TIMESTAMP}.dump"
COMPOSE_FILE="${COMPOSE_FILE:-/opt/been-there/deploy/docker-compose.prod.yml}"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Dumping Postgres (${POSTGRES_DB:-beenthere})..."
docker compose -f "${COMPOSE_FILE}" exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-beenthere}" -d "${POSTGRES_DB:-beenthere}" --format=custom \
  > "${DUMP_FILE}"

echo "[backup] Uploading ${DUMP_FILE} to Cloudflare R2..."
aws s3 cp "${DUMP_FILE}" "s3://${R2_BACKUP_BUCKET}/postgres/$(basename "${DUMP_FILE}")" \
  --endpoint-url "${R2_ENDPOINT}"

rm -f "${DUMP_FILE}"

echo "[backup] Pruning local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name 'beenthere-*.dump' -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] Completed successfully at ${TIMESTAMP}."
