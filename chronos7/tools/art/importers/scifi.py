#!/usr/bin/env python3
"""Sci-fi epochs from free assets: lab 2026, the CHRONOS-7 cockpit and Station Aurelia 2287.

  python3 tools/art/importers/scifi.py               # rebuild all lab, cockpit and station rooms (+ stages)
  python3 tools/art/importers/scifi.py --preview DIR  # also write flat previews (layers composited, no lights)
  python3 tools/art/importers/scifi.py --no-stages    # skip Laigter normals and Pixelorama projects

Source: technopeasant, "Retro-futuristic Spaceship Backdrops" (CC0, 20 first-person rooms at 1920x1080 =
exactly 4x 480x270, posterized public-domain photos in cyan/violet). Cockpit window views are cropped from
knik1985's pixel jungle (CC-BY 3.0), ansimuz's Gothicvania town (CC0) and the pack's Porthole/Space/Laboratory.
Planet: ansimuz "Space Background" (CC0). Credits: docs/credits/scifi.md.

Pipeline per room: downscale_photo (exact /4) -> night grade -> props painted at 480x270 -> quantize to ONE
shared sci-fi palette (kmeans over all six source rooms, art_src/palettes/scifi_assets.gpl) -> layers,
lights, particles, shader effects and hotspots via pixelkit.room.Room -> stages/normals.py + stages/pxo.py.
Holo overlays (cockpit UI, screens, lamps) may use the few extra accent colours at the end of the palette.
"""
from __future__ import annotations

import argparse
import glob
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
ROOT = os.path.abspath(os.path.join(ART, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, ART)

from common import (ASSETS, W, H, load, crop, downscale_photo, kmeans_palette, quantize,  # noqa: E402
                    grade, cutout, save_palette_gpl)
from pixelkit.canvas import Layer  # noqa: E402
from pixelkit.font import text as font_text, text_width  # noqa: E402
from pixelkit.room import Room, room_dir  # noqa: E402

PACK = os.path.join(ASSETS, "_packs", "retro-futuristic-spaceship-backdrops", "x")
JUNGLE = os.path.join(ASSETS, "03-jungle-volcano", "A-knik1985-pixel-jungle", "composite_512x288.png")
GOTHIC = os.path.join(ASSETS, "06-castle-courtyard-night", "B-ansimuz-gothicvania-town", "composite.png")
PLANET = os.path.join(ASSETS, "12-space", "A-ansimuz-space-background", "parallax-space-big-planet.png")
PALETTE_GPL = os.path.join(ROOT, "art_src", "palettes", "scifi_assets.gpl")
AREAS = ("lab", "cockpit", "station")

# Holo accents (only for emissive overlays): cyan, ice, amber, magenta, green, red.
ACCENTS = np.array([[90, 230, 255], [214, 250, 255], [255, 198, 90], [255, 79, 216], [108, 255, 120],
                    [255, 74, 58]], np.uint8)
CYAN, ICE, AMBER, MAGENTA, GREEN, RED = [tuple(int(v) for v in c) for c in ACCENTS]

PAL: np.ndarray = None       # base palette (kmeans), set by build_palette()
FULL: np.ndarray = None      # base + accents
MONITOR: np.ndarray = None   # base + cyan, ice, amber, green (window views)


# ---------------------------------------------------------------------------------------------
# image helpers (own; common.py stays untouched)
# ---------------------------------------------------------------------------------------------
def photo(name: str) -> Image.Image:
    """A pack backdrop, downscaled by exactly 4 (1920x1080 -> 480x270)."""
    img = load(os.path.join(PACK, f"{name}.png"))
    assert img.size == (W * 4, H * 4), (name, img.size)
    return downscale_photo(img)


def arr(img: Image.Image) -> np.ndarray:
    return np.array(img.convert("RGBA")).astype(np.float32)


def img_of(a: np.ndarray) -> Image.Image:
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def night(img: Image.Image, gamma=1.0, vignette=0.0, cx=0.5, cy=0.45, floor_dark=0.0, floor_y=200) -> Image.Image:
    """Darkens mid-tones (gamma), the edges (vignette) and optionally the floor below floor_y."""
    a = arr(img)
    rgb = a[..., :3] / 255.0
    rgb = rgb ** gamma
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    if vignette:
        d = np.sqrt(((xx / W - cx) * 1.25) ** 2 + ((yy / H - cy) * 1.6) ** 2)
        rgb *= np.clip(1.0 - vignette * np.clip(d - 0.25, 0, None) ** 1.3, 0.25, 1.0)[..., None]
    if floor_dark:
        f = np.clip((yy - floor_y) / max(1, H - floor_y), 0, 1)
        rgb *= (1.0 - floor_dark * f)[..., None]
    a[..., :3] = np.clip(rgb * 255.0, 0, 255)
    return img_of(a)


def saturate(img: Image.Image, amount: float) -> Image.Image:
    """Pushes colours away from their grey value (keeps the cyan/violet split of the posterized photos)."""
    a = arr(img)
    grey = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = grey + (a[..., :3] - grey) * amount
    return img_of(a)


def shade_region(img: Image.Image, polygon, factor) -> Image.Image:
    """Multiplies the pixels inside polygon by factor (scalar or RGB triple)."""
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in polygon], fill=255)
    m = np.array(mask) > 0
    a = arr(img)
    a[m, :3] *= np.array(factor if isinstance(factor, (tuple, list)) else (factor,) * 3, np.float32)
    return img_of(a)


def q(img: Image.Image, dither=0.0, palette=None) -> Image.Image:
    return quantize(img, PAL if palette is None else palette, dither)


def nearest(rgb) -> tuple:
    """Nearest base-palette colour (painting props in palette colours keeps them crisp)."""
    d = ((PAL.astype(np.int32) - np.array(rgb, np.int32)) ** 2).sum(1)
    return tuple(int(v) for v in PAL[d.argmin()])


def blank() -> Image.Image:
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def text(img: Image.Image, s: str, x: int, y: int, color, scale=1) -> int:
    """5-px pixelkit font onto a PIL image; returns the end x."""
    lay = Layer("t")
    end = font_text(lay, s, x, y, "#%02x%02x%02x" % tuple(color[:3]), scale=scale)
    a = arr(img)
    sel = lay.alpha > 0.5
    a[sel, :3] = np.array(color[:3], np.float32)
    a[sel, 3] = 255
    img.paste(img_of(a))
    return end


def text_c(img, s, cx, y, color, scale=1):
    return text(img, s, int(round(cx - text_width(s) * scale / 2)), y, color, scale)


def checker_fill(img: Image.Image, box, color, phase=0):
    """50 % pixel checkerboard: reads as translucent glass without semi-transparent pixels."""
    x0, y0, x1, y1 = box
    a = np.array(img)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    sel = ((xx + yy + phase) % 2) == 0
    sub = a[y0:y1, x0:x1]
    sub[sel] = list(color[:3]) + [255]
    a[y0:y1, x0:x1] = sub
    img.paste(Image.fromarray(a, "RGBA"))


def ellipse_pts(cx, cy, rx, ry, n=16, start=0.0):
    return [(round(cx + rx * math.cos(start + 2 * math.pi * i / n), 1), round(cy + ry * math.sin(start + 2 * math.pi * i / n), 1))
            for i in range(n)]


def rect_pts(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def glow(size, color, radius, falloff=2.0, steps=5):
    """Stepped radial glow sprite (additive layers): concentric bands, no smooth gradient."""
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - (w - 1) / 2) / (w / 2)) ** 2 + ((yy - (h - 1) / 2) / (h / 2)) ** 2)
    v = np.clip(1 - d, 0, 1) ** falloff
    v = np.floor(v * steps) / steps
    a = np.zeros((h, w, 4), np.float32)
    a[..., :3] = np.array(color, np.float32) * v[..., None]
    a[..., 3] = np.where(v > 0, 255, 0)
    return img_of(a)


# ---------------------------------------------------------------------------------------------
# palette
# ---------------------------------------------------------------------------------------------
SOURCES = {"lab": "Laboratory", "cockpit": "Shuttle", "bucht": "Propulsion", "kontrolle": "Bridge",
           "reaktor": "Engineroom", "terminal": "Terminal"}

