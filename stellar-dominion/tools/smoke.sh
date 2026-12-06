#!/usr/bin/env bash
# Rauchtest der Oberfläche: rendert jede Szene einmal (xvfb, OpenGL) und lässt sie danach live durch App/Cursor-Ebene laufen.
# Bilder landen in $SMOKE_OUT (Standard /tmp/sd_smoke), das Godot-Protokoll wird auf ERROR/WARNING/SCRIPT ERROR geprüft.
# Bekannt harmlos und ausgefiltert: ALSA-Meldungen (keine Soundkarte), der ObjectDB-/Ressourcen-Hinweis beim Beenden und die
# GL-Texturen-Meldungen beim Beenden, V-Sync unter xvfb sowie die Sprachausgabe-Abfrage ohne Sprachdienst (tts_linux).
# Aufruf: tools/smoke.sh        (Exitcode 1 bei Fehlern)
set -u
cd "$(dirname "$0")/.."
OUT="${SMOKE_OUT:-/tmp/sd_smoke}"
GODOT="${GODOT:-godot}"
mkdir -p "$OUT"
rm -f "$OUT"/*.png "$OUT"/*.log

SCENES=(title galaxy missionSelect briefing landing game debrief ending options help credits)
fail=0

filter_log() {
	grep -E "SCRIPT ERROR|Parse Error|^ERROR|^WARNING|^   at:|^     at:|USER ERROR|USER WARNING" "$1" \
		| grep -vE "ALSA|alsa|status < 0|audio_driver|All audio drivers failed|servers/audio_server|V-Sync|vsync|gl_manager|ObjectDB|object\.cpp|resources still in use|resource\.cpp|RID allocations|Texture with GL ID|~Utilities|utilities\.cpp|tts_linux|\"synth\" is null|_pick_voice|is_ready|_speak|say \(" \
		|| true
}

run() { # name, Argumente...
	local name="$1"
	shift
	local log="$OUT/$name.log"
	timeout 120 xvfb-run -a "$GODOT" --path . --rendering-driver opengl3 "$@" >"$log" 2>&1
	local code=$?
	local bad
	bad="$(filter_log "$log")"
	if [ $code -ne 0 ] || [ -n "$bad" ]; then
		echo "FEHLER in $name (Exitcode $code):"
		echo "$bad" | head -20
		fail=1
	fi
}

for s in "${SCENES[@]}"; do
	extra=()
	[ "$s" = "game" ] && extra=(--steps="ff:840,deploy,ff:240,build:power,ff:900")
	[ "$s" = "debrief" ] && extra+=(--mission=3)
	run "shot_$s" -- --shot=scene --scene="$s" --mission=1 --time=2 --out="$OUT/$s.png" "${extra[@]}"
	if [ ! -s "$OUT/$s.png" ]; then
		echo "FEHLER: kein Bild für $s"
		fail=1
	fi
	run "live_$s" --quit-after 180 -- --scene="$s" --mission=1 --fresh
done

if [ $fail -eq 0 ]; then
	echo "Rauchtest bestanden: ${#SCENES[@]} Szenen, Bilder in $OUT"
else
	echo "Rauchtest mit Fehlern; Protokolle in $OUT"
fi
exit $fail
