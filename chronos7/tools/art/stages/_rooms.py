"""Shared helpers of the optional pipeline stages: find room directories and read/write their manifests."""
import glob
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
ROOMS = os.path.join(ROOT, "assets", "rooms")


def room_dirs(args):
    """Room directories from CLI args: paths, area names ("lab"), scene ids ("urwald.lichtung") or none = all."""
    if not args:
        return sorted(os.path.dirname(p) for p in glob.glob(os.path.join(ROOMS, "*", "*", "room.json")))
    out = []
    for a in args:
        if os.path.isfile(os.path.join(a, "room.json")):
            out.append(os.path.abspath(a))
        elif "." in a:
            area, room = a.split(".", 1)
            out.append(os.path.join(ROOMS, area, room))
        else:
            out += sorted(os.path.dirname(p) for p in glob.glob(os.path.join(ROOMS, a, "*", "room.json")))
    return out


def load(room_dir):
    with open(os.path.join(room_dir, "room.json"), encoding="utf-8") as f:
        return json.load(f)


def save(room_dir, manifest):
    with open(os.path.join(room_dir, "room.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
