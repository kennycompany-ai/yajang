#!/bin/bash
set -e

# rclone R2 config from environment variables
mkdir -p /root/.config/rclone
cat > /root/.config/rclone/rclone.conf <<EOF
[r2]
type = s3
provider = Cloudflare
access_key_id = ${R2_ACCESS_KEY_ID:-}
secret_access_key = ${R2_SECRET_ACCESS_KEY:-}
endpoint = ${R2_ENDPOINT:-}
acl = private
no_check_bucket = true
EOF

mkdir -p /var/log/backup

# Cron schedule (default: daily 03:00)
BACKUP_CRON="${BACKUP_CRON:-0 3 * * *}"
echo "${BACKUP_CRON} /scripts/backup-db.sh >> /var/log/backup/db.log 2>&1" | crontab -

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup container started"
echo "  Schedule : ${BACKUP_CRON}"
echo "  Retain   : ${BACKUP_RETAIN_DAYS:-30} days"
echo "  Encrypt  : $([ -n "$BACKUP_ENCRYPTION_KEY" ] && echo 'ON (age)' || echo 'OFF')"

exec crond -f -l 2
