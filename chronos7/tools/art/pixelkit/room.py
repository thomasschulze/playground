"""Procedural room source: painted layers + lights + particles + shader FX + hotspot polygons.

This is ONE art source among others. Whatever produces a room (this painter, a Blender render
pipeline, hand-pixelled PNGs), it delivers the same drop-in format the game reads at runtime:

  assets/rooms/<area>/<room>/room.json   manifest (see docs/ART_PIPELINE.md)
  assets/rooms/<area>/<room>/<layer>.png diffuse layers (+ optional <layer>_n.png normal maps)

Optional pipeline stages work on any such room directory, independent of the source:
  tools/art/stages/normals.py  – Laigter normal maps for layers (from a height map or the diffuse)
  tools/art/stages/pxo.py      – pack the layers into a Pixelorama project (art_src/<area>/<room>.pxo)
"""
import json
import os

import numpy as np
from PIL import Image

from .canvas import Layer, W, H, hex_rgb

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
FORMAT = 1


def room_dir(scene_id):
    parts = scene_id.split(".")
    area, room = parts[0], (parts[1] if len(parts) > 1 else parts[0])
    return os.path.join(ROOT, "assets", "rooms", area, room)


def _when(toggle):
    return {"flag": toggle[0], "invert": bool(toggle[1])} if toggle else None


