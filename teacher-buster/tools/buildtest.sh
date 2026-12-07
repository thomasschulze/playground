#!/usr/bin/env bash
# usage: tools/buildtest.sh "<script spec>" <out.prg>
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/gen_assets.py >/dev/null
python3 tools/preprocess.py src build/src
python3 tools/mkscript.py "$1" build/test_script.inc
acme -DTEST=1 ${ACME_EXTRA:-} -f cbm -I build/src -I build -o "$2" build/src/main.asm
