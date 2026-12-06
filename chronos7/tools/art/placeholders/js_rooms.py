"""Placeholder rooms for Urwald, Burg and Station, made from the previous browser version's scene art.

Phase A only paints the lab and the cockpit at final quality. The other areas reuse the old 320×180
scenes so the game is playable end to end: each scene is scaled ×1.5 (nearest) to 480×270, snapped onto
the area palette, and every progress flag its drawing reads becomes a toggled overlay layer containing
only the pixels that change. Hotspot rectangles are scaled the same way. Lights, particles and shader FX
per scene are declared in EXTRAS below, so even the placeholders get the Godot lighting.

Source pictures live in art_src/placeholders/*.png. If the old repository is present they are refreshed
from it (tools/art/placeholders/export_js_scenes.mjs); otherwise the committed PNGs are used.
"""
import json
import os
import subprocess
import tempfile

import numpy as np
from PIL import Image

from pixelkit import masks as M
from pixelkit.room import Room, ROOT
from palettes import URWALD, BURG, STATION

OLD_REPO = os.environ.get("CHRONOS_JS_REPO", "/home/user/zeitmaschine")
SRC = os.path.join(ROOT, "art_src", "placeholders")
PALETTES = {"urwald": URWALD, "burg": BURG, "station": STATION}
RENAME = {"jura": "urwald"}

# per scene: ambient colour, lights (x, y, colour, energy, scale, flicker), particles, shader rects
EXTRAS = {
    "urwald.lichtung": dict(ambient="#c8a8a0", lights=[("Sun", 360, 40, "#ffb060", 1.0, 3.0, None), ("Lava", 90, 110, "#ff6020", 0.5, 1.2, "fire")],
                            particles=[("Pollen", "dust", (0, 60, 480, 180), "#ffe8a0", 24)],
                            shaders=[("Haze", "heat_haze", (30, 60, 150, 100), {"strength": 0.004})]),
    "urwald.vulkan": dict(ambient="#b08880", lights=[("Lava", 240, 200, "#ff5010", 1.6, 2.4, "fire"), ("Sky", 240, 20, "#ff9050", 0.6, 3.0, None)],
                          particles=[("Embers", "embers", (150, 150, 200, 60), "#ffb040", 30), ("Smoke", "steam", (200, 30, 80, 30), "#806060", 14)],
                          shaders=[("Haze", "heat_haze", (120, 100, 260, 160), {"strength": 0.006})]),
    "urwald.felsen": dict(ambient="#b0a0a0", lights=[("Sun", 400, 30, "#ffb060", 0.9, 3.0, None)],
                          particles=[("Pollen", "dust", (0, 40, 480, 200), "#ffe8a0", 16)], shaders=[]),
    "urwald.hoehle": dict(ambient="#5a5070", lights=[("Ader", 330, 150, "#ffb030", 1.2, 1.4, "pulse"), ("Torch", 120, 150, "#ff9040", 0.9, 1.8, "fire")],
                          particles=[("Drips", "rain", (60, 0, 300, 20), "#80a0c0", 4)], shaders=[]),
    "burg.hof": dict(ambient="#6070a0", lights=[("Fackel", 178, 140, "#ffa040", 1.4, 1.6, "fire"), ("Storm", 240, 0, "#a0b8ff", 0.0, 4.0, "storm")],
                     particles=[("Rain", "rain", (0, -20, 520, 30), "#a0b0e0", 220)], shaders=[]),
    "burg.schmiede": dict(ambient="#806070", lights=[("Esse", 129, 160, "#ff7020", 1.8, 2.4, "fire"), ("Door", 460, 120, "#8090d0", 0.4, 1.5, None)],
                          particles=[("Embers", "embers", (90, 120, 80, 30), "#ffb040", 24), ("Sparks", "sparks", (270, 186, 20, 4), "#ffd080", 8)], shaders=[]),
    "burg.turm": dict(ambient="#5a5878", lights=[("Candle", 126, 150, "#ffa850", 1.2, 1.8, "fire"), ("Storm", 346, 90, "#a0b8ff", 0.0, 2.5, "storm")],
                      particles=[("Dust", "dust", (20, 60, 220, 150), "#ffe0b0", 14)],
                      shaders=[("Shaft", "light_shaft", (290, 40, 140, 230), {"tint": "#9fb4ff", "strength": 0.12, "angle": -0.3, "speed": 0.1})]),
    "station.bucht": dict(ambient="#7078a0", lights=[("Neon", 240, 30, "#60e0ff", 0.9, 3.0, "neon"), ("Planet", 90, 80, "#6090ff", 0.6, 1.8, None)],
                          particles=[], shaders=[]),
    "station.kontrolle": dict(ambient="#606890", lights=[("Monitor", 120, 90, "#40e0d0", 1.0, 1.8, "neon"), ("Warn", 400, 60, "#ff4060", 0.6, 1.2, "blink")],
                              particles=[], shaders=[]),
    "station.terminal": dict(ambient="#8088b0", lights=[("Screen", 240, 120, "#40e0d0", 1.0, 2.5, "neon")], particles=[], shaders=[]),
    "station.reaktor": dict(ambient="#504870", lights=[("Plasma", 240, 120, "#e050d0", 1.8, 2.6, "pulse")],
                            particles=[("Plasma", "bubbles", (200, 100, 80, 60), "#ffa8f0", 12)], shaders=[]),
}

