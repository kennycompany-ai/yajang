#!/usr/bin/env bash
# Dev DB backup (local only, no encryption)

set -euo pipefail

cd "$(dirname "$0")/.."

# Load project config from .env
if [ -f .env ]; then
  export $(grep -E '^PROJECT_NAME=' .env | xargs)
fi

CONTAINER="${PROJECT_NAME:?PROJECT_NAME not set in .env}-db"
DB_USER="${PROJECT_NAME}"
DB_NAME="${PROJECT_NAME}_db"

RETAIN_DAYS=14
while [ $# -gt 0 ]; do
  case "$1" in
    --retain) RETAIN_DAYS="$2"; shift 2 ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

BACKUP_DIR="./backups"
TS=$(date +%Y%m%d-%H%M%S)
OUT="${BACKUP_DIR}/${DB_NAME}-${TS}.sql.gz"

mkdir -p "$BACKUP_DIR"

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
  echo "[$(date -Iseconds)] ${CONTAINER} container not running — skipping"
  exit 1
fi

echo "[$(date -Iseconds)] Backup start -> $OUT"
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --clean --if-exists \
  | gzip -9 > "$OUT"

SIZE=$(du -h "$OUT" | cut -f1)
echo "[$(date -Iseconds)] Backup complete ($SIZE)"

# Retention
DELETED=$(find "$BACKUP_DIR" -name "${DB_NAME}-*.sql.gz" -type f -mtime "+$RETAIN_DAYS" -print -delete | wc -l)
if [ "$DELETED" -gt 0 ]; then
  echo "[$(date -Iseconds)] Retention: deleted $DELETED files older than ${RETAIN_DAYS} days"
fi

TOTAL=$(find "$BACKUP_DIR" -name "${DB_NAME}-*.sql.gz" -type f | wc -l)
echo "[$(date -Iseconds)] Currently stored: ${TOTAL} files"