class Room:
    """Declarative room description. Node order in the scene follows declaration order."""

    def __init__(self, scene_id, palette, ambient="#ffffff", script=None):
        self.scene_id = scene_id
        parts = scene_id.split(".")
        self.area = parts[0]
        self.room = parts[1] if len(parts) > 1 else parts[0]
        self.palette = palette
        self.ambient = ambient
        self.script = script
        self.layers = []  # (Layer, options)
        self.lights = []
        self.particles = []
        self.shaders = []
        self.hotspots = []
        self.markers = []
        self.readouts = []
        self.params = {}       # free data for the room script (e.g. the cockpit's window light colours)
        self.dither = 0.09
        self.quantize = True   # False keeps colours as painted (placeholders made from already-quantized art)
        self.source = "procedural"

    # ---- declaration -------------------------------------------------------------------------
    def layer(self, name, z=0, emissive=False, additive=False, crop=False, toggle=None, normal=True, parent="Art",
              dither=None, palette=None):
        """New painting layer. toggle=("flag", invert) shows the layer only while the flag is set (or unset).
        Layers listed in a hotspot's `art` follow that hotspot's visibility instead."""
        lay = Layer(name, z, emissive)
        self.layers.append((lay, dict(emissive=emissive, additive=additive, crop=crop, toggle=toggle,
                                      normal=normal and not emissive and not additive, parent=parent,
                                      dither=dither, palette=palette)))
        return lay

    def light(self, name, x, y, color, energy=1.0, scale=1.0, height=40, flicker=None, toggle=None, shadow=False):
        """PointLight2D. flicker: None | 'fire' | 'neon' | 'pulse' | 'storm' | 'blink'."""
        self.lights.append(dict(name=name, x=x, y=y, color=color, energy=energy, scale=scale, height=height,
                                flicker=flicker, toggle=toggle, shadow=shadow))

    def emit_particles(self, name, preset, rect, color="#ffffff", amount=None, z=5, toggle=None):
        """CPUParticles2D from a preset: 'dust', 'embers', 'sparks', 'rain', 'steam', 'bubbles', 'snow'."""
        self.particles.append(dict(name=name, preset=preset, rect=rect, color=color, amount=amount, z=z,
                                   toggle=toggle))

    def shader_rect(self, name, shader, rect, params=None, z=4, additive=True, toggle=None, polygon=None):
        """Shader effect from scripts/presentation/fx (light_shaft, fog, heat_haze, rain_sheet) on a rect or polygon."""
        self.shaders.append(dict(name=name, shader=shader, rect=rect, params=params or {}, z=z, additive=additive,
                                 toggle=toggle, polygon=polygon))

    def hotspot(self, hotspot_id, polygon, art=(), cursor=None):
        """Clickable area. `polygon` as [(x, y), ...] or a rect (x, y, w, h). `art`: layer names that
        hide together with the hotspot (picked-up items, the lizard …)."""
        if len(polygon) == 4 and not isinstance(polygon[0], (tuple, list)):
            x, y, w, h = polygon
            polygon = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
        self.hotspots.append(dict(id=hotspot_id, polygon=polygon, art=list(art)))

    def readout(self, name, value, at_hotspot=None, pos=None, index=None, size=(18, 18), color="#4ae0dc",
                background="#061418", z=9):
        """Live text bound to a game value (StateView.value); `index` picks one element of an array value.
        Placed centred on a hotspot (`at_hotspot`) or at `pos` (top-left)."""
        self.readouts.append(dict(name=name, value=value, at_hotspot=at_hotspot, pos=list(pos) if pos else None,
                                  index=index, size=list(size), color=color, background=background, z=z))

    def marker(self, name, x, y):
        """Named Marker2D for room scripts (e.g. where the dial labels go)."""
        self.markers.append(dict(name=name, x=x, y=y))

    # ---- export ------------------------------------------------------------------------------
    def export(self, verbose=True):
        """Writes the layer PNGs, height maps (for the optional normals stage) and room.json."""
        out = room_dir(self.scene_id)
        os.makedirs(out, exist_ok=True)
        for f in os.listdir(out):  # stale files of an earlier export
            if f.endswith(".png") or f.endswith(".json"):
                os.remove(os.path.join(out, f))
        layers = []
        for lay, opt in self.layers:
            if lay.alpha.max() <= 0.5:
                continue
            strength = self.dither if opt["dither"] is None else opt["dither"]
            pal = opt["palette"] or self.palette
            quant = self.quantize and not opt["additive"]
            q = pal.quantize(lay.rgb, strength=strength, mask=lay.alpha) if quant else lay.rgb
            rgba = np.zeros((H, W, 4), np.uint8)
            rgba[..., :3] = np.clip(q * 255 + 0.5, 0, 255).astype(np.uint8)
            rgba[..., 3] = np.where(lay.alpha > 0.5, 255, 0).astype(np.uint8)
            x, y, w, h = lay.bbox(1) if opt["crop"] else (0, 0, W, H)
            Image.fromarray(rgba[y:y + h, x:x + w], "RGBA").save(os.path.join(out, f"{lay.name}.png"))
            entry = {"name": lay.name, "image": f"{lay.name}.png", "pos": [x, y], "z": lay.z}
            if opt["additive"]:
                entry["blend"] = "add"
            if opt["emissive"] or opt["additive"]:
                entry["unshaded"] = True
            if opt["toggle"]:
                entry["when"] = _when(opt["toggle"])
            if opt["normal"]:
                hv = np.clip(lay.height * 255, 0, 255).astype(np.uint8)
                Image.fromarray(np.stack([hv, hv, hv, np.full_like(hv, 255)], -1)[y:y + h, x:x + w], "RGBA") \
                    .save(os.path.join(out, f"{lay.name}_height.png"))
                entry["height_map"] = f"{lay.name}_height.png"
            layers.append(entry)
        manifest = {
            "format": FORMAT, "scene_id": self.scene_id, "size": [W, H], "source": self.source,
            "ambient": self.ambient, "layers": layers,
            "lights": [{"name": l["name"], "pos": [l["x"], l["y"]], "color": l["color"], "energy": l["energy"],
                        "scale": l["scale"], "height": l["height"], "flicker": l["flicker"] or "steady",
                        "shadow": l["shadow"], "when": _when(l["toggle"])} for l in self.lights],
            "particles": [{"name": p["name"], "preset": p["preset"], "rect": list(p["rect"]), "color": p["color"],
                           "amount": p["amount"], "z": p["z"], "when": _when(p["toggle"])} for p in self.particles],
            "effects": [{"name": e["name"], "shader": e["shader"], "rect": list(e["rect"]),
                         "polygon": [list(map(float, pt)) for pt in e["polygon"]] if e["polygon"] else None,
                         "params": e["params"], "z": e["z"], "when": _when(e["toggle"])} for e in self.shaders],
            "markers": {m["name"]: [m["x"], m["y"]] for m in self.markers},
            "readouts": self.readouts or None,
            "params": self.params or None,
            "hotspots": [{"id": h["id"], "polygon": [[round(float(x), 1), round(float(y), 1)] for x, y in h["polygon"]],
                          "art": h["art"]} for h in self.hotspots],
        }
        if self.script:
            manifest["script"] = self.script
        manifest = _strip_none(manifest)
        with open(os.path.join(out, "room.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=1, ensure_ascii=False)
        if verbose:
            print(f"  {self.scene_id}: {len(layers)} Ebenen, {len(self.lights)} Lichter, {len(self.hotspots)} Hotspots")
        return out


def _strip_none(v):
    if isinstance(v, dict):
        return {k: _strip_none(x) for k, x in v.items() if x is not None}
    if isinstance(v, list):
        return [_strip_none(x) for x in v]
    return v
