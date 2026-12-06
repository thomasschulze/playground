#!/usr/bin/env python3
"""Optional stage: pack the layers of any room directory into a Pixelorama project for hand-editing.

  python3 tools/art/stages/pxo.py [room_dir | area | scene_id ...]

Writes art_src/<area>/<room>.pxo with one Pixelorama layer per manifest layer (positioned on the full
room canvas, bottom to top by z). Works for every art source, procedural or rendered.
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(__file__)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, ".."))
from _rooms import ROOT, room_dirs, load  # noqa: E402
from pixelkit.pxo import write_pxo  # noqa: E402


def run(room_dir):
    manifest = load(room_dir)
    w, h = manifest.get("size", [480, 270])
    layers = []
    for layer in sorted(manifest["layers"], key=lambda l: l.get("z", 0)):
        canvas = np.zeros((h, w, 4), np.uint8)
        img = np.asarray(Image.open(os.path.join(room_dir, layer["image"])).convert("RGBA"))
        x, y = layer.get("pos", [0, 0])
        ih, iw = img.shape[:2]
        canvas[y:y + ih, x:x + iw] = img[:max(0, h - y), :max(0, w - x)]
        layers.append((layer["name"], canvas, "when" not in layer or not layer["when"].get("invert", False)))
    area, room = os.path.basename(os.path.dirname(room_dir)), os.path.basename(room_dir)
    out = os.path.join(ROOT, "art_src", area, f"{room}.pxo")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_pxo(out, layers)
    return out


def main(argv):
    dirs = room_dirs(argv)
    for d in dirs:
        run(d)
    print(f"  Pixelorama: {len(dirs)} Räume → art_src/")


if __name__ == "__main__":
    main(sys.argv[1:])
