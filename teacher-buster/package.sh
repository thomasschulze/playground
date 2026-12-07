#!/usr/bin/env bash
# Builds dist/TeacherBuster/ and dist/TeacherBuster-win64.zip
# Needs: acme, python3+Pillow, c1541 (VICE tools), x86_64-w64-mingw32-gcc, zip
# and the VICE SDL2 Windows build:  VICE_WIN=/path/to/SDL2VICE-3.10-win64 ./package.sh
set -euo pipefail
cd "$(dirname "$0")"
VICE_WIN=${VICE_WIN:-/tmp/dl/vice/SDL2VICE-3.10-win64}
OUT=dist/TeacherBuster
./build.sh >/dev/null
rm -rf dist; mkdir -p $OUT/vice

cp build/teacherbuster.prg $OUT/
c1541 -format "teacher buster,tb" d64 $OUT/teacherbuster.d64 -write build/teacherbuster.prg teacherbuster >/dev/null
cp package/start.bat package/start.sh package/README.txt $OUT/
x86_64-w64-mingw32-gcc -O2 -s -mwindows -o $OUT/TeacherBuster.exe package/launcher.c

# minimal VICE: only x64sc + the DLLs it (transitively) needs + C64/DRIVES data
deps(){ x86_64-w64-mingw32-objdump -p "$1" | awk '/DLL Name/{print $3}'; }
declare -A seen; q=(x64sc.exe)
cd "$VICE_WIN"
while [ ${#q[@]} -gt 0 ]; do
  f=${q[0]}; q=("${q[@]:1}")
  for d in $(deps "$f"); do [ -f "$d" ] && [ -z "${seen[$d]:-}" ] && { seen[$d]=1; q+=("$d"); }; done
done
cd - >/dev/null
for d in x64sc.exe "${!seen[@]}"; do cp "$VICE_WIN/$d" $OUT/vice/; done
cp -r "$VICE_WIN/C64" "$VICE_WIN/DRIVES" "$VICE_WIN/hotkeys" $OUT/vice/
cp "$VICE_WIN/COPYING" "$VICE_WIN/README" "$VICE_WIN/NEWS" $OUT/vice/ 2>/dev/null || true
cp -r src tools build.sh $OUT/ 2>/dev/null; rm -rf $OUT/tools/__pycache__ $OUT/src/__pycache__
(cd dist && zip -qr TeacherBuster-win64.zip TeacherBuster)
ls -la dist; du -sh $OUT
