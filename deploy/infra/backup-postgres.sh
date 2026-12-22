#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script for XPL Explorer Indexer.
# NOTE: PostgreSQL is non-authoritative; backups speed recovery, while full replay from chain RPC remains the fallback.

BACKUP_DIR="${BACKUP_DIR:-/var/backups/xpl-postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DATABASE_URL="${DATABASE_URL:?DATABASE_URL is required}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "${BACKUP_DIR}"
OUT="${BACKUP_DIR}/xpl_explorer_${STAMP}.sql.gz"
pg_dump "${DATABASE_URL}" | gzip > "${OUT}"
chmod 600 "${OUT}"
find "${BACKUP_DIR}" -name 'xpl_explorer_*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete
echo "Backup written: ${OUT}"
