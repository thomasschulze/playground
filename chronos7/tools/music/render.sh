#!/usr/bin/env bash
# Rendert die LMMS-Projekte headless nach assets/audio/ (OGG) und erzeugt die Soundeffekte.
#   tools/music/render.sh            # compose.py → .mmp → .ogg, dann sfx.py
#   tools/music/render.sh --no-compose   # handbearbeitete .mmp nicht überschreiben
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
MUSIC="$ROOT/assets/audio/music"
SFX="$ROOT/assets/audio/sfx"
mkdir -p "$MUSIC" "$SFX"
[[ "${1:-}" == "--no-compose" ]] || python3 "$HERE/compose.py"

LMMS=(lmms)
[[ "$(id -u)" == 0 ]] && LMMS+=(--allowroot)
export QT_QPA_PLATFORM=offscreen
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

render() {  # render <projekt> <ziel.ogg> <sekunden>
	"${LMMS[@]}" -r "$HERE/$1.mmp" -o "$TMP/$1.wav" -f wav -s 44100 -b 160 >/dev/null 2>&1
	# exakte Länge (Loop), weicher Ein-/Ausstieg gegen Knackser
	ffmpeg -y -loglevel error -i "$TMP/$1.wav" -t "$3" \
		-af "afade=t=in:d=0.02,afade=t=out:st=$(python3 -c "print($3-0.25)"):d=0.25,loudnorm=I=-18:TP=-1.5" \
		-c:a libvorbis -q:a 5 "$2"
	echo "  $2 ($(du -h "$2" | cut -f1))"
}

render chronos_theme "$MUSIC/chronos_theme.ogg" "$(python3 -c "print(24*4*60/84)")"
render travel_whoosh "$SFX/travel.ogg" 3.8
python3 "$HERE/sfx.py" "$SFX"
