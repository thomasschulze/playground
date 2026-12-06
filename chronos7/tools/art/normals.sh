#!/usr/bin/env bash
# Generates normal maps with Laigter (CLI, headless) for every height map given.
#   tools/art/normals.sh path/to/height1.png [height2.png ...]
# Writes <name>_n.png next to each input. Uses QT_QPA_PLATFORM=offscreen so no display is needed.
# Override the binary with LAIGTER=/path/to/laigter; an optional preset with LAIGTER_PRESET=file.
set -euo pipefail
LAIGTER="${LAIGTER:-/opt/tools/laigter/laigter}"
if [[ ! -x "$LAIGTER" ]]; then
  echo "Laigter nicht gefunden: $LAIGTER" >&2
  exit 2
fi
args=(--no-gui --normal)
if [[ -n "${LAIGTER_PRESET:-}" ]]; then args+=(--preset "$LAIGTER_PRESET"); fi
for f in "$@"; do
  QT_QPA_PLATFORM=offscreen XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-root}" \
    "$LAIGTER" "${args[@]}" --diffuse "$f" >/dev/null 2>&1 || { echo "Laigter-Fehler bei $f" >&2; exit 1; }
done
