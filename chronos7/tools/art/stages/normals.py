#!/usr/bin/env python3
"""Optional stage: Laigter normal maps for the layers of any room directory (source-agnostic).

  python3 tools/art/stages/normals.py [room_dir | area | scene_id ...] [--force]

For every layer that is lit (not "unshaded") and has no normal map yet (or always with --force):
uses "<layer>_height.png" if the manifest names one ("height_map"), otherwise the diffuse itself,
runs tools/art/normals.sh (Laigter, headless) and records "normal": "<layer>_n.png" in room.json.
Art sources that deliver their own normal maps simply list them and this stage leaves them alone.
"""
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(__file__))
from _rooms import ROOT, room_dirs, load, save  # noqa: E402

NORMALS_SH = os.path.join(ROOT, "tools", "art", "normals.sh")


def run(room_dir, force=False):
    manifest = load(room_dir)
    made = 0
    for layer in manifest["layers"]:
        if layer.get("unshaded") or (layer.get("normal") and not force):
            continue
        src = os.path.join(room_dir, layer.get("height_map") or layer["image"])
        with tempfile.TemporaryDirectory() as tmp:
            tmp_src = os.path.join(tmp, "src.png")
            shutil.copy(src, tmp_src)
            subprocess.run([NORMALS_SH, tmp_src], check=True)
            name = f"{layer['name']}_n.png"
            shutil.move(os.path.join(tmp, "src_n.png"), os.path.join(room_dir, name))
        layer["normal"] = name
        made += 1
    save(room_dir, manifest)
    return made


def main(argv):
    force = "--force" in argv
    dirs = room_dirs([a for a in argv if not a.startswith("--")])
    total = sum(run(d, force) for d in dirs)
    print(f"  Normalen: {total} Karten in {len(dirs)} Räumen")


if __name__ == "__main__":
    main(sys.argv[1:])
