#!/usr/bin/env bash
# usage: tools/shot.sh <prg> <cycles> <out.png> [extra x64sc args...]
prg=$1; cyc=$2; out=$3; shift 3
xvfb-run -a -s "-screen 0 800x600x24" x64sc -default -warp +sound -autostartprgmode 1 "$@" -autostart "$prg" -limitcycles "$cyc" -exitscreenshot "$out" > /tmp/vice.log 2>&1
