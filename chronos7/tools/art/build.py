#!/usr/bin/env python3
"""Builds the game art: palettes, items and UI from the procedural sources, rooms from the free-asset
importers (tools/art/importers/*.py), plus the optional, source-agnostic stages.

  python3 tools/art/build.py               # everything
  python3 tools/art/build.py lab cockpit   # only these areas ("items", "ui", "palettes" also work)
  python3 tools/art/build.py lab --preview /tmp/out   # also write flat previews (no lights)
  python3 tools/art/build.py --no-normals --no-pxo    # skip the optional stages

Rooms are written as drop-in room directories (assets/rooms/<area>/<room>/room.json + PNG layers).
Another art source (e.g. Blender renders) can replace any room by writing the same files; the stages
tools/art/stages/normals.py and pxo.py then work on its output as well.
"""
import argparse
import importlib
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


from palettes import AREAS  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

# area → importer script in tools/art/importers (each rebuilds all rooms of its areas, stages included)
IMPORTERS = {
    "lab": "scifi",
    "cockpit": "scifi",
    "station": "scifi",
    "urwald": "urwald",
    "burg": "burg",
}


def build_palettes():
    out = os.path.join(ROOT, "art_src", "palettes")
    os.makedirs(out, exist_ok=True)
    for pal in AREAS.values():
        pal.gpl(os.path.join(out, f"{pal.name}.gpl"))
        pal.swatch_png(os.path.join(out, f"{pal.name}.png"))
    print(f"  Paletten: {len(AREAS)} → art_src/palettes/")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("areas", nargs="*")
    ap.add_argument("--preview")
    ap.add_argument("--no-normals", action="store_true", help="skip the Laigter stage")
    ap.add_argument("--no-pxo", action="store_true", help="skip the Pixelorama stage")
    args = ap.parse_args()
    areas = args.areas or ["palettes", "items", "ui", *IMPORTERS.keys()]
    done = set()
    for area in areas:
        t0 = time.time()
        print(f"[{area}]")
        if area == "palettes":
            build_palettes()
            continue
        if area in ("items", "ui"):
            mod = importlib.import_module(area)
            (mod.build_items if area == "items" else mod.build_ui)()
            continue
        importer = IMPORTERS[area]
        if importer in done:
            print(f"  (schon mit importers/{importer}.py gebaut)")
            continue
        done.add(importer)
        cmd = [sys.executable, os.path.join(HERE, "importers", f"{importer}.py")]
        if args.preview:
            cmd += ["--preview", args.preview]
        if args.no_normals or args.no_pxo:
            cmd.append("--no-stages")  # importers run both stages together or neither
        subprocess.run(cmd, check=True)
        print(f"  ({time.time() - t0:.1f} s)")


if __name__ == "__main__":
    main()
