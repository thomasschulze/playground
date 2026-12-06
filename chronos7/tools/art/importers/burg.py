#!/usr/bin/env python3
"""Burg Rabenfels 1347: builds burg.hof, burg.schmiede and burg.turm from Luis Zuno's ("ansimuz")
Gothicvania packs (CC0 / free licence, see docs/credits/burg.md).

  python3 -I tools/art/importers/burg.py               # all three rooms + palette + normals + pxo
  python3 -I tools/art/importers/burg.py --no-stages   # skip Laigter normals and Pixelorama projects
  python3 -I tools/art/importers/burg.py --preview DIR # also write flat previews (no lights)

Pixel art is placed 1:1 (never resampled); 480x270 is filled by tiling, stacking and compositing
pieces. Small props the packs lack (anvil, tongs, lectern, alembic, notice …) are drawn here at 1x
in the packs' colours. Everything is quantized to one shared ~40 colour area palette
(art_src/palettes/burg_assets.gpl).
"""
from __future__ import annotations

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
sys.path.insert(0, ART)

import numpy as np  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from importers.common import (ASSETS, W, H, load, crop, tile_x, kmeans_palette, quantize,  # noqa: E402
                              save_palette_gpl)
from pixelkit.room import Room, ROOT  # noqa: E402

PACKS = os.path.join(ASSETS, "_packs")
TOWN = os.path.join(PACKS, "gothicvania-town/x/GothicVania-town-files/PNG")
CHURCH = os.path.join(PACKS, "gothicvania-church-pack/x/gothicvania church files")
PATREON = os.path.join(PACKS, "gothicvania-patreons-collection/x/ gothicvania patreon collection")
BRIDGE = os.path.join(PACKS, "gothicvania-bridge-expansion-pack-1/x/Bridge expansion Files")
ODC_TILES = os.path.join(PATREON, "Old-dark-Castle-tileset-Files/PNG/old-dark-castle-interior-tileset.png")

PALETTE_GPL = os.path.join(ROOT, "art_src", "palettes", "burg_assets.gpl")
PALETTE_COLORS = 40


# ---------------------------------------------------------------------------------------------
# image helpers (1x only: crop, flip, colour work, compositing)
# ---------------------------------------------------------------------------------------------
def src(path, box=None):
    img = load(path)
    return crop(img, *box) if box else img


def blank(w=W, h=H):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def put(canvas, piece, x, y):
    """Alpha-composites `piece` at (x, y); parts outside the canvas are clipped."""
    x0, y0 = max(0, -x), max(0, -y)
    x1, y1 = min(piece.width, canvas.width - x), min(piece.height, canvas.height - y)
    if x1 > x0 and y1 > y0:
        canvas.alpha_composite(piece.crop((x0, y0, x1, y1)), (x + x0, y + y0))
    return canvas


def flip(img):
    return img.transpose(Image.FLIP_LEFT_RIGHT)


def arr(img):
    return np.array(img, dtype=np.float32)


def img_of(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def key_out(img, colors, tol=6):
    """Makes the given background colours transparent (panels drawn on a flat fill)."""
    a = arr(img)
    for c in colors:
        c = np.array(hex_rgb(c), np.float32)
        a[(np.abs(a[..., :3] - c).max(-1) <= tol), 3] = 0
    return img_of(a)


def hex_rgb(c):
    if isinstance(c, str):
        c = c.lstrip("#")
        return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(c[:3])


def _rgb_to_hsv(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rr = m & (mx == r)
    gg = m & (mx == g) & ~rr
    bb = m & ~rr & ~gg
    h[rr] = ((g - b)[rr] / d[rr]) % 6
    h[gg] = (b - r)[gg] / d[gg] + 2
    h[bb] = (r - g)[bb] / d[bb] + 4
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    return h * 60.0, s, mx


def _hsv_to_rgb(h, s, v):
    h = (h % 360) / 60.0
    i = np.floor(h).astype(int) % 6
    f = h - np.floor(h)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    out = np.zeros(h.shape + (3,), np.float32)
    for k, (a, b, c) in enumerate([(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]):
        sel = i == k
        out[sel] = np.stack([a[sel], b[sel], c[sel]], -1)
    return out


def hsv(img, hue=0.0, sat=1.0, val=1.0, gamma=1.0):
    """Hue rotation (degrees), saturation and value scale, value gamma."""
    a = arr(img)
    h, s, v = _rgb_to_hsv(a[..., :3] / 255.0)
    v = np.clip(v * val, 0, 1) ** gamma
    a[..., :3] = _hsv_to_rgb(h + hue, np.clip(s * sat, 0, 1), v) * 255.0
    return img_of(a)


def tint(img, color, amount, mask=None):
    """Blends colours towards `color`."""
    a = arr(img)
    c = np.array(hex_rgb(color), np.float32)
    k = amount if mask is None else amount * mask[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + c * k
    return img_of(a)


def remap(img, mapping, tol=10):
    """Exact palette swap: {"#from": "#to"}."""
    a = arr(img)
    out = a.copy()
    for f, t in mapping.items():
        sel = (np.abs(a[..., :3] - np.array(hex_rgb(f), np.float32)).max(-1) <= tol) & (a[..., 3] > 0)
        out[sel, :3] = hex_rgb(t)
    return img_of(out)


def vgrad(img, top, bottom, y0, y1, amount):
    """Vertical colour wash (e.g. darker towards the top or fog at the base)."""
    a = arr(img)
    ys = np.clip((np.arange(img.height) - y0) / max(1, y1 - y0), 0, 1)[:, None, None]
    c = np.array(hex_rgb(top), np.float32) * (1 - ys) + np.array(hex_rgb(bottom), np.float32) * ys
    k = amount(ys) if callable(amount) else amount
    a[..., :3] = a[..., :3] * (1 - k) + c * k
    return img_of(a)


def only(img, polygon):
    """Pixels of `img` inside polygon (full-size result)."""
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in polygon], fill=255)
    out = blank(*img.size)
    out.paste(img, (0, 0), m)
    return out


def erase(img, polygon):
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in polygon], fill=255)
    a = arr(img)
    a[np.array(m) > 0, 3] = 0
    return img_of(a)


def outline(img, color="#0b0912"):
    """1px dark outline around opaque pixels (for drawn props, like the packs' sprites)."""
    a = arr(img)
    m = a[..., 3] > 0
    grow = m.copy()
    grow[1:] |= m[:-1]
    grow[:-1] |= m[1:]
    grow[:, 1:] |= m[:, :-1]
    grow[:, :-1] |= m[:, 1:]
    edge = grow & ~m
    a[edge, :3] = hex_rgb(color)
    a[edge, 3] = 255
    return img_of(a)


class Pen:
    """Tiny 1x drawing helper on an RGBA image (hard pixels only)."""

    def __init__(self, img):
        self.img = img
        self.d = ImageDraw.Draw(img)

    def rect(self, x, y, w, h, c):
        self.d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)

    def poly(self, pts, c):
        self.d.polygon([tuple(p) for p in pts], fill=c)

    def line(self, pts, c, width=1):
        self.d.line([tuple(p) for p in pts], fill=c, width=width)

    def px(self, x, y, c):
        if 0 <= x < self.img.width and 0 <= y < self.img.height:
            self.img.putpixel((int(x), int(y)), hex_rgb(c) + (255,))

    def ellipse(self, x, y, w, h, c):
        self.d.ellipse([x, y, x + w - 1, y + h - 1], fill=c)


# ---------------------------------------------------------------------------------------------
# room description collected here, exported through pixelkit.room.Room
# ---------------------------------------------------------------------------------------------
class Spec:
    def __init__(self, scene_id, ambient):
        self.scene_id = scene_id
        self.ambient = ambient
        self.layers = []    # dict(name, img, z, emissive, additive, toggle, quant)
        self.lights = []
        self.particles = []
        self.effects = []
        self.hotspots = []

    def layer(self, name, img, z, emissive=False, additive=False, toggle=None, quant=True, dither=0.0):
        self.layers.append(dict(name=name, img=img, z=z, emissive=emissive, additive=additive, toggle=toggle,
                                quant=quant and not additive, dither=dither))
        return img

    def light(self, name, x, y, color, energy=1.0, scale=1.0, height=40, flicker=None, toggle=None):
        self.lights.append(dict(name=name, x=x, y=y, color=color, energy=energy, scale=scale, height=height,
                                flicker=flicker, toggle=toggle))

    def particles_(self, name, preset, rect, color, amount=None, z=5, toggle=None):
        self.particles.append(dict(name=name, preset=preset, rect=rect, color=color, amount=amount, z=z,
                                   toggle=toggle))

    def effect(self, name, shader, rect, params, z=4, polygon=None, toggle=None):
        self.effects.append(dict(name=name, shader=shader, rect=rect, params=params, z=z, polygon=polygon,
                                 toggle=toggle))

    def hotspot(self, hid, polygon, art=()):
        self.hotspots.append(dict(id=hid, polygon=polygon, art=list(art)))

    def flat(self, state=None):
        """Flat composite without lights (preview / palette input). state: set of flags that are on."""
        state = state or set()
        out = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        for L in sorted(self.layers, key=lambda l: l["z"]):
            if L["toggle"]:
                flag, inv = L["toggle"]
                if (flag in state) == inv:
                    continue
            if L["additive"]:
                a = arr(out)
                b = arr(L["img"])
                a[..., :3] += b[..., :3] * (b[..., 3:] / 255.0)
                out = img_of(a)
            else:
                out.alpha_composite(L["img"])
        return out