GRADES = {
    # tint, lift, contrast, saturation, gamma, vignette, floor_dark
    "lab": dict(tint=(0.94, 0.95, 1.0), lift=(-4, -4, 2), contrast=1.1, sat=1.25, gamma=1.3, vignette=1.0, floor_dark=0.35),
    "cockpit": dict(tint=(0.92, 0.96, 1.0), lift=(-6, -4, 0), contrast=1.12, sat=1.2, gamma=1.25, vignette=0.9, floor_dark=0.5),
    "bucht": dict(tint=(0.95, 0.95, 1.0), lift=(-4, -4, 2), contrast=1.1, sat=1.2, gamma=1.25, vignette=0.9, floor_dark=0.45),
    "kontrolle": dict(tint=(0.95, 0.95, 1.0), lift=(-4, -4, 2), contrast=1.1, sat=1.2, gamma=1.3, vignette=0.9, floor_dark=0.45),
    "reaktor": dict(tint=(0.98, 0.92, 1.0), lift=(-2, -6, 4), contrast=1.12, sat=1.25, gamma=1.3, vignette=1.0, floor_dark=0.4),
    "terminal": dict(tint=(0.94, 0.96, 1.0), lift=(-4, -4, 2), contrast=1.1, sat=1.2, gamma=1.3, vignette=1.0, floor_dark=0.4),
}


def graded(key: str) -> Image.Image:
    g = GRADES[key]
    img = saturate(grade(photo(SOURCES[key]), g["tint"], g["lift"], g["contrast"]), g["sat"])
    return night(img, g["gamma"], g["vignette"], floor_dark=g["floor_dark"], floor_y=170)


def build_palette(photos: dict) -> None:
    global PAL, FULL
    PAL = kmeans_palette(list(photos.values()), colors=42, seed=7)
    # order dark -> light for a readable swatch
    PAL = PAL[np.argsort(PAL.astype(np.int32).sum(1))]
    FULL = np.concatenate([PAL, ACCENTS])
    global MONITOR
    MONITOR = np.concatenate([PAL, ACCENTS[[0, 1, 2, 4]]])     # screens: no red/magenta
    os.makedirs(os.path.dirname(PALETTE_GPL), exist_ok=True)
    save_palette_gpl(FULL, PALETTE_GPL, "CHRONOS-7 sci-fi (technopeasant backdrops, 42 + 6 holo accents)")


# ---------------------------------------------------------------------------------------------
# manifest helpers
# ---------------------------------------------------------------------------------------------
def new_room(scene_id, ambient, script=None) -> Room:
    room = Room(scene_id, None, ambient=ambient, script=script)
    room.quantize = False          # layers arrive quantized (shared palette)
    room.source = "technopeasant-backdrops"
    return room


def add(room: Room, name: str, img: Image.Image, z=0, emissive=False, additive=False, crop=True, toggle=None):
    """Adds a finished RGBA image as a layer. Lit layers get Laigter normals from the diffuse (stage)."""
    lay = room.layer(name, z=z, emissive=emissive, additive=additive, crop=crop, toggle=toggle, normal=False)
    a = np.array(img.convert("RGBA")).astype(np.float32)
    lay.rgb = a[..., :3] / 255.0
    lay.alpha = (a[..., 3] > 127).astype(np.float32)
    return lay


def fx_poly(room: Room, name, shader, polygon, params, z=4, toggle=None):
    """Shader effect on a polygon (the manifest also carries its bounding rect)."""
    xs, ys = [p[0] for p in polygon], [p[1] for p in polygon]
    rect = (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))
    room.shader_rect(name, shader, rect, params=params, z=z, toggle=toggle, polygon=polygon)


def clean_room_dir(scene_id):
    """Room.export deletes stale PNG/JSON; drop the orphaned Godot .import files and old normal maps too."""
    d = room_dir(scene_id)
    if not os.path.isdir(d):
        return
    for f in os.listdir(d):
        p = os.path.join(d, f)
        if f.endswith(".import") and not os.path.exists(p[:-len(".import")]):
            os.remove(p)


def export(room: Room):
    room.export()
    clean_room_dir(room.scene_id)
    return room


# ---------------------------------------------------------------------------------------------
# rooms (filled in below)
# ---------------------------------------------------------------------------------------------
ROOM_BUILDERS = []


def builder(fn):
    ROOM_BUILDERS.append(fn)
    return fn


# ---------------------------------------------------------------------------------------------
# LAB 2026 (Laboratory.png): night, a hanging work lamp, the field generator of CHRONOS-7
# ---------------------------------------------------------------------------------------------
def draw_window_night(d: ImageDraw.ImageDraw, box):
    """Night window: aluminium frame, dark glass, a city skyline and a radio mast (lights: own layer)."""
    x0, y0, x1, y1 = box
    d.rectangle(box, fill=(150, 160, 200))
    d.rectangle((x0 + 2, y0 + 2, x1 - 2, y1 - 2), fill=(10, 14, 34))
    for i, y in enumerate(range(y0 + 3, y1 - 2)):
        t = i / max(1, (y1 - y0 - 5))
        d.line((x0 + 3, y, x1 - 3, y), fill=(int(10 + 22 * t), int(14 + 26 * t), int(34 + 40 * t)))
    # skyline
    sky = [(0, 30), (5, 26), (9, 34), (14, 22), (19, 28), (23, 19), (27, 31), (31, 24), (35, 30)]
    for (ox, top), (nx, _) in zip(sky, sky[1:] + [(x1 - x0 - 3, 0)]):
        d.rectangle((x0 + 3 + ox, y0 + top, x0 + 3 + nx - 1, y1 - 3), fill=(6, 8, 20))
    mx = x0 + 3 + 15
    d.line((mx, y0 + 9, mx, y0 + 22), fill=(40, 44, 70))
    d.line((mx - 2, y0 + 22, mx, y0 + 12), fill=(30, 34, 60))
    d.line((mx + 2, y0 + 22, mx, y0 + 12), fill=(30, 34, 60))
    # mullions and sill
    cx, cy = (x0 + x1) // 2, y0 + (y1 - y0) * 2 // 5
    d.line((cx, y0 + 2, cx, y1 - 2), fill=(120, 130, 175))
    d.line((x0 + 2, cy, x1 - 2, cy), fill=(120, 130, 175))
    d.rectangle((x0 - 2, y1, x1 + 2, y1 + 2), fill=(170, 180, 215))
    d.line((x0 + 4, y0 + 4, x0 + 9, y0 + 9), fill=(70, 80, 130))   # glass glint


def draw_whiteboard(img: Image.Image, box):
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box
    d.rectangle(box, fill=(130, 136, 170))
    d.rectangle((x0 + 1, y0 + 1, x1 - 1, y1 - 1), fill=(206, 212, 236))
    d.rectangle((x0 + 1, y1 - 1, x1 - 1, y1 + 1), fill=(110, 116, 150))       # marker tray
    ink, ink2 = (34, 44, 96), (96, 60, 140)
    text(img, "1 SPRUNG", x0 + 4, y0 + 4, ink)
    text(img, "=1 RES.", x0 + 4, y0 + 11, ink)
    d.line((x0 + 3, y0 + 18, x0 + 36, y0 + 18), fill=ink)
    d.line((x0 + 3, y0 + 19, x0 + 36, y0 + 19), fill=ink)
    text(img, "3 RES.=", x0 + 4, y0 + 22, ink2)
    text(img, "HEIM", x0 + 4, y0 + 29, ink2)
    # orbit sketch: core + three resonators, and a crossed-out "paradox" scribble
    cx, cy = x1 - 14, y0 + 13
    d.ellipse((cx - 9, cy - 6, cx + 9, cy + 6), outline=ink)
    d.ellipse((cx - 2, cy - 2, cx + 2, cy + 2), fill=ink2)
    for a in (0.3, 2.4, 4.3):
        px, py = cx + 9 * math.cos(a), cy + 6 * math.sin(a)
        d.rectangle((px - 1, py - 1, px + 1, py + 1), fill=ink)
    d.line((x1 - 26, y1 - 9, x1 - 6, y1 - 9), fill=ink)
    d.line((x1 - 25, y1 - 7, x1 - 8, y1 - 11), fill=ink2)
    d.line((x1 - 25, y1 - 11, x1 - 8, y1 - 6), fill=ink2)
    d.rectangle((x0 + 6, y1 - 1, x0 + 11, y1), fill=(40, 40, 70))          # pen in the tray


def draw_clock(d: ImageDraw.ImageDraw, cx, cy, r):
    d.ellipse((cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1), fill=(36, 40, 70))
    d.ellipse((cx - r + 1, cy - r + 1, cx + r - 1, cy + r - 1), fill=(214, 218, 238))
    for i in range(12):
        a = i * math.pi / 6
        d.point((round(cx + (r - 2) * math.sin(a)), round(cy - (r - 2) * math.cos(a))), fill=(50, 54, 90))
    hm = math.radians(47 * 6)                 # 23:47
    hh = math.radians((11 + 47 / 60) * 30)
    d.line((cx, cy, round(cx + (r - 3) * math.sin(hm)), round(cy - (r - 3) * math.cos(hm))), fill=(20, 24, 50))
    d.line((cx, cy, round(cx + (r - 5) * math.sin(hh)), round(cy - (r - 5) * math.cos(hh))), fill=(20, 24, 50))


