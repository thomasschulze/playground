#!/usr/bin/env bash
# Teacher Buster - start script (Linux/macOS). Uses a system VICE (x64sc or x64).
# Extra arguments are passed to VICE, e.g. ./start.sh -fullscreen
here="$(cd "$(dirname "$0")" && pwd)"
for emu in x64sc x64 /Applications/VICE/x64sc.app/Contents/MacOS/x64sc; do
  if command -v "$emu" >/dev/null 2>&1 || [ -x "$emu" ]; then
    exec "$emu" -default -autostartprgmode 1 -autostart "$here/teacherbuster.prg" "$@"
  fi
done
echo "VICE (x64sc) not found. Install it (e.g. 'sudo apt install vice') or use the Windows bundle in vice/." >&2
exit 1
