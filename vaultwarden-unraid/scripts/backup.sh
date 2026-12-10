#!/bin/bash
# Vaultwarden-Backup für das Unraid-Plugin "User Scripts".
# Stoppt Vaultwarden kurz (wenige Sekunden), damit die SQLite-Datenbank
# konsistent gesichert wird, packt /data als tar.gz und löscht alte Sicherungen.
#
# Empfohlener Zeitplan in User Scripts: "Custom" -> 0 3 * * *  (täglich 03:00)

set -euo pipefail

APPDATA="/mnt/user/appdata/vaultwarden"
BACKUP_DIR="/mnt/user/backups/vaultwarden"
CONTAINER="vaultwarden"
KEEP_DAYS=30

timestamp="$(date +%Y-%m-%d_%H%M)"
archive="${BACKUP_DIR}/vaultwarden_${timestamp}.tar.gz"

mkdir -p "${BACKUP_DIR}"

was_running=false
if [ "$(docker inspect -f '{{.State.Running}}' "${CONTAINER}" 2>/dev/null)" = "true" ]; then
  was_running=true
  docker stop "${CONTAINER}" >/dev/null
fi

# Container in jedem Fall wieder starten, auch wenn tar fehlschlägt
restart_container() {
  if [ "${was_running}" = true ]; then
    docker start "${CONTAINER}" >/dev/null
  fi
}
trap restart_container EXIT

tar -czf "${archive}" -C "${APPDATA}" data

restart_container
trap - EXIT

find "${BACKUP_DIR}" -name 'vaultwarden_*.tar.gz' -type f -mtime +"${KEEP_DAYS}" -delete

echo "Backup erstellt: ${archive} ($(du -h "${archive}" | cut -f1))"