def draw_shelf_items(d: ImageDraw.ImageDraw):
    books = [(186, 32, 3, (70, 60, 130)), (190, 30, 4, (40, 80, 120)), (195, 33, 3, (110, 120, 170)),
             (199, 31, 3, (60, 50, 100)), (203, 35, 6, (90, 110, 160))]
    for x, y, w, c in books:
        d.rectangle((x, y, x + w - 1, 42), fill=c)
        d.line((x, y + 2, x + w - 1, y + 2), fill=(170, 180, 220))
    d.rectangle((212, 34, 219, 42), fill=(60, 80, 90))                    # the jar (glow: own layer)
    d.rectangle((212, 33, 219, 34), fill=(150, 160, 190))


def draw_mug(d: ImageDraw.ImageDraw, x, y):
    d.rectangle((x, y, x + 6, y + 8), fill=(200, 206, 236))
    d.line((x + 1, y + 1, x + 5, y + 1), fill=(36, 40, 70))                # cold coffee
    d.rectangle((x + 7, y + 2, x + 8, y + 6), outline=(170, 176, 210))
    d.line((x, y + 8, x + 6, y + 8), fill=(120, 126, 170))
    d.point((x + 3, y + 4), fill=(110, 80, 160))                           # logo


def draw_note(d: ImageDraw.ImageDraw, x, y):
    d.polygon([(x, y + 1), (x + 11, y), (x + 12, y + 13), (x + 1, y + 14)], fill=(222, 222, 236))
    for i in range(4):
        d.line((x + 2, y + 4 + i * 3, x + 9 - (i == 3) * 3, y + 4 + i * 3), fill=(90, 90, 150))
    d.rectangle((x + 3, y - 1, x + 8, y + 1), fill=(150, 200, 210))          # tape


@builder
def build_lab(photos):
    room = new_room("lab", ambient="#3e4270")
    base = photos["lab"].copy()
    d = ImageDraw.Draw(base)
    lamp = base.crop((176, 0, 228, 19))
    draw_whiteboard(base, (236, 6, 298, 42))
    draw_window_night(d, (314, 4, 354, 56))
    draw_clock(d, 164, 27, 9)
    base.paste(lamp, (176, 0))
    draw_shelf_items(d)
    d.rectangle((366, 97, 407, 127), fill=(30, 34, 54))                      # monitor bezel
    d.rectangle((364, 128, 409, 129), fill=(120, 130, 170))
    draw_note(d, 375, 136)
    draw_mug(d, 236, 213)
    bg = q(base, 0.12)
    add(room, "bg", bg, z=-10, crop=False)

    # tool cabinet: right door ajar once searched
    ajar = blank()
    ad = ImageDraw.Draw(ajar)
    ad.rectangle((101, 156, 142, 210), fill=(8, 10, 24))                     # dark inside
    for y in (172, 190):
        ad.line((102, y, 141, y), fill=(60, 66, 110))                         # shelves
    ad.rectangle((106, 166, 116, 171), fill=(90, 70, 140))                    # boxes, screws, a cable
    ad.rectangle((122, 185, 134, 189), fill=(70, 90, 130))
    ad.arc((104, 194, 118, 206), 180, 360, fill=(110, 80, 160))
    ad.polygon([(143, 153), (158, 146), (158, 219), (143, 212)], fill=(120, 132, 180))   # door leaf, swung out
    ad.line((143, 153, 143, 212), fill=(170, 180, 220))
    ad.line((152, 182, 152, 188), fill=(40, 44, 80))
    add(room, "cabinet_ajar", q(ajar), z=-8, toggle=("lab.werkzeugkiste", False))

    # always-on emissive bits: window city lights, the jar, the monitor simulation
    win = blank()
    wd = ImageDraw.Draw(win)
    for x, y in [(319, 41), (322, 45), (326, 38), (331, 47), (337, 43), (342, 41), (346, 48), (349, 44), (324, 50),
                 (340, 51), (333, 52)]:
        wd.point((x, y), fill=AMBER if (x + y) % 3 else ICE)
    wd.point((332, 13), fill=RED)
    add(room, "window_lights", win, z=-7, emissive=True)
    jar = blank()
    ImageDraw.Draw(jar).rectangle((213, 36, 218, 41), fill=GREEN)
    ImageDraw.Draw(jar).point((215, 38), fill=(220, 255, 220))
    add(room, "jar_glow", jar, z=-7, emissive=True)
    mon = blank()
    md = ImageDraw.Draw(mon)
    md.rectangle((368, 99, 405, 125), fill=(6, 22, 30))
    for y in range(99, 126, 2):
        md.line((368, y, 405, y), fill=(4, 16, 24))
    md.ellipse((374, 103, 398, 115), outline=(30, 120, 140))
    md.rectangle((385, 108, 387, 110), fill=CYAN)
    for px, py in [(374, 109), (393, 104), (392, 114)]:
        md.rectangle((px, py, px + 1, py + 1), fill=ICE)
    text(mon, "RES 0/3", 370, 118, (60, 200, 140))
    add(room, "monitor_screen", mon, z=-7, emissive=True)

    # power off: red warning at the fuse rack; power on: rack + cabinet lamps + generator glow
    warn = blank()
    ImageDraw.Draw(warn).rectangle((449, 101, 451, 103), fill=RED)
    add(room, "fuse_warning", warn, z=-6, emissive=True, toggle=("lab.power", True))
    on = blank()
    od = ImageDraw.Draw(on)
    for x in (449, 455, 461):
        od.rectangle((x, 101, x + 2, 103), fill=GREEN)
    od.rectangle((451, 85, 460, 92), fill=(40, 170, 160))
    od.rectangle((463, 85, 472, 92), fill=(40, 170, 160))
    od.line((452, 88, 459, 88), fill=ICE)
    od.line((464, 89, 471, 89), fill=ICE)
    for i, x in enumerate(range(366, 400, 6)):
        od.rectangle((x, 31, x + 1, 32), fill=AMBER if i % 2 else GREEN)
    add(room, "power_lamps", on, z=-6, emissive=True, toggle=("lab.power", False))
    gen = blank()
    gd = ImageDraw.Draw(gen)
    gd.ellipse((292, 82, 334, 128), outline=CYAN)
    gd.ellipse((302, 94, 324, 116), outline=(60, 160, 200))
    gd.ellipse((309, 101, 317, 109), fill=ICE)
    gd.line((228, 99, 288, 99), fill=CYAN)
    gd.line((246, 108, 286, 108), fill=(60, 160, 200))
    gd.rectangle((337, 101, 341, 104), fill=ICE)
    add(room, "generator_on", gen, z=-5, emissive=True, toggle=("lab.power", False))
    halo = blank()
    halo.alpha_composite(glow((96, 96), (40, 150, 200), 48, falloff=1.6, steps=4), (265, 57))
    add(room, "generator_halo", halo, z=-4, additive=True, toggle=("lab.power", False))

    # lights: night ambience, the hanging work lamp (the "desk lamp" of the lab), screens, warnings
    room.light("lampe", 202, 18, "#ff9a3c", energy=1.7, scale=2.2, height=55, flicker="fire_soft")
    room.light("lampe_boden", 205, 200, "#ff8a30", energy=0.8, scale=1.7, height=30)
    room.light("mond", 334, 30, "#5a78d8", energy=0.8, scale=1.6, height=70)
    room.light("mast", 332, 13, "#ff3a2a", energy=0.6, scale=0.25, height=10, flicker="blink")
    room.light("monitor", 386, 112, "#3ae0c8", energy=0.9, scale=0.9, height=25, flicker="neon")
    room.light("glas", 215, 38, "#60ff80", energy=0.5, scale=0.4, height=12, flicker="pulse")
    room.light("warnung", 450, 102, "#ff3020", energy=0.9, scale=0.6, height=15, flicker="blink",
               toggle=("lab.power", True))
    room.light("sicherung_ok", 456, 98, "#50ff70", energy=0.8, scale=0.7, height=20, toggle=("lab.power", False))
    room.light("generator", 312, 105, "#38d8ff", energy=1.6, scale=2.4, height=45, flicker="pulse",
               toggle=("lab.power", False))
    room.light("emitter", 340, 103, "#9af0ff", energy=0.7, scale=0.6, height=20, flicker="neon",
               toggle=("lab.power", False))
    room.emit_particles("staub", "dust", (168, 24, 76, 190), color="#ffd8a0", amount=22, z=5)
    room.emit_particles("staub_mond", "dust", (300, 60, 60, 150), color="#a0b8ff", amount=10, z=5)
    room.emit_particles("funken", "sparks", (450, 104, 6, 4), color="#ffb060", amount=8, z=6,
                        toggle=("lab.power", True))
    room.emit_particles("feld", "dust", (270, 70, 90, 150), color="#80f0ff", amount=26, z=6,
                        toggle=("lab.power", False))
    fx_poly(room, "lichtkegel", "light_shaft", [(184, 16), (222, 16), (262, 252), (146, 252)],
                     {"tint": "#ff9440", "strength": 0.17, "angle": 0.0, "speed": 0.15}, z=4)
    fx_poly(room, "mondlicht", "light_shaft", [(314, 56), (354, 56), (330, 250), (250, 250)],
                     {"tint": "#6080e0", "strength": 0.08, "angle": 0.3, "speed": 0.1}, z=4)
    room.shader_rect("bodennebel", "fog", (0, 205, 480, 65), params={"tint": "#3a4888", "strength": 0.16,
                                                                     "speed": 0.04}, z=4)
    room.shader_rect("feldflimmern", "heat_haze", (262, 60, 110, 170), params={"strength": 0.003}, z=3,
                     toggle=("lab.power", False))

    # hotspots: on what the picture shows
    room.hotspot("fenster", rect_pts(312, 2, 45, 57))
    room.hotspot("whiteboard", rect_pts(234, 4, 67, 41))
    room.hotspot("uhr", ellipse_pts(164, 27, 11, 11, 12))
    room.hotspot("regal", [(152, 30), (230, 30), (232, 57), (152, 57)])
    room.hotspot("monitor", rect_pts(364, 95, 46, 34))
    room.hotspot("notiz", rect_pts(372, 133, 18, 19))
    room.hotspot("kaffee", rect_pts(232, 209, 16, 15))
    room.hotspot("werkzeugkiste", [(32, 140), (146, 150), (146, 214), (120, 232), (34, 232)])
    room.hotspot("sicherungskasten", [(440, 58), (480, 58), (480, 205), (440, 205)])
    room.hotspot("maschine", [(222, 76), (296, 44), (310, 34), (330, 82), (362, 92), (362, 128), (382, 222),
                              (346, 258), (276, 258), (250, 228), (222, 230)])
    return room, [(), ("lab.power", "lab.werkzeugkiste")]


