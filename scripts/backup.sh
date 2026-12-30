#!/usr/bin/env bash
# Резервная копия базы и загруженных файлов. Запускайте по cron не реже раза в сутки.
#   DATABASE_URL=... STORAGE_DIR=/var/lib/autoreport/uploads ./scripts/backup.sh /var/backups/autoreport
# Копии содержат персональные данные: храните их в Казахстане, с ограниченным доступом,
# на отдельном сервере, и периодически проверяйте восстановление (docs/DEPLOYMENT.md).
set -euo pipefail
umask 077

: "${DATABASE_URL:?Задайте DATABASE_URL}"
: "${STORAGE_DIR:?Задайте STORAGE_DIR}"
dest="${1:?Укажите папку для копий}"
keep_days="${KEEP_DAYS:-14}"
stamp="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$dest"
pg_dump --format=custom --no-owner --file="$dest/db-$stamp.dump.part" "$DATABASE_URL"
mv "$dest/db-$stamp.dump.part" "$dest/db-$stamp.dump"
tar -czf "$dest/files-$stamp.tar.gz.part" -C "$STORAGE_DIR" .
mv "$dest/files-$stamp.tar.gz.part" "$dest/files-$stamp.tar.gz"
find "$dest" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'files-*.tar.gz' \) -mtime +"$keep_days" -delete
echo "Копия готова: $dest/db-$stamp.dump и files-$stamp.tar.gz"
