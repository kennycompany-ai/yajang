#!/bin/bash
set -euo pipefail

DATE=$(date +%F_%H%M%S)
BUCKET="${R2_BUCKET:?R2_BUCKET is required}"
RETAIN_DAYS="${BACKUP_RETAIN_DAYS:-30}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

log "DB backup start — ${DB_NAME}"

# 1. Dump + compress
DUMP="/tmp/${DB_NAME}-${DATE}.sql.gz"
pg_dump -h "${DB_HOST}" -U "${DB_USER}" "${DB_NAME}" --no-owner --clean --if-exists \
  | gzip -9 > "$DUMP"

# 2. Verify gzip integrity
if ! gzip -t "$DUMP" 2>/dev/null; then
  log "ERROR: dump file corrupted — aborting"
  rm -f "$DUMP"
  exit 1
fi

SIZE=$(du -h "$DUMP" | cut -f1)
log "Dump complete (${SIZE})"

# 3. Encrypt (if BACKUP_ENCRYPTION_KEY is set) + upload to R2
if [ -n "${BACKUP_ENCRYPTION_KEY:-}" ]; then
  ENC_FILE="${DUMP}.age"
  age -e -p <<< "$BACKUP_ENCRYPTION_KEY" < "$DUMP" > "$ENC_FILE"
  rm -f "$DUMP"
  UPLOAD_FILE="$ENC_FILE"
  R2_PATH="r2:${BUCKET}/db/${DB_NAME}/${DB_NAME}-${DATE}.sql.gz.age"
  log "Encrypted with age"
else
  UPLOAD_FILE="$DUMP"
  R2_PATH="r2:${BUCKET}/db/${DB_NAME}/${DB_NAME}-${DATE}.sql.gz"
fi

rclone copy "$UPLOAD_FILE" "$(dirname "$R2_PATH")/"
log "Uploaded to ${R2_PATH}"
rm -f "$UPLOAD_FILE"

# 4. Retention — delete old backups from R2
DELETED=$(rclone delete "r2:${BUCKET}/db/${DB_NAME}/" --min-age "${RETAIN_DAYS}d" -v 2>&1 | grep -c "Deleted" || true)
if [ "$DELETED" -gt 0 ]; then
  log "Retention: deleted ${DELETED} files older than ${RETAIN_DAYS} days"
fi

log "DB backup complete — ${DB_NAME}"
