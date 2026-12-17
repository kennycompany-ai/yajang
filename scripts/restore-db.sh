#!/usr/bin/env bash
# Dev DB restore

set -euo pipefail

cd "$(dirname "$0")/.."

# Load project config from .env
if [ -f .env ]; then
  export $(grep -E '^PROJECT_NAME=' .env | xargs)
fi

CONTAINER="${PROJECT_NAME:?PROJECT_NAME not set in .env}-db"
DB_USER="${PROJECT_NAME}"
DB_NAME="${PROJECT_NAME}_db"
BACKUP_DIR="./backups"

TARGET=""
SKIP_CONFIRM=0
while [ $# -gt 0 ]; do
  case "$1" in
    --list)
      echo "Available backups:"
      ls -lht "$BACKUP_DIR"/${DB_NAME}-*.sql.gz 2>/dev/null | awk '{printf "  %s  %s  %s\n", $9, $5, $6" "$7" "$8}'
      exit 0
      ;;
    --yes) SKIP_CONFIRM=1; shift ;;
    *) TARGET="$1"; shift ;;
  esac
done

# Default: most recent backup
if [ -z "$TARGET" ]; then
  TARGET=$(ls -t "$BACKUP_DIR"/${DB_NAME}-*.sql.gz 2>/dev/null | head -1)
  if [ -z "$TARGET" ]; then
    echo "No backup files found."
    exit 1
  fi
fi

if [ ! -f "$TARGET" ]; then
  echo "File not found: $TARGET"
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
  echo "${CONTAINER} container not running"
  exit 1
fi

echo "Restore target: $TARGET ($(du -h "$TARGET" | cut -f1))"
echo "  Current DB will be auto-backed up as ${DB_NAME}-pre-restore-{ts}.sql.gz"
if [ "$SKIP_CONFIRM" -eq 0 ]; then
  read -p "  Proceed? [y/N] " ans
  case "$ans" in [yY]*) ;; *) echo "Cancelled"; exit 0;; esac
fi

# 1. Pre-restore backup
TS=$(date +%Y%m%d-%H%M%S)
PRE="${BACKUP_DIR}/${DB_NAME}-pre-restore-${TS}.sql.gz"
echo "[1/2] Pre-restore backup -> $PRE"
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --clean --if-exists \
  | gzip -9 > "$PRE"

# 2. Restore
echo "[2/2] Running restore"
gunzip -c "$TARGET" | docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -q
echo "Restore complete"
echo "  To roll back: ./scripts/restore-db.sh $PRE"
