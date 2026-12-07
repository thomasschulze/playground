#!/usr/bin/env bash
# Build teacherbuster.prg (needs: python3 + Pillow (optional, previews), acme)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
python3 tools/gen_assets.py
python3 tools/preprocess.py src build/src
acme -f cbm -I build/src -I build -o build/teacherbuster.prg build/src/main.asm
ls -l build/teacherbuster.prg
