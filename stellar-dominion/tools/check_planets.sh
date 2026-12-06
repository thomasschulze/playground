#!/usr/bin/env bash
# Prüft den Planeten-Shader gegen die JS-Referenzbilder (tests/golden/planets). Braucht xvfb + OpenGL (kein --headless).
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
for b in desert ice jungle moon lava toxic ashen; do
  out=$(xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --rendering-driver opengl3 -- --shot=planet --biome="$b" 2>&1 | grep -E "^Planet" || true)
  echo "$out"
  case "$out" in *"(100.00 % exakt)"*) ;; *) fail=1 ;; esac
done
exit $fail