# ---------------------------------------------------------------------------------------------
# shared pieces
# ---------------------------------------------------------------------------------------------
def guard_sprite(frame=0):
    """The guard: the Gothicvania town "hat man", re-dressed in a steel breastplate, plus a halberd."""
    sheet = src(os.path.join(TOWN, "spritesheets/hat-man-idle.png"))
    g = crop(sheet, frame * 39, 0, 39, 52)
    g = remap(g, {"#983e1d": "#6d7590", "#7d2214": "#454a66", "#ffd9b9": "#b9aeb0", "#e1924d": "#d58a54"})
    return g


def halberd(height):
    """Drawn halberd (pole + axe blade + spike), 9 px wide, blade at the top."""
    img = blank(11, height)
    p = Pen(img)
    p.rect(5, 2, 1, height - 2, "#4a2c22")
    p.rect(6, 4, 1, height - 6, "#2b1820")
    p.rect(5, 0, 1, 3, "#c9cede")                       # spike
    p.poly([(6, 5), (10, 3), (10, 12), (6, 10)], "#9aa1b6")  # axe blade
    p.line([(10, 3), (10, 12)], "#d9deea")
    p.poly([(4, 6), (1, 8), (4, 9)], "#6d7590")         # back hook
    return outline(img)


# ---------------------------------------------------------------------------------------------
# burg.hof
# ---------------------------------------------------------------------------------------------
def cobbles(y0, seed=7, base="#2c2c42", light="#45486a", dark="#0f0e19", wet="#7880a8", fog="#262842"):
    """Perspective cobblestone courtyard floor from y0 to the bottom (drawn; quantized later)."""
    rng = np.random.default_rng(seed)
    img = blank()
    p = Pen(img)
    p.rect(0, y0, W, H - y0, dark)
    y, row = y0, 0
    while y < H:
        t = (y - y0) / (H - y0)
        sh = int(round(2 + t * 6))
        x = -int(rng.integers(0, 3 * sh))
        while x < W:
            w = int(round(sh * rng.uniform(1.4, 2.6)))
            k = rng.uniform(0.75, 1.2)
            col = np.array(hex_rgb(base)) * k
            col = col * (0.55 + 0.45 * t) + np.array(hex_rgb(fog)) * (0.45 - 0.45 * t)
            col = tuple(int(min(255, c)) for c in col)
            p.rect(x + 1, y + 1, max(1, w - 1), max(1, sh - 1), col)
            if sh >= 4:  # rounded corners
                for cx in (x + 1, x + w - 1):
                    p.px(cx, y + 1, dark)
                    p.px(cx, y + sh - 1, dark)
            if rng.random() < 0.6:
                p.rect(x + 2, y + 1, max(1, w - 3), 1, light if t > 0.2 else fog)
            if rng.random() < 0.25 and t > 0.3:
                p.rect(x + 2 + int(rng.integers(0, max(1, w // 2))), y + 1, max(1, w // 4), 1, wet)
            x += w
        y += sh
        row += 1
    return img


def puddle(img, cx, cy, w, h, glints=(), seed=0):
    """Irregular puddle mirroring the night sky, with coloured light glints."""
    rng = np.random.default_rng(seed + cx)
    p = Pen(img)
    blobs = [(cx - w // 2, cy - h // 2, w, h)]
    for _ in range(2):
        bw, bh = int(w * rng.uniform(0.4, 0.7)), int(h * rng.uniform(0.6, 1.1))
        blobs.append((cx - w // 2 + int(rng.integers(0, w - bw)), cy - bh // 2 + int(rng.integers(-1, 2)), bw, bh))
    for x, y, bw, bh in blobs:
        p.ellipse(x - 1, y - 1, bw + 2, bh + 2, "#121220")
    for x, y, bw, bh in blobs:
        p.ellipse(x, y, bw, bh, "#2c3052")
    for x, y, bw, bh in blobs:
        p.ellipse(x + 2, y + 1, bw - 4, max(1, bh - 3), "#353a62")
    for i in range(3):
        yy = cy - h // 2 + 2 + i * 2
        p.rect(cx - w // 3 + int(rng.integers(-3, 3)), yy, int(w * 0.25), 1, "#4c5584")
    for gx, gw, col in glints:
        p.rect(cx + gx, cy - 1, gw, 1, col)
        p.rect(cx + gx + 1, cy + 1, max(1, gw - 2), 1, col)
    return img


def build_hof(backdrop=False):
    s = Spec("burg.hof", ambient="#6c74a6")
    castle = src(os.path.join(BRIDGE, "Props/castle.png"))
    # --- sky: the town clouds, regraded from dusk to a storm night ------------------------------
    s.layer("sky", storm_sky(), -30)

    # --- the castle keep beyond the curtain wall (town middleground, night grade, lit windows) ---
    mid = crop(src(os.path.join(TOWN, "environment/layers/middleground.png")), 0, 28, 384, 194)
    windows = _windows(mid)
    mid = hsv(mid, hue=-25, sat=0.45, val=0.62)
    mid = vgrad(mid, "#1a1b34", "#24253f", 0, 194, 0.35)
    keep = blank()
    put(keep, mid, 104, 20)
    s.layer("burg", keep, -24)
    s.layer("burg_fenster", _place(windows, 104, 20), -23, emissive=True)

    # --- curtain wall across the courtyard (bridge castle wall, crenellated) --------------------
    wall = blank()
    seg = crop(castle, 288, 84, 80, 120)
    cap = crop(castle, 288, 64, 80, 20)
    for x in range(96, W, 80):
        put(wall, seg, x, 178)
        put(wall, cap, x, 160)
    for x in range(96, W, 14):
        wall = erase(wall, [(x + 8, 150), (x + 14, 150), (x + 14, 166), (x + 8, 166)])
    s.layer("mauer", wall, -20)
    if backdrop:
        s.layer("boden", cobbles(222), -8)
        return s
    banner = crop(castle, 388, 20, 42, 56)
    s.layer("banner", _place(hsv(banner, val=0.9), 252, 166), -19)

    # --- the alchemist's tower on the left -------------------------------------------------------
    s.layer("turm", _tower(castle), -12)

    # --- tower door (Old Dark Castle door in a drawn stone arch) --------------------------------
    s.layer("turmtuer", _tower_door(), -11)

    # --- the Wachstube on the right: town house-c, forge glow in its big arched window ------------
    house = src(os.path.join(TOWN, "environment/props/houses.png"), (465, 74, 220, 177))
    glow = _house_glow(house)
    house = hsv(house, hue=-20, sat=0.5, val=0.66)
    house = vgrad(house, "#1d1d36", "#2a2944", 0, 177, 0.3)
    s.layer("wachstube", _place(house, 280, 45), -10)
    s.layer("wachstube_glut", _place(glow, 280, 45), -9, emissive=True)
    sign = hsv(src(os.path.join(TOWN, "environment/props-sliced/sign.png")), hue=-10, sat=0.7, val=0.8)
    s.layer("schild", _place(sign, 418, 118), -9)

    # --- courtyard floor, wet cobbles and puddles ------------------------------------------------
    floor = cobbles(222)
    floor = puddle(floor, 262, 250, 46, 9, glints=((-14, 6, "#6ad8f0"), (8, 4, "#5c6aa0")))
    floor = puddle(floor, 140, 260, 34, 7, glints=((-6, 5, "#f0a050"),))
    floor = puddle(floor, 410, 262, 52, 8, glints=((-10, 6, "#e8a050"), (12, 3, "#5c6aa0")))
    s.layer("boden", floor, -8)

    # --- props: well, hay wagon (where CHRONOS-7 came down), barrels ------------------------------
    night = lambda im, v=0.78: hsv(im, hue=-12, sat=0.7, val=v)  # noqa: E731
    well = night(src(os.path.join(TOWN, "environment/props-sliced/well.png")))
    s.layer("brunnen", _place(well, 182, 174), -2)
    wagon = night(src(os.path.join(TOWN, "environment/props-sliced/wagon.png")))
    s.layer("heuwagen", _place(wagon, 300, 172), 1)
    barrel = night(src(os.path.join(TOWN, "environment/props-sliced/barrel.png")))
    crate = night(src(os.path.join(TOWN, "environment/props-sliced/crate.png")))
    stuff = blank()
    put(stuff, crate, 396, 196)
    put(stuff, barrel, 404, 200)
    put(stuff, barrel, 420, 204)
    s.layer("faesser", stuff, 0)

    # --- the wall torch between door and guard ----------------------------------------------------
    s.layer("fackel", _place(_torch_big(), 84, 146), -6)
    s.layer("fackel_glut", _place(_flame(), 84, 134), -5, emissive=True)

    # --- guard: in front of the door, or pressed under the lean-to once you know the password -----
    s.layer("vordach", _place(_canopy(), 112, 166), -7)
    g = guard_sprite(0)
    guard = blank()
    put(guard, g, 64, 186)
    put(guard, halberd(68), 64 + 10, 186 + 52 - 68)
    s.layer("wache", guard, 2, toggle=("burg.wache", True))
    side = blank()
    put(side, hsv(flip(guard_sprite(2)), val=0.85), 116, 184)
    put(side, hsv(halberd(68), val=0.85), 116 + 18, 184 + 52 - 68)
    s.layer("wache_beiseite", side, -6, toggle=("burg.wache", False))

    # --- the time portal: CHRONOS-7 seen from 1347, shimmering above the hay ------------------------
    s.effect("portal", "portal", [312, 104, 60, 100], {"tint": "#5ae6ff", "intensity": 1.0, "speed": 1.0}, z=3)

    # --- light and weather -------------------------------------------------------------------------
    s.light("Fackel", 90, 142, "#ffa040", 1.8, 1.9, 36, "fire")
    s.light("Turmfenster", 80, 96, "#ff9450", 0.8, 1.0, 30, "fire_soft")
    s.light("Esse", 380, 196, "#ff7a2a", 1.3, 1.7, 40, "fire")
    s.light("Portal", 342, 156, "#5ae6ff", 1.3, 1.7, 50, "pulse")
    s.light("Blitz", 300, -30, "#b8c8ff", 0.0, 5.0, 80, "storm")
    s.particles_("Regen", "rain", [0, -24, 540, 20], "#9fb0e0", 260, z=6)
    s.particles_("Spritzer", "sparks", [0, 238, 480, 30], "#a8b8e8", 40, z=5)
    s.effect("regenschleier", "rain_sheet", [0, 0, 480, 270], {"tint": "#8090c0", "strength": 0.16, "speed": 9.0}, z=7)
    s.effect("nebel", "fog", [0, 150, 480, 120], {"tint": "#4a5480", "strength": 0.14, "speed": 0.04}, z=4)

    # --- hotspots (later entries win where they overlap) -------------------------------------------
    s.hotspot("himmel", [(114, 0), (480, 0), (480, 42), (300, 44), (230, 30), (114, 46)])
    s.hotspot("turm", [(0, 22), (50, 22), (53, 0), (61, 0), (64, 22), (112, 22), (112, 222), (0, 222)])
    s.hotspot("turmtuer", [(36, 222), (36, 160), (44, 151), (56, 148), (68, 151), (76, 160), (76, 222)])
    s.hotspot("brunnen", [(182, 176), (247, 176), (247, 214), (242, 239), (186, 239), (182, 214)])
    s.hotspot("maschine", [(312, 104), (372, 104), (392, 186), (392, 247), (300, 247), (300, 186)])
    s.hotspot("rechts", [(432, 160), (480, 150), (480, 230), (432, 226)])
    s.hotspot("fackel", [(82, 136), (98, 136), (98, 180), (82, 180)])
    s.hotspot("wache_beiseite", [(112, 170), (134, 172), (156, 186), (156, 238), (112, 238)], art=["wache_beiseite"])
    s.hotspot("wache", [(64, 170), (110, 170), (110, 240), (64, 240)], art=["wache"])
    return s


def _tower_door():
    door = hsv(src(ODC_TILES, (666, 57, 28, 55)), hue=-10, sat=0.8, val=0.85)
    img = blank()
    p = Pen(img)
    x0, y1 = 40, 222
    # recess + arch of light voussoirs
    p.rect(x0 - 2, y1 - 58, 36, 58, "#3d3b52")
    p.ellipse(x0 - 2, y1 - 72, 36, 30, "#3d3b52")
    p.rect(x0, y1 - 56, 32, 56, "#0c0b14")
    p.ellipse(x0, y1 - 70, 32, 28, "#0c0b14")
    put(img, door, x0 + 2, y1 - 55)
    a = arr(img)
    for i, ang in enumerate(np.linspace(np.pi, 2 * np.pi, 9)):
        cx, cy = x0 + 16 + 17 * np.cos(ang), y1 - 57 + 14 * np.sin(ang)
        Pen(img).rect(int(cx) - 1, int(cy) - 1, 3, 3, "#5d5a76" if i % 2 else "#4a4862")
    del a
    p.rect(x0 - 3, y1 - 3, 38, 3, "#4a4862")   # threshold
    return img


def _house_glow(house):
    a = arr(house)
    out = np.zeros_like(a)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    glass = (a[..., 3] > 0) & (b > r) & (b > 60)
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    big = glass & (xs > 60) & (xs < 145) & (ys > 100)
    out[big] = [255, 150, 60, 255]
    out[big & (ys > 150)] = [255, 190, 90, 255]
    dorm = (a[..., 3] > 0) & (r + g + b < 150) & (ys > 32) & (ys < 58) & (((xs > 76) & (xs < 96)) | ((xs > 166) & (xs < 186)))
    out[dorm & (xs < 120)] = [255, 196, 110, 255]
    return img_of(out)


def _torch_big():
    """Iron wall bracket with a pitch torch (drawn in the packs' colours)."""
    img = blank(12, 34)
    p = Pen(img)
    p.rect(5, 6, 3, 22, "#4a2c22")       # wooden shaft
    p.rect(5, 6, 1, 22, "#7a4a2c")
    p.rect(3, 2, 7, 6, "#2a1a1a")        # pitch-soaked head
    p.rect(3, 2, 7, 1, "#5a3a2a")
    p.rect(2, 18, 9, 2, "#2c2c3c")       # bracket ring
    p.rect(1, 20, 2, 8, "#2c2c3c")
    p.rect(0, 26, 3, 6, "#3e3e56")       # wall plate
    return outline(img)


def _flame():
    img = blank(12, 15)
    p = Pen(img)
    p.poly([(6, 0), (9, 4), (11, 9), (9, 14), (2, 14), (0, 9), (3, 5)], "#c0401c")
    p.poly([(6, 2), (9, 7), (8, 14), (3, 14), (2, 9), (4, 6)], "#ff7a2a")
    p.poly([(6, 6), (8, 10), (7, 14), (4, 14), (4, 10)], "#ffb040")
    p.rect(5, 11, 2, 3, "#ffe08a")
    p.px(9, 1, "#ff7a2a")
    return img


def _canopy():
    """Small slate lean-to on two posts against the curtain wall: where the guard shelters."""
    img = blank(60, 72)
    p = Pen(img)
    p.poly([(4, 0), (56, 0), (60, 7), (0, 7)], "#3a3a58")            # slate top, seen slightly from above
    for x in range(4, 58, 5):
        p.line([(x, 1), (x - 2, 6)], "#24243a")
    p.line([(4, 0), (56, 0)], "#5a5c80")
    p.rect(0, 7, 60, 5, "#22223a")                                     # front edge of the slates
    for x in range(0, 60, 4):
        p.rect(x, 11, 3, 1, "#2e2e4a")
    p.rect(1, 12, 58, 3, "#4a2c22")                                    # beam
    p.rect(1, 12, 58, 1, "#7a4a2c")
    for x in (4, 52):                                                  # posts
        p.rect(x, 15, 4, 57, "#3a2420")
        p.rect(x, 15, 1, 57, "#6a4028")
    p.line([(8, 16), (16, 13)], "#4a2c22", 2)
    p.line([(52, 16), (44, 13)], "#4a2c22", 2)
    return outline(img)


def build_hof_backdrop():
    """Flat composite of the courtyard's far layers (used as the view through doors)."""
    sp = build_hof(backdrop=True)
    return sp.flat()


def _place(img, x, y):
    out = blank()
    put(out, img, x, y)
    return out


def _windows(img, seed=3):
    """Finds the small dark window openings inside sunlit facades and returns them as a warm,
    lit layer (some windows stay dark)."""
    a = arr(img)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    facade = (al > 0) & (r > 140) & (r > b + 30)
    cand = (al > 0) & ~facade & (r + g + b < 260)
    h, w = cand.shape
    seen = np.zeros_like(cand)
    out = np.zeros_like(a)
    rng = np.random.default_rng(seed)
    for y0 in range(h):
        for x0 in range(w):
            if not cand[y0, x0] or seen[y0, x0]:
                continue
            stack, pts = [(y0, x0)], []
            seen[y0, x0] = True
            while stack and len(pts) < 80:
                y, x = stack.pop()
                pts.append((y, x))
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < h and 0 <= xx < w and cand[yy, xx] and not seen[yy, xx]:
                        seen[yy, xx] = True
                        stack.append((yy, xx))
            if stack or len(pts) < 3:
                continue
            ys = [q[0] for q in pts]
            xs = [q[1] for q in pts]
            if max(xs) - min(xs) + 1 > 7 or max(ys) - min(ys) + 1 > 12:
                continue
            ring = tot = 0
            for y, x in pts:
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < h and 0 <= xx < w and not cand[yy, xx]:
                        tot += 1
                        ring += facade[yy, xx]
            if tot == 0 or ring / tot < 0.6 or rng.random() < 0.3:
                continue
            col = [255, 200, 120, 255] if rng.random() < 0.7 else [255, 150, 70, 255]
            for y, x in pts:
                out[y, x] = col
    return img_of(out)


def _tower(castle):
    """Alchemist tower: bridge-castle wall segments stacked into a 112 px wide tower with
    crenellations, a lit round window near the top and an iron spike (lightning rod) on the roof."""
    t = blank()
    plain = crop(castle, 288, 84, 80, 150)
    pillar = crop(castle, 256, 84, 16, 150)
    for y in (40, 190):
        put(t, pillar, 0, y)
        put(t, plain, 16, y)
        put(t, pillar, 96, y)
    cap = crop(castle, 288, 64, 80, 20)          # stone cornice under the battlements
    put(t, cap, 16, 34)
    put(t, crop(castle, 256, 64, 16, 20), 0, 34)
    put(t, crop(castle, 256, 64, 16, 20), 96, 34)
    merl = crop(castle, 300, 120, 10, 14)
    for x in range(0, 112, 17):
        put(t, merl, x, 22)
        put(t, crop(castle, 288, 64, 10, 3), x, 21)
    put(t, crop(castle, 188, 86, 48, 66), 32, 64)   # round window, lit from inside
    p = Pen(t)                                    # iron spike (lightning rod)
    p.rect(55, 0, 3, 22, "#1c1c28")
    p.rect(56, 1, 1, 20, "#7a80a0")
    p.px(56, 0, "#c4cae0")
    p.rect(51, 19, 11, 3, "#1c1c28")
    p.rect(52, 19, 9, 1, "#555a78")
    return t


# ---------------------------------------------------------------------------------------------
# burg.schmiede: the guard room with the castle armourer's forge (Gothic Castle hall panels)
# ---------------------------------------------------------------------------------------------
HORROR = os.path.join(PATREON, "Gothic-Horror-Files/PNG/layers/tiles.png")


def flagstones(y0, seed=11, base="#3a3040", light="#4e4250", dark="#110c13"):
    """Large worn flagstones in perspective (drawn; quantized later)."""
    rng = np.random.default_rng(seed)
    img = blank()
    p = Pen(img)
    p.rect(0, y0, W, H - y0, dark)
    y = y0
    while y < H:
        t = (y - y0) / (H - y0)
        sh = int(round(5 + t * 12))
        x = -int(rng.integers(0, 4 * sh))
        while x < W:
            w = int(round(sh * rng.uniform(2.2, 4.0)))
            k = rng.uniform(0.82, 1.12) * (0.55 + 0.45 * t)
            col = tuple(int(min(255, c * k)) for c in hex_rgb(base))
            p.rect(x + 1, y + 1, max(1, w - 2), max(1, sh - 2), col)
            if rng.random() < 0.5:
                p.rect(x + 2, y + 1, max(1, w - 4), 1, light)
            if rng.random() < 0.3 and sh > 7:   # cracks and wear
                cx = x + int(rng.integers(3, max(4, w - 3)))
                p.line([(cx, y + 2), (cx + int(rng.integers(-3, 4)), y + sh - 2)], dark)
            x += w
        y += sh
    return img


def build_schmiede():
    s = Spec("burg.schmiede", ambient="#56567e")
    castle = src(os.path.join(BRIDGE, "Props/castle.png"))
    # --- back wall: the castle's own stone wall, a pillar rhythm and a round window onto the storm --
    wall = blank()
    plain = crop(castle, 288, 0, 80, 230)
    pillar = crop(castle, 256, 0, 16, 230)
    for x in range(-40, W, 96):
        put(wall, plain, x, -16)
        put(wall, pillar, x + 80, -16)
    rnd = crop(castle, 176, 0, 96, 230)
    put(wall, rnd, 352, -16)
    wall = _night_glass(wall, (352 + 12, 60, 70, 70))
    wall = vgrad(wall, "#08070d", "#1c1726", 0, 120, lambda ys: 0.75 * (1 - ys) ** 1.5)
    s.layer("wand", wall, -20)
    # ceiling beams
    beams = blank()
    p = Pen(beams)
    for y, h in ((0, 9), (22, 6)):
        p.rect(0, y, W, h, "#2a1a1c")
        p.rect(0, y + h - 1, W, 1, "#120b10")
        p.rect(0, y, W, 1, "#4a2c26")
    for x in range(20, W, 92):
        p.rect(x, 0, 7, 30, "#24161a")
        p.rect(x, 0, 1, 30, "#3e2622")
    s.layer("balken", beams, -19)
    # open doorway to the courtyard (left)
    s.layer("draussen", _courtyard_glimpse(), -19, emissive=True)
    s.layer("tuerbogen", _doorway(), -18)
    s.layer("boden", flagstones(214), -8)

    # --- the forge (Esse): brick hearth + hood, glowing coal bed ---------------------------------
    forge, glow = _forge(150, 228)
    s.layer("esse", forge, -6)
    s.layer("esse_glut", glow, -5, emissive=True)
    wire = blank()
    put(wire, _wire_coil(), 196, 180)
    s.layer("draht", wire, -4, emissive=True, toggle=("burg.draht", True))
    s.layer("flammen", _place(_forge_flames(), 166, 160), -3, emissive=True)

    # --- props --------------------------------------------------------------------------------------
    warm = lambda im, v=0.8: hsv(im, hue=-6, sat=0.8, val=v)  # noqa: E731
    anvil = blank()
    put(anvil, _anvil(), 286, 192)
    s.layer("amboss", anvil, -3)
    barrel = warm(src(os.path.join(TOWN, "environment/props-sliced/barrel.png")))
    tub = blank()
    put(tub, _water_barrel(barrel), 92, 196)
    s.layer("fass", tub, -3)
    crates = warm(src(os.path.join(TOWN, "environment/props-sliced/crate-stack.png")), 0.7)
    s.layer("kisten", _place(crates, 404, 150), -4)
    rack = blank()
    put(rack, _hammer_rack(), 300, 104)
    s.layer("haemmer", rack, -15)
    s.layer("nagel", _place(_nail(), 272, 112), -15)
    s.layer("zange", _place(_tongs(), 266, 112), -14, toggle=("picked-up:zange", True))
    s.layer("haken", _place(_nail(), 431, 104), -15)
    s.layer("wachplan", _place(_notice(), 424, 104), -14, toggle=("picked-up:wachplan", True))
    weapons = blank()
    put(weapons, _weapon_rack(), 352, 140)
    s.layer("waffen", weapons, -15)
    lamp, lamp_glow = _wall_lantern()
    s.layer("wandlampe", _place(lamp, 404, 92), -15)
    s.layer("wandlampe_licht", _place(lamp_glow, 404, 92), -14, emissive=True)

    # --- light: the forge dominates, cold night at the door and the round window ------------------
    s.light("Esse", 202, 166, "#ff7a2a", 1.6, 2.1, 40, "fire")
    s.light("Glut", 202, 190, "#ff4a1a", 1.0, 1.1, 20, "fire_soft")
    s.light("Fenster", 400, 92, "#b8c8ff", 0.0, 2.2, 60, "storm")
    s.light("Nacht", 30, 168, "#6a80c0", 0.8, 1.4, 40)
    s.light("Wandlampe", 410, 104, "#ffa850", 0.9, 1.2, 30, "fire_soft")
    s.particles_("Funken", "embers", [172, 166, 60, 12], "#ffb040", 28, z=5)
    s.particles_("Staub", "dust", [110, 60, 220, 150], "#ffc890", 14, z=5)
    s.effect("hitze", "heat_haze", [168, 110, 76, 64], {"strength": 0.004}, z=4)
    s.effect("regen_tuer", "rain_sheet", None, {"tint": "#8090c0", "strength": 0.22, "speed": 9.0}, z=-17,
             polygon=[(10, 112), (14, 102), (24, 97), (38, 97), (48, 102), (52, 112), (52, 214), (10, 214)])

    # --- hotspots ---------------------------------------------------------------------------------
    s.hotspot("links", [(6, 214), (6, 108), (14, 96), (30, 91), (46, 96), (56, 108), (56, 214)])
    s.hotspot("esse", [(176, 0), (228, 0), (228, 60), (268, 154), (256, 158), (256, 228), (110, 228), (110, 194), (148, 184),
                       (148, 158), (136, 154), (176, 60)])
    s.hotspot("amboss", [(286, 194), (332, 194), (332, 206), (320, 211), (320, 228), (298, 228), (298, 211), (288, 202)])
    s.hotspot("hammer", [(298, 104), (348, 104), (348, 152), (298, 152)])
    s.hotspot("trog", [(91, 194), (119, 194), (119, 228), (91, 228)])
    s.hotspot("waffen", [(352, 140), (396, 140), (396, 214), (352, 214)])
    s.hotspot("zange", [(264, 110), (284, 110), (284, 164), (264, 164)], art=["zange"])
    s.hotspot("wachplan", [(422, 102), (444, 102), (444, 128), (422, 128)], art=["wachplan"])
    return s


def _wall_lantern():
    img = blank(12, 22)
    p = Pen(img)
    p.rect(0, 16, 3, 6, "#3e3e56")           # wall plate + arm
    p.rect(2, 4, 6, 2, "#2c2c3c")
    p.rect(5, 2, 2, 3, "#2c2c3c")
    p.rect(3, 6, 8, 12, "#2c2c3c")           # cage
    p.rect(3, 6, 8, 1, "#6a6a88")
    p.rect(2, 18, 10, 2, "#2c2c3c")
    img = outline(img)
    glow = blank(12, 22)
    g = Pen(glow)
    g.rect(4, 8, 6, 9, "#c87a30")
    g.rect(5, 9, 4, 7, "#ffb040")
    g.rect(6, 11, 2, 4, "#ffe08a")
    g.rect(7, 7, 1, 11, (0, 0, 0, 0))
    return img, glow


def _anvil():
    img = blank(48, 36)
    p = Pen(img)
    p.rect(14, 18, 18, 18, "#4a2c22")          # tree stump
    p.rect(14, 18, 18, 2, "#7a4a2c")
    for x in (17, 22, 27):
        p.rect(x, 21, 1, 14, "#3a2018")
    p.poly([(2, 4), (12, 2), (40, 2), (44, 4), (40, 8), (32, 9), (30, 13), (34, 18), (12, 18), (16, 13), (14, 9), (8, 8)],
           "#3c3c50")
    p.rect(12, 2, 28, 2, "#8a8ca8")              # polished face
    p.line([(2, 4), (12, 2)], "#6a6c88")
    p.rect(13, 14, 20, 1, "#2a2a3a")
    p.px(24, 6, "#5a5c78")                       # the scratched heart
    p.px(26, 6, "#5a5c78")
    p.px(25, 7, "#5a5c78")
    return outline(img)


def _water_barrel(barrel):
    img = blank(26, 32)
    put(img, barrel, 1, 2)
    p = Pen(img)
    p.ellipse(3, 0, 20, 6, "#2a2a3a")
    p.ellipse(4, 1, 18, 4, "#3e4a66")
    p.rect(8, 2, 6, 1, "#6a7aa0")
    return img


def _hammer_rack():
    img = blank(46, 40)
    p = Pen(img)
    p.rect(0, 2, 46, 4, "#4a2c22")
    p.rect(0, 2, 46, 1, "#7a4a2c")
    for x, ln, hw in ((4, 26, 9), (16, 32, 11), (30, 22, 7), (40, 18, 5)):
        p.rect(x, 6, 2, ln, "#6a4428")
        p.rect(x + 2, 6, 1, ln, "#3a2018")
        p.rect(x - hw // 2 + 1, 6 + ln, hw, 5, "#3c3c50")
        p.rect(x - hw // 2 + 1, 6 + ln, hw, 1, "#7a7c98")
        p.px(x + 1, 3, "#8a8aa8")
    return outline(img)


def _nail():
    img = blank(3, 3)
    Pen(img).rect(1, 0, 1, 2, "#8a8aa8")
    return img


def _tongs():
    img = blank(16, 50)
    p = Pen(img)
    p.line([(7, 2), (3, 48)], "#2c2c3c", 2)
    p.line([(8, 2), (12, 48)], "#2c2c3c", 2)
    p.line([(7, 2), (3, 48)], "#5a5c78")
    p.line([(8, 2), (12, 48)], "#6a6c88")
    p.rect(5, 10, 6, 3, "#3c3c50")              # rivet / hinge
    p.px(7, 11, "#9a9cb8")
    p.rect(6, 0, 4, 3, "#2c2c3c")               # jaws (hanging up)
    return outline(img)


def _notice():
    img = blank(17, 22)
    p = Pen(img)
    p.poly([(1, 2), (15, 1), (16, 20), (2, 21)], "#c8b48a")
    p.poly([(12, 18), (16, 20), (14, 21)], "#9a8462")
    for i, y in enumerate(range(5, 17, 2)):
        p.rect(4, y, 9 - (i % 3), 1, "#5a4a3a")
    p.rect(4, 18, 8, 1, "#8a2a1a")               # underlined password line
    p.rect(7, 1, 2, 2, "#5a5c78")                # nail head
    return outline(img)


def _weapon_rack():
    """Rack with two halberds and a shield (the guards' gear)."""
    img = blank(44, 76)
    p = Pen(img)
    put(img, halberd(70), 4, 2)
    put(img, halberd(64), 16, 8)
    p.rect(0, 50, 34, 3, "#4a2c22")
    p.rect(0, 50, 34, 1, "#7a4a2c")
    p.poly([(26, 20), (42, 20), (42, 36), (34, 46), (26, 36)], "#6a1c22")   # shield
    p.poly([(28, 22), (40, 22), (40, 35), (34, 43), (28, 35)], "#8a2a2a")
    p.rect(33, 23, 2, 18, "#c8a048")
    p.rect(29, 29, 10, 2, "#c8a048")
    return outline(img)


def _forge_flames():
    """Low flame tongues over the coal bed (emissive; the fire light makes them flicker)."""
    img = blank(76, 24)
    p = Pen(img)
    tongues = [(14, 5, 7, -1), (22, 7, 13, 1), (30, 6, 17, -1), (37, 8, 20, 1), (45, 6, 15, 2), (52, 7, 11, -1),
               (59, 5, 7, 1), (26, 4, 9, 2), (48, 4, 9, -2)]
    for x, w, h, lean in tongues:
        tip = (x + w // 2 + lean, 23 - h)
        p.poly([(x, 23), (x + 1, 23 - h // 2), tip, (x + w - 1, 23 - h // 2), (x + w, 23)], "#c0401c")
        p.poly([(x + 1, 23), (x + 2, 23 - h // 2), (tip[0], tip[1] + 3), (x + w - 2, 23 - h // 2), (x + w - 1, 23)],
               "#ff7a2a")
        if h > 10:
            p.poly([(x + 2, 23), (tip[0], 23 - h // 2), (x + w - 2, 23)], "#ffb040")
    p.rect(22, 21, 32, 2, "#ffe08a")
    return img


def _courtyard_glimpse():
    """What one sees through the open door: a slice of the rainy courtyard (from the hof art)."""
    hof = build_hof_backdrop()
    view = blank()
    put(view, tint(hsv(hof.crop((160, 50, 220, 220)), val=0.8), "#28305a", 0.3), 4, 60)
    poly = [(10, 112), (14, 102), (24, 97), (38, 97), (48, 102), (52, 112), (52, 214), (10, 214)]
    return only(view, poly)


def _night_glass(img, box):
    """Turns the bridge castle's warm lit window into night glass (cold, dark blue)."""
    a = arr(img)
    x, y, w, h = box
    sub = a[y:y + h, x:x + w]
    warm = (sub[..., 3] > 0) & (sub[..., 0] > sub[..., 2] + 40)
    lum = sub[..., 0] * 0.4 + sub[..., 1] * 0.6
    sub[warm, 0] = lum[warm] * 0.25
    sub[warm, 1] = lum[warm] * 0.32
    sub[warm, 2] = lum[warm] * 0.55 + 20
    return img_of(a)


def _doorway():
    img = blank()
    p = Pen(img)
    x0, x1, y1 = 10, 52, 214
    p.rect(x0 - 4, 108, x1 - x0 + 8, y1 - 108, "#3e3a52")
    p.ellipse(x0 - 4, 92, x1 - x0 + 8, 34, "#3e3a52")
    for i, ang in enumerate(np.linspace(np.pi, 2 * np.pi, 9)):  # voussoirs
        cx, cy = (x0 + x1) / 2 + 24 * np.cos(ang), 111 + 17 * np.sin(ang)
        p.rect(int(cx) - 2, int(cy) - 1, 4, 3, "#5d5a76" if i % 2 else "#4a4862")
    for yy in range(116, y1, 10):  # jamb stones
        p.rect(x0 - 4, yy, 4, 9, "#4a4862")
        p.rect(x1, yy + 5, 4, 9, "#4a4862")
    img = erase(img, [(x0, 112), (x0 + 4, 102), (x0 + 14, 97), (x1 - 14, 97), (x1 - 4, 102), (x1, 112), (x1, y1), (x0, y1)])
    Pen(img).rect(x0 - 4, y1 - 2, x1 - x0 + 8, 2, "#4a4862")   # threshold
    return img


def _bricks(w, h, val=1.0):
    tile = hsv(src(HORROR, (384, 128, 48, 32)), hue=-8, sat=0.8, val=val * 0.72)
    out = blank(w, h)
    for y in range(0, h, 32):
        for x in range(-(y // 32 % 2) * 24, w, 48):
            put(out, tile, x, y)
    return out


def _forge(x0, base):
    """A smith's hearth: brick body, stone slab, coal bed, a brick hood and flue up into the vault."""
    img = blank()
    glow = blank()
    body = _bricks(104, 40, 0.9)
    put(img, body, x0, base - 40)
    p = Pen(img)
    p.rect(x0 - 3, base - 44, 110, 5, "#5a4a52")      # stone slab
    p.rect(x0 - 3, base - 44, 110, 1, "#8a7478")
    p.rect(x0 - 3, base - 40, 110, 1, "#1e1418")
    # coal bed mound
    p.ellipse(x0 + 8, base - 56, 88, 18, "#1a1214")
    p.rect(x0 + 8, base - 48, 88, 4, "#1a1214")
    # hood: trapezoid of bricks, iron lintel below
    hood = _bricks(132, 96, 0.75)
    hood = vgrad(hood, "#0e0a10", "#3a2420", 0, 96, lambda ys: 0.75 * (1 - ys) + 0.1)
    hood = only(hood, [(0, 96), (132, 96), (92, 0), (40, 0)])
    put(img, hood, x0 - 14, base - 168)
    flue = vgrad(_bricks(52, 80, 0.6), "#0a080c", "#1a1214", 0, 80, 0.7)
    put(img, flue, x0 + 26, base - 236)
    p.rect(x0 - 16, base - 74, 136, 5, "#2c2a3a")       # iron lintel
    p.rect(x0 - 16, base - 74, 136, 1, "#6a6a88")
    for rx in range(x0 - 12, x0 + 120, 14):
        p.px(rx, base - 72, "#8a8aa8")
    # inside of the hearth between lintel and coal: soot-dark back wall
    p.rect(x0 + 2, base - 69, 100, 14, "#140c10")
    # bellows on the left: teardrop of two boards and pleated leather, nozzle into the hearth, lever
    bx, by = x0 - 46, base - 40
    p.poly([(bx, by + 2), (bx + 8, by - 2), (bx + 30, by + 5), (bx + 40, by + 8), (bx + 40, by + 11), (bx + 30, by + 14),
            (bx + 8, by + 20), (bx, by + 16)], "#6a3a26")                         # leather
    for i in range(5):
        xx = bx + 4 + i * 6
        p.line([(xx, by + 1 + i // 2), (xx + 2, by + 9), (xx, by + 17 - i // 2)], "#40221a")
    p.poly([(bx, by + 1), (bx + 8, by - 3), (bx + 40, by + 7), (bx + 8, by + 1)], "#7a5030")   # upper board
    p.line([(bx + 8, by - 3), (bx + 40, by + 7)], "#a87848")
    p.poly([(bx, by + 17), (bx + 8, by + 21), (bx + 40, by + 12), (bx + 8, by + 18)], "#4a2c1e")  # lower board
    p.rect(bx + 40, by + 8, 7, 3, "#3a3a4e")                                       # nozzle
    p.px(bx + 46, by + 9, "#8a8aa8")
    p.line([(bx - 8, by - 14), (bx + 4, by - 1)], "#4a2c22", 2)                    # lever
    p.rect(bx + 8, by + 21, 3, base - by - 21, "#3a2420")                           # trestle
    p.rect(bx + 30, by + 15, 3, base - by - 15, "#3a2420")
    p.rect(bx + 6, base - 10, 28, 2, "#3a2420")
    img = outline(img)
    # glowing coals (emissive)
    g = Pen(glow)
    rng = np.random.default_rng(5)
    for _ in range(170):
        gx = x0 + 12 + int(rng.integers(0, 80))
        gy = base - 54 + int(rng.integers(0, 9))
        if ((gx - (x0 + 52)) / 44) ** 2 + ((gy - (base - 49)) / 7) ** 2 > 1:
            continue
        g.px(gx, gy, ["#7a1c10", "#c0401c", "#ff7a2a", "#ffb040", "#ffe08a"][int(rng.integers(0, 5))])
    for _ in range(24):  # hot back wall reflections
        g.px(x0 + 6 + int(rng.integers(0, 92)), base - 67 + int(rng.integers(0, 10)), "#5a1c14")
    g.rect(x0 + 30, base - 52, 44, 2, "#ffb040")
    g.rect(x0 + 40, base - 53, 24, 1, "#fff0b0")
    return img, glow


def _wire_coil():
    img = blank(24, 10)
    p = Pen(img)
    for i in range(5):
        p.ellipse(i * 3, 1, 10, 7, "#ff9a40")
        p.ellipse(i * 3 + 1, 2, 8, 5, (0, 0, 0, 0))
    p.line([(0, 4), (23, 4)], "#ffd070")
    return img


# ---------------------------------------------------------------------------------------------
# burg.turm: the alchemist's chamber (Old Dark Castle interior + Gothicvania Church pieces)
# ---------------------------------------------------------------------------------------------
ODC_BG = os.path.join(PATREON, "Old-dark-Castle-tileset-Files/PNG/old-dark-castle-interior-background.png")
CHURCH_BG = os.path.join(CHURCH, "ENVIRONMENT/backgrounds.png")
CHURCH_FILL = "#272638"


def violet(img, val=1.0):
    """Old Dark Castle teal/green stone → the church's violet; warm browns (lamp-lit bricks) stay."""
    a = arr(img)
    h, sat, v = _rgb_to_hsv(a[..., :3] / 255.0)
    cold = (h > 60) & (h < 220)
    h2 = np.where(cold, 250 + (h - 180) * 0.3, h - 8)
    sat2 = np.where(cold, sat * 0.62, sat * 0.85)
    v2 = np.clip(v * np.where(cold, 1.3, 1.05) * val, 0, 1)
    a[..., :3] = _hsv_to_rgb(h2, sat2, v2) * 255
    return img_of(a)


def church_piece(box, extra_keys=()):
    return key_out(src(CHURCH_BG, box), (CHURCH_FILL,) + tuple(extra_keys), tol=2)


def build_turm():
    s = Spec("burg.turm", ambient="#5c5a86")
    room = src(ODC_BG, (480, 14, 480, 270))   # variant with the clear (white) window
    glass = _glass_mask(room)
    room = violet(room)
    # open the lower casement of the window: tracery stays, the lattice below swings away
    glass[121:195, 304:357] = True
    ra = arr(room)
    ra[glass, 3] = 0
    room = img_of(ra)
    sky = _storm_view(glass)
    s.layer("fensterblick", sky, -21)
    s.layer("raum", room, -20)
    s.layer("blitzableiter", _rod(), -19)
    s.layer("sims", _sill(), -18)

    # --- furniture and the alchemist's things ----------------------------------------------------
    s.layer("regal", _place(_shelf(), 14, 104), -10)
    s.layer("tisch", _place(_table(), 96, 186), -9)
    s.layer("destille", _place(_alembic(), 100, 146), -8)
    s.layer("destille_glut", _place(_burner_glow(), 112, 176), -7, emissive=True)
    s.layer("glaskolben", _place(_flask(), 158, 168), -8, toggle=("picked-up:glaskolben", True))
    s.layer("pult", _place(_lectern(), 206, 160), -8)
    candles_l = church_piece((34, 154, 42, 34))
    candles_r = church_piece((110, 146, 50, 42))
    stand = church_piece((332, 136, 32, 56))
    deco = blank()
    put(deco, candles_r, 250, 196)
    put(deco, stand, 252, 150)
    put(deco, candles_l, 384, 202)
    s.layer("kerzen", deco, -6)
    s.layer("kerzen_licht", _flames_of(deco), -5, emissive=True)
    s.layer("kerzen_schein", _halo(_flames_of(deco)), -4, additive=True)
    s.layer("laterne_licht", _flames_of(only(room, [(84, 136), (112, 136), (112, 170), (84, 170)]), lamp=True), -19,
            emissive=True)
    s.layer("treppe", _stairwell(), -5)
    s.layer("kraeuter", _herbs(), -12)
    s.layer("sternkarte", _place(_star_chart(), 118, 50), -15)
    s.layer("blitz_rest", _rod_glow(), -17, additive=True, toggle=("burg.blitz", False))

    # --- light: lantern and candles warm, the storm cold through the open window ------------------
    win = [(304, 121), (304, 76), (314, 62), (330, 56), (346, 62), (357, 76), (357, 195), (304, 195)]
    s.light("Laterne", 98, 150, "#ffb060", 1.2, 1.6, 40, "fire_soft")
    s.light("Brenner", 122, 180, "#ff7030", 0.6, 0.6, 30, "fire")
    s.light("Kerzen", 266, 192, "#ffa850", 1.1, 1.4, 30, "fire")
    s.light("Kerzen2", 404, 206, "#ffa850", 0.7, 1.0, 30, "fire")
    s.light("Fensterlicht", 330, 140, "#6a7ad0", 0.6, 2.2, 60)
    s.light("Sturm", 330, 90, "#b8c8ff", 0.0, 3.5, 80, "storm")
    s.light("Nachgluehen", 341, 70, "#80b0ff", 0.9, 0.9, 30, "pulse", toggle=("burg.blitz", False))
    s.particles_("Staub", "dust", [60, 80, 240, 150], "#ffe0b0", 16, z=5)
    s.particles_("Blasen", "bubbles", [146, 170, 8, 3], "#80e080", 6, z=5)
    s.effect("regen", "rain_sheet", None, {"tint": "#8090c0", "strength": 0.25, "speed": 9.0}, z=-20, polygon=win)
    s.effect("lichtschacht", "light_shaft", None, {"tint": "#9fb4ff", "strength": 0.11, "angle": -0.15, "speed": 0.1},
             z=4, polygon=[(304, 121), (357, 121), (410, 262), (262, 262)])

    # --- hotspots ---------------------------------------------------------------------------------
    s.hotspot("regal", [(12, 102), (80, 102), (80, 224), (12, 224)])
    s.hotspot("destille", [(100, 146), (150, 146), (156, 168), (156, 186), (100, 186)])
    s.hotspot("glaskolben", [(156, 166), (176, 166), (176, 188), (156, 188)], art=["glaskolben"])
    s.hotspot("buch", [(204, 152), (250, 148), (250, 172), (230, 176), (230, 224), (214, 224), (214, 176), (204, 176)])
    s.hotspot("blitzableiter", [(300, 199), (300, 74), (312, 58), (330, 50), (348, 58), (362, 74), (362, 199)])
    s.hotspot("treppe", [(392, 228), (480, 214), (480, 270), (390, 270)])
    return s


def _rod():
    """The iron lightning rod outside the window and the wire to the eyelet on the sill."""
    img = blank()
    p = Pen(img)
    x = 340
    p.rect(x, 64, 2, 132, "#141422")
    p.rect(x, 64, 1, 132, "#5a5e80")
    p.poly([(x - 1, 64), (x + 1, 52), (x + 3, 64)], "#141422")
    p.px(x + 1, 54, "#c4cae0")
    for y in (110, 160):  # wall brackets
        p.rect(x + 2, y, 8, 2, "#141422")
    p.line([(x, 150), (330, 176), (324, 192)], "#9a5a30")   # copper wire down to the eyelet
    p.line([(x, 151), (330, 177)], "#5a3020")
    return img


def _sill():
    img = blank()
    p = Pen(img)
    p.rect(298, 194, 66, 5, "#4a4666")
    p.rect(298, 194, 66, 1, "#7a76a0")
    p.rect(298, 198, 66, 1, "#16141f")
    p.ellipse(320, 189, 7, 7, "#2a2a3a")    # eyelet (Öse)
    p.ellipse(322, 191, 3, 3, (0, 0, 0, 0))
    p.px(321, 190, "#9a9cc0")
    return img


def _rod_glow():
    img = blank()
    p = Pen(img)
    p.rect(339, 56, 4, 30, (60, 90, 160, 255))
    p.rect(340, 52, 2, 60, (120, 170, 255, 255))
    p.rect(340, 52, 1, 6, (230, 240, 255, 255))
    return img


def _shelf():
    """Tall wooden shelf with labelled flasks: dragon blood, moon dew, DO NOT DRINK."""
    img = blank(64, 120)
    p = Pen(img)
    p.rect(0, 0, 4, 118, "#4a2c22")
    p.rect(60, 0, 4, 118, "#3a2018")
    p.rect(4, 2, 56, 114, "#1e1418")
    for y in (30, 62, 94, 114):
        p.rect(0, y, 64, 4, "#5a3424")
        p.rect(0, y, 64, 1, "#8a5a38")
    rng = np.random.default_rng(4)
    liquids = ["#a01c22", "#c8d8f0", "#3aa040", "#d08a2a", "#6a3aa0", "#2a8ab0", "#e0c050"]
    for y in (30, 62, 94):
        x = 6
        while x < 56:
            w = int(rng.integers(5, 9))
            h = int(rng.integers(9, 20))
            col = liquids[int(rng.integers(0, len(liquids)))]
            if rng.random() < 0.25:  # a book lying / standing
                p.rect(x, y - h, 3, h, ["#6a1c22", "#2a3a6a", "#3a5a2a"][int(rng.integers(0, 3))])
                x += 4
                continue
            p.rect(x + w // 2 - 1, y - h, 2, 3, "#8a8ca8")            # neck
            p.rect(x, y - h + 3, w, h - 3, "#3a3a52")                 # glass
            p.rect(x + 1, y - h + 3 + (h - 3) // 3, w - 2, (h - 3) - (h - 3) // 3, col)
            p.rect(x + 1, y - h + 4, 1, h - 6, "#c8cce0")             # glint
            p.rect(x + 1, y - h // 2, w - 2, 2, "#d8c8a0")            # label
            x += w + 1
    p.rect(8, 108, 10, 6, "#8a8ca8")                                   # skull-ish jar at the bottom
    p.rect(26, 104, 14, 10, "#5a3424")
    return outline(img)


def _table():
    img = blank(84, 36)
    p = Pen(img)
    p.rect(0, 0, 84, 5, "#5a3424")
    p.rect(0, 0, 84, 1, "#8a5a38")
    p.rect(0, 5, 84, 2, "#2a1814")
    p.rect(4, 7, 4, 29, "#3a2018")
    p.rect(76, 7, 4, 29, "#3a2018")
    p.rect(8, 24, 68, 2, "#3a2018")
    return outline(img)


def _alembic():
    """Copper still over a little brazier, glass retort and a tube to a receiving flask."""
    img = blank(60, 42)
    p = Pen(img)
    p.rect(12, 30, 18, 10, "#2c2c3c")                 # brazier
    p.rect(12, 30, 18, 1, "#6a6a88")
    p.ellipse(8, 12, 26, 20, "#5a3020")               # copper pot
    p.ellipse(10, 14, 12, 10, "#7a4428")
    p.ellipse(11, 15, 5, 4, "#a8603a")
    p.rect(17, 4, 8, 9, "#5a3020")
    p.rect(18, 4, 2, 9, "#8a5030")
    p.line([(24, 6), (44, 14), (48, 24)], "#a8b8d0")  # tube
    p.line([(24, 5), (44, 13)], "#5a6a88")
    p.ellipse(42, 24, 14, 14, "#3a4a6a")              # receiving flask
    p.ellipse(44, 30, 10, 7, "#3aa040")
    p.px(45, 27, "#e0e8ff")
    return outline(img)


def _burner_glow():
    img = blank(18, 6)
    p = Pen(img)
    p.rect(2, 2, 14, 3, "#c0401c")
    p.rect(4, 1, 10, 2, "#ff7a2a")
    p.rect(7, 0, 4, 2, "#ffd070")
    return img


def _flask():
    img = blank(16, 20)
    p = Pen(img)
    p.rect(6, 0, 4, 7, "#6a7aa0")
    p.rect(5, 0, 6, 1, "#9aaad0")
    p.ellipse(1, 5, 14, 14, "#4a5a80")
    p.ellipse(3, 7, 10, 10, "#2c3452")
    p.rect(4, 8, 2, 3, "#e0e8ff")
    p.px(7, 2, "#e0e8ff")
    return outline(img)


def _lectern():
    """Reading desk with the alchemist's open book."""
    img = blank(42, 64)
    p = Pen(img)
    p.poly([(2, 14), (40, 6), (40, 12), (2, 20)], "#5a3424")     # slanted desk
    p.line([(2, 14), (40, 6)], "#8a5a38")
    p.rect(18, 16, 6, 42, "#4a2c22")                              # post
    p.rect(18, 16, 2, 42, "#6a4028")
    p.rect(8, 58, 26, 5, "#3a2018")                               # foot
    p.rect(8, 58, 26, 1, "#6a4028")
    p.poly([(4, 12), (21, 8), (21, 2), (5, 6)], "#e0d0a8")       # left page
    p.poly([(21, 8), (39, 4), (38, -1), (21, 2)], "#d0c098")      # right page
    for i in range(4):
        p.line([(7, 8 + i), (18, 5 + i)], "#7a6a52") if i % 2 == 0 else None
        p.line([(24, 5 + i), (35, 2 + i)], "#7a6a52") if i % 2 == 1 else None
    p.rect(20, 2, 1, 7, "#8a7a5a")
    p.line([(10, 10), (14, 9)], "#8a2a1a")                        # red initial
    return outline(img)


def _stairwell():
    """Spiral stair down at the bottom right: the church pack's stone balustrade (with its candle)
    around an opening in the floor, the first steps disappearing into the dark."""
    img = blank()
    rail = church_tile((192, 92, 80, 52))
    put(img, rail, 404, 192)
    p = Pen(img)
    p.poly([(398, 246), (480, 244), (480, 270), (394, 270)], "#07060c")
    for i, col in enumerate(("#45415e", "#312e48", "#211f33")):
        y = 247 + i * 8
        p.rect(404 + i * 6, y, 76 - i * 6, 6, col)
        p.rect(404 + i * 6, y, 76 - i * 6, 1, "#6e6a92" if i == 0 else "#4a4666")
    p.poly([(394, 270), (398, 246), (403, 246), (399, 270)], "#4a4666")                 # stone rim
    p.line([(398, 246), (480, 244)], "#7a76a0")
    return img


def church_tile(box):
    return src(os.path.join(CHURCH, "ENVIRONMENT/tileset.png"), box)


def _flames_of(img, lamp=False):
    """Emissive copy of the flame (and for lanterns: the lit glass) pixels of a piece."""
    a = arr(img)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if lamp:
        sel = (a[..., 3] > 0) & (r > 150) & (g > 110)
    else:
        sel = (a[..., 3] > 0) & (r > 150) & (r > g + 50) & (r > b + 60)
    out = np.zeros_like(a)
    out[sel] = a[sel]
    out[sel, :3] = np.minimum(255, a[sel, :3] * 1.15)
    return img_of(out)


def _halo(img, color=(90, 40, 10)):
    """Soft additive 1-2 px halo around flame pixels (candles are tiny at 1x)."""
    m = arr(img)[..., 3] > 0
    g = np.zeros(m.shape, np.float32)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            if abs(dx) + abs(dy) <= 2:
                g += np.roll(np.roll(m, dy, 0), dx, 1) * (1.0 if abs(dx) + abs(dy) <= 1 else 0.5)
    g = np.clip(g / 3, 0, 1) * ~m
    out = np.zeros(m.shape + (4,), np.float32)
    out[..., :3] = np.array(color, np.float32) * g[..., None]
    out[..., 3] = (g > 0) * 255
    return img_of(out)


def _herbs():
    """A beam under the vault with bundles of drying herbs."""
    img = blank()
    p = Pen(img)
    p.rect(0, 26, 240, 6, "#3a2420")
    p.rect(0, 26, 240, 1, "#6a4028")
    p.rect(0, 31, 240, 1, "#140c10")
    rng = np.random.default_rng(12)
    for x in (20, 52, 92, 184, 222):
        L = int(rng.integers(4, 9))
        p.line([(x, 32), (x, 32 + L)], "#a89a6a")
        stem, leaf = [("#7a8a4a", "#a8c060"), ("#9a8248", "#d0b860"), ("#7a5a7a", "#c090b8")][int(rng.integers(0, 3))]
        p.rect(x - 2, 32 + L, 5, 3, "#8a6a3a")                       # twine knot
        for k in range(-4, 5, 2):                                      # stalks fanning downwards
            p.line([(x, 34 + L), (x + k, 34 + L + 14 + abs(k))], stem)
        for _ in range(16):
            dx = int(rng.integers(-5, 6))
            p.px(x + dx, 36 + L + int(rng.integers(4, 16)) + abs(dx) // 2, leaf)
    return outline(img)


def _star_chart():
    img = blank(40, 44)
    p = Pen(img)
    p.poly([(1, 2), (38, 0), (39, 41), (2, 43)], "#b8a47a")
    p.ellipse(6, 6, 28, 28, "#8a7652")
    p.ellipse(8, 8, 24, 24, "#b8a47a")
    p.ellipse(15, 15, 10, 10, "#8a7652")
    p.ellipse(17, 17, 6, 6, "#c87a48")
    for x, y in ((9, 12), (28, 10), (31, 26), (12, 29), (20, 7), (25, 31)):
        p.px(x, y, "#3a2a6a")
    p.line([(9, 12), (20, 7), (28, 10)], "#6a5a8a")
    p.rect(6, 37, 26, 1, "#6a5a3a")
    return outline(img)


def _glass_mask(img):
    a = arr(img)
    return (a[..., 0] > 200) & (a[..., 1] > 200) & (a[..., 2] > 200)


def storm_sky():
    """The storm sky shared by courtyard and tower window: the town clouds, regraded to night."""
    clouds = crop(src(os.path.join(TOWN, "environment/layers/background.png")), 0, 0, 384, 200)
    clouds = hsv(clouds, hue=-115, sat=0.55, val=0.62, gamma=1.25)
    sky = blank()
    put(sky, tile_x(clouds, W + 192).crop((60, 0, 60 + W, 200)), 0, 0)
    return vgrad(sky, "#0a0b18", "#2a2c4c", 0, 120, lambda ys: 0.55 * (1 - ys))


def _storm_view(mask):
    """Storm sky seen through the tower window (brighter: lit by the lightning), cut to the glass."""
    view = blank()
    put(view, hsv(storm_sky(), val=1.35), -40, 20)
    a = arr(view)
    a[~mask, 3] = 0
    return img_of(a)


# ---------------------------------------------------------------------------------------------
# export
# ---------------------------------------------------------------------------------------------
def export(spec, palette):
    room = Room(spec.scene_id, palette=None, ambient=spec.ambient)
    room.quantize = False
    room.source = "gothicvania"
    for L in spec.layers:
        img = L["img"]
        if L["quant"]:
            img = quantize(img, palette, L["dither"])
        a = np.array(img.convert("RGBA"))
        lay = room.layer(L["name"], z=L["z"], emissive=L["emissive"], additive=L["additive"], crop=True,
                         toggle=L["toggle"], normal=False)
        lay.rgb[:] = a[..., :3] / 255.0
        lay.alpha[:] = (a[..., 3] > 127).astype(np.float32)
    for li in spec.lights:
        room.light(li["name"], li["x"], li["y"], li["color"], li["energy"], li["scale"], li["height"],
                   li["flicker"], li["toggle"])
    for pa in spec.particles:
        room.emit_particles(pa["name"], pa["preset"], pa["rect"], pa["color"], pa["amount"], pa["z"], pa["toggle"])
    for e in spec.effects:
        rect = e["rect"] or _bbox(e["polygon"])
        room.shader_rect(e["name"], e["shader"], rect, e["params"], e["z"], toggle=e["toggle"],
                         polygon=e["polygon"])
    for h in spec.hotspots:
        room.hotspot(h["id"], h["polygon"], h["art"])
    out = room.export()
    for f in os.listdir(out):  # stale import sidecars of removed PNGs
        if f.endswith(".png.import") and not os.path.exists(os.path.join(out, f[:-7])):
            os.remove(os.path.join(out, f))
    return out


def build_all():
    return [build_hof(), build_schmiede(), build_turm()]


def main(argv):
    preview = argv[argv.index("--preview") + 1] if "--preview" in argv else None
    specs = build_all()
    palette = area_palette(specs)
    os.makedirs(os.path.dirname(PALETTE_GPL), exist_ok=True)
    save_palette_gpl(palette, PALETTE_GPL, "CHRONOS-7 Burg (Gothicvania)")
    for sp in specs:
        export(sp, palette)
        if preview:
            os.makedirs(preview, exist_ok=True)
            q = Spec(sp.scene_id, sp.ambient)
            q.layers = [dict(L, img=quantize(L["img"], palette, L["dither"]) if L["quant"] else L["img"])
                        for L in sp.layers]
            name = sp.scene_id.replace(".", "_")
            q.flat().resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(preview, f"{name}.png"))
    if "--no-stages" not in argv:
        import subprocess
        for stage in ("normals.py", "pxo.py"):
            subprocess.run([sys.executable, os.path.join(ART, "stages", stage), "burg"], check=True)


# fixed accents the scenes need even though they cover few pixels (liquids, fire, portal, copper)
ACCENTS = ["#ffe08a", "#ff7a2a", "#c0401c", "#3aa040", "#a01c22", "#5ae6ff", "#2a8ab0", "#c87a48"]


def area_palette(specs):
    """One palette for all Burg rooms: k-means over the *distinct* colours of every quantized layer
    (each weighted by the square root of its pixel count, so the dark majority does not eat the
    highlights), plus a few fixed accents."""
    px = []
    for sp in specs:
        for L in sp.layers:
            if L["quant"]:
                a = np.array(L["img"]).reshape(-1, 4)
                px.append(a[a[:, 3] > 0][:, :3])
    px = np.concatenate(px)
    cols, counts = np.unique(px, axis=0, return_counts=True)
    reps = np.ceil(np.sqrt(counts)).astype(int)
    sample = np.repeat(cols, reps, axis=0)
    side = int(np.ceil(np.sqrt(len(sample))))
    pad = np.zeros((side * side, 4), np.uint8)
    pad[:len(sample), :3] = sample
    pad[:len(sample), 3] = 255
    img = Image.fromarray(pad.reshape(side, side, 4), "RGBA")
    base = kmeans_palette([img], PALETTE_COLORS - len(ACCENTS))
    acc = np.array([hex_rgb(c) for c in ACCENTS], np.uint8)
    pal = np.concatenate([base, acc])
    return pal[np.argsort(pal.astype(int).sum(1))]


def _bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]


if __name__ == "__main__":
    main(sys.argv[1:])