# live readouts bound to game values (no room script needed): the four keypad digits of the terminal
READOUTS = {"station.terminal": [dict(name=f"digit_{i + 1}", value="station.code", index=i, at_hotspot=f"ziffer{i + 1}")
                                 for i in range(4)]}


def _refresh_sources():
    """Re-exports the old scenes when the old repository is available; returns the index."""
    os.makedirs(SRC, exist_ok=True)
    index_path = os.path.join(SRC, "index.json")
    if os.path.isdir(os.path.join(OLD_REPO, "src")) and not os.path.exists(index_path):
        with tempfile.TemporaryDirectory() as tmp:
            script = os.path.join(ROOT, "tools", "art", "placeholders", "export_js_scenes.mjs")
            subprocess.run(["node", script, OLD_REPO, tmp], check=True)
            with open(os.path.join(tmp, "index.json")) as f:
                raw = json.load(f)
            index = {}
            for sid, s in raw.items():
                area, room = sid.split(".")
                new_id = f"{RENAME.get(area, area)}.{room}"
                entry = {"base": _rgba_to_png(tmp, s["base"], s), "variants": {}, "hotspots": s["hotspots"]}
                for flag, file in s["variants"].items():
                    fa, fr = flag.split(".", 1) if "." in flag and not flag.startswith("picked-up") else ("", flag)
                    new_flag = f"{RENAME.get(fa, fa)}.{fr}" if fa else fr
                    entry["variants"][new_flag] = _rgba_to_png(tmp, file, s)
                index[new_id] = entry
            with open(index_path, "w") as f:
                json.dump(index, f, indent=1)
    with open(index_path) as f:
        return json.load(f)


def _rgba_to_png(tmp, name, s):
    data = np.frombuffer(open(os.path.join(tmp, name), "rb").read(), np.uint8).reshape(s["height"], s["width"], 4)
    png = name.replace(".rgba", ".png")
    Image.fromarray(data, "RGBA").save(os.path.join(SRC, png))
    return png


def _load(png):
    img = Image.open(os.path.join(SRC, png)).convert("RGB")
    if img.size != (320, 180):
        img = img.crop((0, 0, 320, 180))  # the old scenes paint the top-left 320×180 of their surface
    big = img.resize((480, 270), Image.NEAREST)
    return np.asarray(big, np.float32) / 255.0


def build_area(area):
    index = _refresh_sources()
    rooms = []
    for sid, entry in index.items():
        if not sid.startswith(area + "."):
            continue
        extra = EXTRAS.get(sid, dict(ambient="#a0a0a0", lights=[], particles=[], shaders=[]))
        room = Room(sid, PALETTES[area], ambient=extra["ambient"])
        for readout in READOUTS.get(sid, []):
            room.readout(**readout)
        room.quantize = False
        room.source = "js-placeholder"
        base = _load(entry["base"])
        lay = room.layer("bg", z=-10)
        lum = base @ np.array([0.3, 0.59, 0.11], np.float32)
        lay.paint(M.rect(0, 0, 480, 270), base, height=lum * 0.6)
        for i, (flag, png) in enumerate(entry["variants"].items()):
            var = _load(png)
            diff = (np.abs(var - base).sum(-1) > 0.02).astype(np.float32)
            if diff.sum() == 0:
                continue
            ov = room.layer(f"state_{i}_{flag.replace(':', '_').replace('.', '_').replace('-', '_')}", z=-5 + i,
                            crop=True, toggle=(flag, False))
            ov.paint(M.dilate(diff), var, height=lum * 0.6)
        for name, x, y, color, energy, scale, flicker in extra["lights"]:
            room.light(name, x, y, color, energy=energy, scale=scale, height=50, flicker=flicker)
        for name, preset, rect, color, amount in extra["particles"]:
            room.emit_particles(name, preset, rect, color=color, amount=amount)
        for name, shader, rect, params in extra["shaders"]:
            room.shader_rect(name, shader, rect, params=params)
        for h in entry["hotspots"]:
            x, y, w, hh = h["rect"]
            room.hotspot(h["id"], (x * 1.5, y * 1.5, w * 1.5, hh * 1.5))
        rooms.append(room)
    return rooms