# ---------------------------------------------------------------------------------------------
# COCKPIT (Shuttle.png): the panel wall of CHRONOS-7 with a cyan/amber holo UI on top
# ---------------------------------------------------------------------------------------------
SCREEN = (171, 6, 40, 28)          # top monitor of the panel wall: the "window" (x, y, w, h)
DIAL = ["urwald", "burg", "station", "home"]
DIAL_LABELS = {"urwald": ("URWALD", "-150 MIO"), "burg": ("BURG", "1347"), "station": ("STATION", "2287"),
               "home": ("HEIMKEHR", "2026")}
DIAL_X, DIAL_Y, DIAL_W = 160, 126, 39
SLOTS = [(334, 81, 5, 7), (382, 80, 7, 9), (435, 79, 8, 10)]   # three round scope windows = core chambers
SCOPES = [(88, 90), (128, 90), (165, 89), (210, 88), (248, 88), (285, 88)]
GLASS = (6, 18, 30)
HOLO_EDGE = (60, 200, 220)


def monitor_look(img: Image.Image, tint=(0.85, 1.0, 1.05), lift=(0, 8, 14)) -> Image.Image:
    """Window picture as the monitor shows it: slight cyan cast, scanlines, rounded CRT corners, palette."""
    w, h = SCREEN[2], SCREEN[3]
    img = saturate(grade(img.resize((w, h), Image.BOX) if img.size != (w, h) else img, tint, lift, 1.1), 1.15)
    a = arr(img)
    a[1::2, :, :3] *= 0.86                         # scanlines
    a[:, :, 3] = 255
    for (x, y) in [(0, 0), (1, 0), (0, 1), (w - 1, 0), (w - 2, 0), (w - 1, 1), (0, h - 1), (1, h - 1), (0, h - 2),
                   (w - 1, h - 1), (w - 2, h - 1), (w - 1, h - 2)]:
        a[y, x, 3] = 0
    small = quantize(img_of(a), MONITOR, 0.25)
    out = blank()
    out.alpha_composite(small, (SCREEN[0], SCREEN[1]))
    return out


def window_views():
    w, h = SCREEN[2], SCREEN[3]
    lab = downscale_photo(crop(load(os.path.join(PACK, "Laboratory.png")), 560, 120, w * 32, h * 32), (w, h))
    lab = night(grade(lab, (0.85, 0.85, 1.0), (0, 0, 0), 1.1), 1.2)
    jungle = downscale_photo(crop(load(JUNGLE), 96, 0, w * 8, h * 8), (w, h))
    gothic = downscale_photo(crop(load(GOTHIC), 30, 16, w * 8, h * 8), (w, h))
    port = downscale_photo(crop(load(os.path.join(PACK, "Porthole.png")), 320, 92, w * 32, h * 32), (w, h))
    gothic = gothic.copy()
    for x, y in [(14, 15), (17, 17), (22, 14), (27, 19), (31, 18)]:      # lit windows survive the downscale
        gothic.putpixel((x, y), (255, 200, 110, 255))
    # the station view: porthole stars plus a planet limb (ansimuz big planet, integer 1/4 of its pixels)
    pl = planet(4)
    port = port.copy()
    port.alpha_composite(pl, (w - pl.width // 2 - 4, h - pl.height // 2 - 2))
    return {"lab": monitor_look(lab, (1.0, 1.0, 1.05), (0, 4, 10)),
            "urwald": monitor_look(night(jungle, 0.7), (0.95, 1.25, 1.0), (0, 10, 6)),
            "burg": monitor_look(gothic, (0.85, 0.85, 1.1), (0, 0, 12)),
            "station": monitor_look(port, (0.95, 1.0, 1.05), (0, 4, 10))}


def holo_plate(img: Image.Image, box, edge=HOLO_EDGE, glass=GLASS, corner=2):
    """Holo panel: translucent (checkered) dark glass with a bright frame and clipped corners."""
    x0, y0, x1, y1 = box
    checker_fill(img, (x0 + 1, y0 + 1, x1, y1), glass)
    d = ImageDraw.Draw(img)
    d.line((x0 + corner, y0, x1 - corner, y0), fill=edge)
    d.line((x0 + corner, y1, x1 - corner, y1), fill=edge)
    d.line((x0, y0 + corner, x0, y1 - corner), fill=edge)
    d.line((x1, y0 + corner, x1, y1 - corner), fill=edge)
    d.point((x0 + 1, y0 + 1), fill=edge)
    d.point((x1 - 1, y0 + 1), fill=edge)
    d.point((x0 + 1, y1 - 1), fill=edge)
    d.point((x1 - 1, y1 - 1), fill=edge)


@builder
def build_cockpit(photos):
    room = new_room("cockpit", ambient="#363c62", script="res://scripts/presentation/rooms/cockpit_room.gd")
    base = photos["cockpit"].copy()
    d = ImageDraw.Draw(base)
    # the jump lever: chrome shaft in a slotted base on the right console
    d.rectangle((443, 174, 469, 185), fill=(40, 46, 70))
    d.rectangle((444, 175, 468, 177), fill=(120, 130, 170))
    d.rectangle((454, 178, 457, 184), fill=(10, 12, 24))
    d.polygon([(454, 178), (457, 178), (454, 134), (451, 134)], fill=(190, 200, 230))
    d.line((451, 134, 454, 177), fill=(110, 120, 160))
    bg = q(base, 0.12)
    add(room, "bg", bg, z=-10, crop=False)

    views = window_views()
    for vid in ("lab", "urwald", "burg", "station"):
        add(room, f"view_{vid}", views[vid], z=-8, emissive=True)
    glare = blank()
    gd = ImageDraw.Draw(glare)
    gd.line((174, 9, 180, 9), fill=(40, 70, 80))
    gd.line((174, 10, 176, 10), fill=(40, 70, 80))
    gd.line((205, 29, 207, 29), fill=(30, 50, 60))
    add(room, "screen_glare", glare, z=-7, additive=True)

    # holo UI (always on): year plate, dial plate with labels, core brackets, scope traces, exit arrow
    holo = blank()
    holo_plate(holo, (152, 39, 234, 57))
    hd = ImageDraw.Draw(holo)
    text(holo, "ZEIT", 154, 31, CYAN)
    holo_plate(holo, (DIAL_X, DIAL_Y, DIAL_X + DIAL_W * 4, DIAL_Y + 37))
    text(holo, "ZEITWAHL", DIAL_X + 3, DIAL_Y - 7, CYAN)
    for i, dest in enumerate(DIAL):
        x0 = DIAL_X + i * DIAL_W
        cx = x0 + DIAL_W / 2
        if i:
            hd.line((x0, DIAL_Y + 4, x0, DIAL_Y + 33), fill=(30, 90, 110))
        hd.rectangle((cx - 7, DIAL_Y + 11, cx + 6, DIAL_Y + 17), outline=(40, 140, 170), fill=(10, 40, 56))
        hd.line((cx - 6, DIAL_Y + 12, cx + 5, DIAL_Y + 12), fill=(60, 170, 200))
        name, year = DIAL_LABELS[dest]
        text_c(holo, name, cx, DIAL_Y + 21, ICE)
        text_c(holo, year, cx, DIAL_Y + 28, AMBER)
    # core chambers: brackets + label
    for (cx, cy, rx, ry) in SLOTS:
        hd.arc((cx - rx - 3, cy - ry - 3, cx + rx + 3, cy + ry + 3), 200, 340, fill=HOLO_EDGE)
        hd.arc((cx - rx - 3, cy - ry - 3, cx + rx + 3, cy + ry + 3), 20, 160, fill=(40, 130, 160))
    text(holo, "RESONANZKERN", 352, 60, CYAN)
    hd.line((350, 66, 402, 66), fill=(40, 130, 160))
    # oscilloscope traces: the nervous chronometers
    for j, (cx, cy) in enumerate(SCOPES):
        pts = [(cx - 5 + k, cy + round(2.5 * math.sin(k * (0.9 + 0.25 * j) + j))) for k in range(11)]
        hd.line(pts, fill=GREEN if j % 2 else CYAN)
    # exit arrow (hatch, left)
    hd.polygon([(8, 205), (14, 200), (14, 210)], fill=AMBER)
    hd.rectangle((15, 204, 22, 206), fill=AMBER)
    text(holo, "LUKE", 6, 213, AMBER)
    # lever grip and label
    hd.ellipse((446, 124, 457, 135), fill=AMBER)
    hd.ellipse((448, 126, 452, 129), fill=(255, 236, 180))
    text(holo, "SPRUNG", 443, 188, AMBER)
    add(room, "holo", quantize(holo, FULL), z=4, emissive=True)

    # state layers driven by cockpit_room.gd
    for i, dest in enumerate(DIAL):
        lamp = blank()
        cx = DIAL_X + i * DIAL_W + DIAL_W // 2
        ImageDraw.Draw(lamp).ellipse((cx - 3, DIAL_Y + 3, cx + 2, DIAL_Y + 8), fill=(184, 184, 184))
        ImageDraw.Draw(lamp).point((cx - 1, DIAL_Y + 5), fill=(255, 255, 255))
        add(room, f"lamp_{dest}", lamp, z=5, emissive=True)
    for i, (cx, cy, rx, ry) in enumerate(SLOTS, start=1):
        sl = blank()
        sd = ImageDraw.Draw(sl)
        sd.ellipse((cx - rx + 1, cy - ry + 1, cx + rx - 1, cy + ry - 1), fill=(200, 200, 200))
        sd.ellipse((cx - rx + 3, cy - ry + 2, cx, cy - 1), fill=(255, 255, 255))
        add(room, f"slot_{i}", sl, z=5, emissive=True)
    cg = blank()
    for (cx, cy, rx, ry) in SLOTS:
        g = glow((rx * 6, ry * 5), (40, 170, 210), 1, falloff=1.4, steps=4)
        cg.alpha_composite(g, (cx - rx * 3, cy - (ry * 5) // 2))
    cgd = ImageDraw.Draw(cg)
    for (cx, cy, rx, ry) in SLOTS:
        cgd.ellipse((cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2), outline=(90, 230, 255))
    add(room, "core_glow", cg, z=4, additive=True)

    room.marker("year_display", 193, 48)
    room.params["window_light"] = {"lab": "#7088e0", "urwald": "#ffa860", "burg": "#8070e0", "station": "#60b0ff"}
    room.light("window", 190, 22, "#7088e0", energy=1.3, scale=1.6, height=40, flicker="neon")
    room.light("core", 384, 82, "#40d8ff", energy=1.5, scale=2.2, height=40, flicker="pulse")
    room.light("zeitwahl", 238, 146, "#ffb860", energy=0.6, scale=1.6, height=30, flicker="fire_soft")
    room.light("scopes_l", 110, 92, "#40e0a0", energy=0.6, scale=1.4, height=25, flicker="neon")
    room.light("scopes_r", 240, 90, "#40d0e0", energy=0.6, scale=1.4, height=25, flicker="neon")
    room.light("jahr", 193, 48, "#ffa040", energy=0.5, scale=0.7, height=15, flicker="neon")
    room.light("hebel", 452, 130, "#ffb040", energy=0.6, scale=0.6, height=20)
    room.light("warnung", 22, 40, "#ff8020", energy=0.7, scale=1.0, height=30, flicker="blink")
    room.light("luke", 14, 206, "#ffa040", energy=0.4, scale=0.5, height=15, flicker="pulse")
    room.emit_particles("staub", "dust", (0, 0, 480, 230), color="#a0d0ff", amount=26, z=6)
    room.shader_rect("bodennebel", "fog", (0, 190, 480, 80), params={"tint": "#283a70", "strength": 0.18,
                                                                     "speed": 0.03}, z=3)
    fx_poly(room, "monitorlicht", "light_shaft", [(170, 34), (212, 34), (250, 125), (140, 125)],
            {"tint": "#60a0d0", "strength": 0.07, "angle": 0.0, "speed": 0.2}, z=3)

    room.hotspot("fenster", rect_pts(167, 2, 48, 36))
    room.hotspot("anzeigen", [(150, 38), (236, 38), (236, 66), (304, 70), (304, 122), (70, 122), (70, 70), (150, 66)])
    room.hotspot("kern", [(322, 64), (452, 62), (452, 100), (322, 100)])
    room.hotspot("hebel", [(440, 120), (462, 120), (472, 196), (438, 196)])
    room.hotspot("luke", [(0, 150), (40, 150), (50, 252), (0, 252)])
    for i, dest in enumerate(DIAL):
        room.hotspot(f"ziel-{dest}", rect_pts(DIAL_X + i * DIAL_W + 1, DIAL_Y + 1, DIAL_W - 2, 36))
    return room, [()]


# ---------------------------------------------------------------------------------------------
# STATION AURELIA 2287
# ---------------------------------------------------------------------------------------------
def space_patch(w, h, planet_at=None, seed=3):
    """Stars from the pack's Space.png (exact /4) plus ansimuz's big planet (pixel art, 1:1)."""
    sp = photo("Space")
    sp = grade(sp, (0.8, 0.85, 1.0), (-10, -10, -4), 1.25)
    out = sp.crop((0, 0, w, h)).copy()
    if planet_at:
        out.alpha_composite(planet(2), planet_at)
    return out


def planet(div=1) -> Image.Image:
    """ansimuz's big planet (pixel art, integer 1/div), recoloured blue-green by its own luminance."""
    pl = load(PLANET)
    if div > 1:
        pl = pl.resize((pl.width // div, pl.height // div), Image.BOX)
    a = arr(pl)
    lum = a[..., :3].mean(-1) / 255.0
    lum = (lum - lum[a[..., 3] > 0].min()) / max(1e-3, np.ptp(lum[a[..., 3] > 0]))
    ramp = np.array([[8, 20, 48], [16, 60, 90], [30, 110, 120], [70, 170, 150], [170, 230, 220]], np.float32)
    idx = np.clip(np.clip(lum, 0, 1) ** 0.6 * (len(ramp) - 1), 0, len(ramp) - 1.001)
    lo = np.floor(idx).astype(int)
    t = (idx - lo)[..., None]
    a[..., :3] = ramp[lo] * (1 - t) + ramp[lo + 1] * t
    a[..., 3] = np.where(a[..., 3] > 127, 255, 0)
    return img_of(a)


def draw_drone(img: Image.Image, x, y):
    """K-7, a small maintenance drone (switched off, 30x17): white shell, dark visor, two rotor arms."""
    d = ImageDraw.Draw(img)
    for side in (0, 1):
        ax = x + (1 if side == 0 else 21)
        d.line((x + 6, y + 6, x + 9, y + 6) if side == 0 else (x + 21, y + 6, x + 24, y + 6), fill=(110, 120, 160))
        d.rectangle((ax - 1, y + 3, ax + 7, y + 4), fill=(200, 208, 236))
        d.line((ax - 1, y + 5, ax + 7, y + 5), fill=(90, 100, 140))
        d.rectangle((ax + 2, y + 5, ax + 4, y + 7), fill=(70, 80, 120))
    d.ellipse((x + 8, y + 2, x + 22, y + 15), fill=(214, 220, 244))
    d.ellipse((x + 9, y + 8, x + 21, y + 16), fill=(130, 140, 180))
    d.rectangle((x + 10, y + 6, x + 20, y + 10), fill=(14, 18, 36))
    d.rectangle((x + 12, y + 7, x + 13, y + 8), fill=(50, 70, 100))
    d.line((x + 15, y, x + 15, y + 2), fill=(150, 160, 200))
    d.point((x + 15, y), fill=(220, 220, 250))
    d.line((x + 10, y + 16, x + 20, y + 16), fill=(20, 24, 48))


@builder
def build_bucht(photos):
    room = new_room("station.bucht", ambient="#3c4270")
    base = photos["bucht"].copy()
    # hangar window between the gantry struts: space and the blue-green planet behind cross braces
    a = arr(base)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon([(98, 0), (186, 0), (186, 26), (151, 29), (151, 40), (104, 43)], fill=255)
    win = np.array(mask) > 0
    space = arr(space_patch(W, H, planet_at=(136, 2)))
    a[win] = space[win]
    base = img_of(a)
    d = ImageDraw.Draw(base)
    for off in (0, 1):
        d.line((100 + off, 1, 148 + off, 41), fill=(40, 48, 84))
        d.line((146 + off, 1, 104 + off, 41), fill=(40, 48, 84))
    d.line((151, 0, 151, 29), fill=(60, 70, 110))
    d.line((152, 0, 152, 29), fill=(30, 36, 64))
    d.line((104, 44, 151, 41), fill=(150, 160, 200))
    d.line((151, 30, 186, 27), fill=(150, 160, 200))
    # crate (tool chest) sticker, the founding plaque on the sign post
    d.rectangle((384, 205, 393, 210), fill=(200, 205, 230))
    d.line((385, 207, 391, 207), fill=(60, 60, 110))
    d.rectangle((442, 196, 475, 216), fill=(40, 44, 72))
    d.rectangle((443, 197, 474, 215), fill=(176, 184, 214))
    d.rectangle((444, 198, 473, 214), fill=(140, 150, 190))
    text(base, "AURELIA", 445, 200, (30, 34, 70))
    text(base, "2219", 451, 207, (30, 34, 70))
    bg = q(base, 0.12)
    add(room, "bg", bg, z=-10, crop=False)

    # tool chest open: lid up, dark inside, a tool glints
    lid = blank()
    ld = ImageDraw.Draw(lid)
    ld.polygon([(375, 192), (411, 192), (414, 178), (378, 178)], fill=(150, 165, 200))
    ld.line((378, 178, 414, 178), fill=(200, 210, 240))
    ld.rectangle((376, 193, 410, 197), fill=(10, 12, 26))
    ld.line((382, 195, 392, 195), fill=(120, 130, 170))
    add(room, "chest_open", q(lid), z=-8, toggle=("station.schrank", False))
    drone = blank()
    draw_drone(drone, 136, 206)
    add(room, "drohne", q(drone), z=-6, toggle=("picked-up:drohne", True))

    # warning beacons (amber) and spot lamps (ice-blue) as small emissive dots
    dots = blank()
    dd = ImageDraw.Draw(dots)
    for x, y in [(23, 22), (74, 43), (148, 75), (99, 129), (400, 27), (349, 65), (160, 181), (377, 181)]:
        dd.rectangle((x - 1, y - 1, x + 1, y + 1), fill=ICE)
    for x, y in [(30, 60), (95, 160), (420, 150)]:
        dd.rectangle((x - 1, y, x + 1, y + 1), fill=AMBER)
    add(room, "beacons", dots, z=-5, emissive=True)

    room.light("portal", 50, 82, "#5ae6ff", energy=1.6, scale=2.4, height=40, flicker="pulse")
    room.light("planet", 140, 20, "#5a90ff", energy=0.8, scale=1.5, height=60)
    for i, (x, y) in enumerate([(74, 43), (148, 75), (400, 27), (349, 65), (160, 181), (377, 181)]):
        room.light(f"spot_{i}", x, y, "#b8d8ff", energy=0.55, scale=0.8, height=30, flicker="neon" if i % 3 == 1 else None)
    room.light("warn_1", 30, 60, "#ffa020", energy=0.9, scale=0.9, height=20, flicker="blink")
    room.light("warn_2", 95, 160, "#ffa020", energy=0.7, scale=0.8, height=20, flicker="blink")
    room.light("warn_3", 420, 150, "#ffa020", energy=0.7, scale=0.8, height=20, flicker="blink")
    room.light("triebwerk", 260, 140, "#7a60ff", energy=0.5, scale=2.6, height=60, flicker="fire_soft")
    room.shader_rect("portal", "portal", (14, 22, 70, 120), params={"tint": "#5ae6ff", "intensity": 1.0,
                                                                   "speed": 0.8}, z=3)
    room.emit_particles("portal_funken", "dust", (14, 30, 70, 110), color="#a0f4ff", amount=20, z=4)
    room.emit_particles("staub", "dust", (90, 0, 340, 230), color="#b0c8ff", amount=26, z=5)
    room.shader_rect("bodennebel", "fog", (0, 200, 480, 70), params={"tint": "#30408a", "strength": 0.18,
                                                                     "speed": 0.04}, z=4)
    fx_poly(room, "fensterlicht", "light_shaft", [(100, 2), (150, 2), (260, 230), (170, 230)],
            {"tint": "#6090ff", "strength": 0.08, "angle": -0.4, "speed": 0.12}, z=4)

    room.hotspot("fenster", [(97, 0), (186, 0), (186, 28), (150, 32), (150, 44), (104, 46)])
    room.hotspot("maschine", ellipse_pts(49, 82, 36, 60, 16))
    room.hotspot("tafel", rect_pts(440, 194, 37, 24))
    room.hotspot("schrank", [(372, 176), (416, 176), (418, 230), (370, 230)])
    room.hotspot("drohne", rect_pts(132, 202, 36, 24), art=["drohne"])
    room.hotspot("rechts", [(424, 30), (480, 30), (480, 190), (438, 190), (424, 178)])
    return room, [(), ("station.schrank",)]


def draw_coffee_front(img: Image.Image):
    """The coffee machine (the tall black unit, left): dispenser niche, cup, buttons, type plate."""
    d = ImageDraw.Draw(img)
    d.rectangle((99, 46, 116, 62), fill=(24, 28, 48))         # niche
    d.rectangle((100, 47, 115, 61), fill=(8, 10, 22))
    d.rectangle((105, 55, 110, 61), fill=(190, 196, 226))      # cup
    d.line((106, 56, 109, 56), fill=(50, 40, 70))
    d.rectangle((99, 64, 116, 66), fill=(110, 120, 160))      # drip tray
    for i in range(3):
        d.rectangle((122, 46 + i * 5, 127, 48 + i * 5), fill=(90, 100, 140))   # selection buttons
    d.rectangle((120, 66, 136, 74), fill=(40, 44, 70))        # back panel with type plate
    d.rectangle((122, 68, 134, 69), fill=(150, 160, 200))
    for x, y in [(121, 67), (135, 67), (121, 73), (135, 73)]:
        d.point((x, y), fill=(150, 160, 200))


@builder
def build_kontrolle(photos):
    room = new_room("station.kontrolle", ambient="#383e68")
    base = photos["kontrolle"].copy()
    draw_coffee_front(base)
    d = ImageDraw.Draw(base)
    # reactor door: hazard frame and stencil
    for i, x in enumerate(range(392, 468, 6)):
        d.polygon([(x, 18), (x + 3, 18), (x + 6, 22), (x + 3, 22)], fill=(150, 150, 190) if i % 2 else (40, 40, 70))
    d.line((430, 24, 430, 82), fill=(20, 22, 40))
    text(base, "REAKTOR", 416, 30, (150, 156, 200))
    # sticky note on the console
    d.polygon([(356, 98), (366, 97), (367, 106), (357, 107)], fill=(224, 222, 236))
    d.line((358, 101, 364, 101), fill=(90, 90, 150))
    d.line((358, 103, 363, 103), fill=(90, 90, 150))
    bg = q(base, 0.12)
    add(room, "bg", bg, z=-10, crop=False)

    # screens (always on): station map on the top monitors, telemetry on the console screens
    scr = blank()
    sd = ImageDraw.Draw(scr)
    tops = [(240, 5, 259, 21), (268, 5, 288, 21), (296, 5, 318, 21)]
    for i, (x0, y0, x1, y1) in enumerate(tops):
        sd.rectangle((x0, y0, x1, y1), fill=(6, 24, 32))
        for y in range(y0, y1 + 1, 2):
            sd.line((x0, y, x1, y), fill=(4, 18, 26))
    # map: ring station outline across the three screens
    sd.ellipse((244, 8, 255, 18), outline=(60, 200, 210))
    sd.line((249, 13, 250, 13), fill=AMBER)
    sd.rectangle((271, 9, 285, 11), fill=(40, 150, 170))
    sd.rectangle((271, 14, 281, 16), fill=(40, 150, 170))
    sd.point((284, 15), fill=RED)
    for k in range(0, 20, 3):
        sd.line((298 + k, 19, 298 + k, 19 - (k * 7 % 9)), fill=GREEN)
    cons = [(194, 94, 216, 106), (231, 96, 251, 107), (271, 98, 291, 109), (311, 100, 334, 111)]
    for i, (x0, y0, x1, y1) in enumerate(cons):
        sd.rectangle((x0, y0, x1, y1), fill=(6, 26, 30))
        sd.line([(x0 + 2 + k, (y0 + y1) // 2 + round(2 * math.sin(k * 0.7 + i))) for k in range(x1 - x0 - 3)],
                fill=GREEN if i % 2 else CYAN)
    # door terminal display + keys glow
    sd.rectangle((373, 42, 384, 46), fill=(30, 150, 170))
    sd.point((375, 44), fill=ICE)
    add(room, "screens", scr, z=-7, emissive=True)

    # coffee machine lit while it still has its micro-cell
    cof = blank()
    cd = ImageDraw.Draw(cof)
    text(cof, "KAFFEE", 103, 27, AMBER)
    cd.rectangle((101, 48, 114, 49), fill=(255, 220, 160))
    cd.rectangle((122, 46, 127, 48), fill=GREEN)
    cd.rectangle((122, 51, 127, 53), fill=AMBER)
    cd.rectangle((122, 56, 127, 58), fill=AMBER)
    add(room, "automat_an", cof, z=-6, emissive=True, toggle=("station.zelle", True))
    off = blank()
    od = ImageDraw.Draw(off)
    od.rectangle((120, 66, 136, 74), fill=(8, 10, 22))         # back panel off, empty cell socket
    od.rectangle((124, 68, 132, 72), outline=(110, 120, 160))
    od.line((126, 74, 124, 79), fill=(130, 60, 140))
    od.line((129, 74, 131, 78), fill=(60, 120, 150))
    od.polygon([(137, 75), (144, 73), (146, 82), (139, 84)], fill=(60, 64, 100))   # the panel, leaning
    add(room, "automat_offen", q(off), z=-6, toggle=("station.zelle", False))

    # reactor door: red lamp while locked; when open, the magenta glow of the reactor behind
    lock = blank()
    ImageDraw.Draw(lock).rectangle((428, 12, 432, 14), fill=RED)
    add(room, "tuer_rot", lock, z=-6, emissive=True, toggle=("station.offen", True))
    opened = blank()
    odr = ImageDraw.Draw(opened)
    ramp = [(16, 4, 34), (30, 8, 54), (48, 12, 76), (70, 16, 100), (96, 22, 124), (126, 30, 150), (160, 40, 176)]
    for k, col in enumerate(ramp):                            # corridor walls converging on the reactor
        odr.rectangle((393 + k * 4, 23 + k * 3, 467 - k * 4, 82 - k * 2), fill=col)
    odr.rectangle((421, 44, 439, 68), fill=(14, 4, 30))      # far doorway, the core inside
    odr.ellipse((423, 46, 437, 66), fill=(190, 50, 190))
    odr.ellipse((426, 48, 434, 64), fill=MAGENTA)
    odr.line((430, 44, 430, 68), fill=(255, 220, 250))
    for y in (50, 56, 62):
        odr.line((426, y, 434, y), fill=CYAN)
    for k in range(5):                                        # floor grating lines
        y = 82 - k * 3
        odr.line((393 + k * 5, y, 467 - k * 5, y), fill=(60, 14, 80))
    for x in (393, 467):
        odr.line((x, 23, x, 82), fill=(30, 10, 50))
    odr.rectangle((386, 23, 392, 82), fill=(70, 74, 110))     # slid-open door leaves
    odr.rectangle((468, 23, 474, 82), fill=(70, 74, 110))
    odr.line((392, 23, 392, 82), fill=(140, 150, 190))
    odr.line((468, 23, 468, 82), fill=(140, 150, 190))
    odr.rectangle((428, 12, 432, 14), fill=GREEN)
    add(room, "tuer_offen", quantize(opened, FULL), z=-6, emissive=True, toggle=("station.offen", False))

    room.light("monitore", 280, 14, "#40d0e0", energy=1.0, scale=1.6, height=40, flicker="neon")
    room.light("konsole", 262, 102, "#40e0a0", energy=0.8, scale=2.2, height=30, flicker="neon")
    room.light("kaffee", 108, 52, "#ffa850", energy=0.8, scale=0.9, height=20, toggle=("station.zelle", True))
    room.light("tuer_warn", 430, 13, "#ff3020", energy=0.8, scale=0.6, height=15, flicker="blink",
               toggle=("station.offen", True))
    room.light("reaktorlicht", 430, 56, "#ff40d0", energy=1.8, scale=2.4, height=40, flicker="pulse",
               toggle=("station.offen", False))
    room.light("terminal", 378, 44, "#40d8ff", energy=0.6, scale=0.6, height=15, flicker="neon")
    room.light("uhr", 50, 28, "#8080ff", energy=0.3, scale=0.8, height=20)
    room.light("funken", 64, 76, "#ffb060", energy=0.6, scale=0.5, height=15, flicker="storm")
    room.emit_particles("funken", "sparks", (60, 74, 8, 4), color="#ffc070", amount=10, z=6)
    room.emit_particles("staub", "dust", (0, 0, 480, 240), color="#a0c0ff", amount=24, z=5)
    room.shader_rect("bodennebel", "fog", (0, 180, 480, 90), params={"tint": "#2c3a80", "strength": 0.16,
                                                                     "speed": 0.03}, z=4)
    fx_poly(room, "reaktorschein", "light_shaft", [(393, 82), (467, 82), (520, 270), (330, 270)],
            {"tint": "#ff40c0", "strength": 0.12, "angle": 0.0, "speed": 0.3}, z=4, toggle=("station.offen", False))

    room.hotspot("monitor", rect_pts(236, 2, 86, 24))
    room.hotspot("konsole", [(160, 80), (392, 80), (392, 118), (340, 128), (160, 128)])
    room.hotspot("automat", rect_pts(93, 22, 46, 56))
    room.hotspot("reaktortuer", rect_pts(390, 24, 80, 60))
    room.hotspot("terminal", rect_pts(356, 28, 32, 50))
    room.hotspot("notiz", rect_pts(353, 95, 16, 15))
    room.hotspot("rechts", [(454, 92), (480, 88), (480, 200), (454, 200)])
    return room, [(), ("station.zelle", "station.offen")]


@builder
def build_terminal(photos):
    room = new_room("station.terminal", ambient="#3a4068")
    base = photos["terminal"].copy()
    d = ImageDraw.Draw(base)
    d.rectangle((129, 81, 209, 100), fill=(30, 34, 56))        # display window for the four digits
    d.rectangle((130, 82, 208, 99), fill=(6, 18, 26))
    bg = q(base, 0.1)
    add(room, "bg", bg, z=-10, crop=False)

    holo = blank()
    hd = ImageDraw.Draw(holo)
    hd.polygon([(89, 43), (121, 41), (121, 76), (86, 78)], fill=(6, 26, 24))
    for y in range(43, 78, 2):
        hd.line((88, y, 121, y), fill=(4, 18, 18))
    text(holo, "REAKTOR", 92, 47, GREEN)
    text(holo, "CODE?", 95, 56, GREEN)
    text(holo, "____", 97, 66, (60, 200, 120))
    hd.ellipse((177, 140, 183, 146), fill=GREEN)                # confirm key
    text(holo, "OK", 188, 141, GREEN)
    hd.rectangle((234, 125, 240, 132), fill=(200, 40, 40))      # status display
    hd.rectangle((234, 155, 240, 162), fill=(40, 120, 140))
    add(room, "screens", holo, z=-6, emissive=True)

    room.light("crt", 104, 60, "#40ff90", energy=0.9, scale=1.0, height=25, flicker="neon")
    room.light("display", 169, 90, "#40e0dc", energy=0.9, scale=1.0, height=20, flicker="neon")
    room.light("ok", 180, 143, "#50ff70", energy=0.6, scale=0.5, height=15, flicker="pulse")
    room.light("status", 237, 128, "#ff3020", energy=0.6, scale=0.5, height=15, flicker="blink")
    room.light("raum", 380, 40, "#6070d0", energy=0.5, scale=2.5, height=60)
    room.emit_particles("staub", "dust", (0, 0, 480, 240), color="#a0c0ff", amount=18, z=5)

    for i in range(4):
        room.hotspot(f"ziffer{i + 1}", rect_pts(131 + i * 19, 82, 18, 17))
        room.readout(f"digit_{i + 1}", "station.code", at_hotspot=f"ziffer{i + 1}", index=i, size=(16, 15),
                     color="#4ae0dc", background="#061418")
    room.hotspot("ok", rect_pts(144, 118, 56, 34))
    room.hotspot("zurueck", rect_pts(100, 244, 280, 26))
    return room, [()]


@builder
def build_reaktor(photos):
    room = new_room("station.reaktor", ambient="#34305c")
    base = photos["reaktor"].copy()
    d = ImageDraw.Draw(base)
    d.rectangle((97, 105, 131, 112), fill=(70, 76, 120))      # metal collar of the containment tube
    d.line((97, 105, 131, 105), fill=(170, 180, 220))
    d.line((97, 112, 131, 112), fill=(30, 32, 60))
    for x in range(100, 130, 6):
        d.point((x, 108), fill=(150, 160, 200))
    bg = q(base, 0.12)
    add(room, "bg", bg, z=-10, crop=False)

    # the fusion core: the tall column becomes a glass tube full of plasma, held by magnetic rings
    core = blank()
    cd = ImageDraw.Draw(core)
    cols = [(255, 220, 250), (255, 120, 230), MAGENTA, (190, 50, 200), (120, 30, 160)]
    for x in range(105, 124):
        t = abs(x - 114) / 9.5
        cd.line((x, 0, x, 104), fill=cols[min(4, int(t * 5))])
    for y in range(0, 104, 9):
        cd.line((107, y, 121, y + 4), fill=(255, 170, 240))
    for y in (14, 38, 62, 86):
        cd.ellipse((100, y - 3, 128, y + 3), outline=CYAN)
        cd.line((101, y, 127, y), fill=(40, 120, 160))
    cd.line((100, 104, 128, 104), fill=CYAN)
    add(room, "kern_plasma", quantize(core, FULL), z=-6, emissive=True)
    halo = blank()
    halo.alpha_composite(glow((90, 150), (150, 40, 150), 1, falloff=1.5, steps=4), (69, -20))
    add(room, "kern_halo", halo, z=-5, additive=True)

    # holo warning sign above the containment box
    sign = blank()
    sgd = ImageDraw.Draw(sign)
    sgd.polygon([(418, 12), (432, 36), (404, 36)], outline=AMBER)
    sgd.polygon([(418, 16), (429, 34), (407, 34)], fill=(60, 40, 10))
    sgd.ellipse((415, 25, 421, 31), fill=AMBER)
    sgd.point((418, 28), fill=(60, 40, 10))
    text(sign, "STRAHLUNG!", 398, 39, AMBER)
    add(room, "warnschild", sign, z=-6, emissive=True)

    # control boxes: magenta readouts
    rd = blank()
    rdd = ImageDraw.Draw(rd)
    for x0 in (403, 441):
        rdd.rectangle((x0, 62, x0 + 18, 70), fill=(20, 6, 30))
        for k in range(5):
            rdd.line((x0 + 2 + k * 3, 69, x0 + 2 + k * 3, 69 - (3 + (k * 5 + x0) % 5)), fill=MAGENTA)
    add(room, "anzeigen", rd, z=-6, emissive=True)

    # plasma cell in its holder (until the drone fetches it), radiation field around it
    cell = blank()
    ced = ImageDraw.Draw(cell)
    ced.rectangle((445, 114, 451, 128), fill=(200, 60, 200))
    ced.rectangle((446, 116, 450, 126), fill=MAGENTA)
    ced.rectangle((447, 118, 449, 122), fill=(255, 220, 250))
    ced.rectangle((444, 112, 452, 113), fill=CYAN)
    ced.rectangle((444, 129, 452, 130), fill=CYAN)
    add(room, "plasmazelle", quantize(cell, FULL), z=-5, emissive=True, toggle=("station.plasma", True))
    field = blank()
    field.alpha_composite(glow((48, 40), (120, 30, 120), 1, falloff=1.2, steps=3), (424, 101))
    add(room, "strahlungsfeld", field, z=-4, additive=True)

    room.light("kern", 114, 55, "#ff40d0", energy=2.0, scale=3.0, height=50, flicker="pulse")
    room.light("kern_cyan", 114, 90, "#40d8ff", energy=0.9, scale=1.6, height=30, flicker="neon")
    room.light("zelle", 448, 121, "#ff50e0", energy=1.0, scale=1.0, height=20, flicker="pulse",
               toggle=("station.plasma", True))
    room.light("feld", 448, 121, "#8040ff", energy=0.5, scale=1.2, height=30, flicker="neon")
    room.light("warnung", 418, 26, "#ffa020", energy=0.8, scale=0.8, height=20, flicker="blink")
    room.light("boxen", 430, 66, "#ff40c0", energy=0.5, scale=1.0, height=20, flicker="neon")
    room.light("treppe", 360, 150, "#5060c0", energy=0.4, scale=2.0, height=60)
    room.emit_particles("dampf", "steam", (60, 104, 80, 8), color="#e0b0ff", amount=16, z=5)
    room.emit_particles("dampf_rohr", "steam", (270, 125, 40, 6), color="#c0c0ff", amount=10, z=5)
    room.emit_particles("plasma", "embers", (104, 10, 20, 90), color="#ff80f0", amount=14, z=4)
    room.emit_particles("feld", "dust", (426, 102, 44, 36), color="#ff80ff", amount=14, z=5)
    room.emit_particles("staub", "dust", (0, 0, 480, 230), color="#c0a0ff", amount=20, z=5)
    room.shader_rect("flimmern", "heat_haze", (424, 100, 50, 42), params={"strength": 0.004}, z=3)
    room.shader_rect("kernflimmern", "heat_haze", (96, 0, 36, 112), params={"strength": 0.003}, z=3)
    room.shader_rect("nebel", "fog", (0, 160, 480, 110), params={"tint": "#5a2a8a", "strength": 0.2,
                                                               "speed": 0.05}, z=4)

    room.hotspot("kern", [(96, 0), (132, 0), (134, 112), (150, 150), (60, 150), (94, 112)])
    room.hotspot("warnschild", [(396, 10), (440, 10), (440, 46), (396, 46)])
    room.hotspot("zelle", [(424, 100), (472, 100), (472, 140), (424, 140)])
    room.hotspot("hinaus", [(0, 0), (46, 0), (46, 215), (0, 215)])
    return room, [(), ("station.plasma",)]


# ---------------------------------------------------------------------------------------------
# preview + main
# ---------------------------------------------------------------------------------------------
def flat_preview(scene_id, out_dir, flags=()):
    """Composites the exported layers (no lights) for a quick look; layers with a `when` follow `flags`."""
    import json
    d = room_dir(scene_id)
    m = json.load(open(os.path.join(d, "room.json"), encoding="utf-8"))
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    for layer in sorted(m["layers"], key=lambda l: l["z"]):
        when = layer.get("when")
        if when and ((when["flag"] in flags) == bool(when.get("invert"))):
            continue
        if layer["name"].startswith("view_") and layer["name"] != "view_lab":
            continue
        im = load(os.path.join(d, layer["image"]))
        if layer.get("blend") == "add":
            base = arr(canvas)
            x, y = layer["pos"]
            add_a = np.zeros_like(base)
            add_a[y:y + im.height, x:x + im.width] = arr(im)
            base[..., :3] += add_a[..., :3] * (add_a[..., 3:4] / 255.0)
            canvas = img_of(base)
        else:
            canvas.alpha_composite(im, tuple(layer["pos"]))
    os.makedirs(out_dir, exist_ok=True)
    tag = "_".join(f.replace(".", "-").replace(":", "-") for f in flags)
    canvas.convert("RGB").resize((W * 2, H * 2), Image.NEAREST).save(
        os.path.join(out_dir, f"{scene_id.replace('.', '_')}{'_' + tag if tag else ''}.png"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--preview", default=None)
    ap.add_argument("--no-stages", action="store_true")
    ap.add_argument("--only", nargs="*", default=None, help="builder names (lab, cockpit, bucht, …)")
    args = ap.parse_args(argv)
    photos = {k: graded(k) for k in SOURCES}
    build_palette(photos)
    print(f"Palette: {len(PAL)} + {len(ACCENTS)} accents -> {os.path.relpath(PALETTE_GPL, ROOT)}")
    for fn in ROOM_BUILDERS:
        if args.only and fn.__name__.replace("build_", "") not in args.only:
            continue
        room, previews = fn(photos)
        export(room)
        if args.preview:
            for flags in previews:
                flat_preview(room.scene_id, args.preview, flags)
    if not args.no_stages:
        stages = os.path.join(ART, "stages")
        subprocess.run([sys.executable, os.path.join(stages, "normals.py"), *AREAS, "--force"], check=True)
        subprocess.run([sys.executable, os.path.join(stages, "pxo.py"), *AREAS], check=True)


if __name__ == "__main__":
    main()
