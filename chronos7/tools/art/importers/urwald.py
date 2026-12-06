#!/usr/bin/env python3
"""Urwald importer: builds the four Urwald rooms from freely licensed pixel art.

  python3 tools/art/importers/urwald.py                 # all rooms + palette + normals + pxo
  python3 tools/art/importers/urwald.py --preview DIR   # also flat preview PNGs (with hotspot outlines)
  python3 tools/art/importers/urwald.py --no-stages     # skip the Laigter / Pixelorama stages

Sources (see docs/credits/urwald.md): knik1985 "Pixel Jungle" (CC-BY 3.0) and Luis Zuno (ansimuz) packs
(CC0 / free licence / CC-BY 3.0): Gothicvania Rocky Pass, Gothicvania Cemetery (dead tree), Sideview Fantasy
(lava background, treasure hoard, forest road), Super Grotto Escape, Warped Caves (stalactite). Small props and creatures (lizard guard, mini dinosaur, giant
fern, vine, branch, flint, amber, bones, pterosaurs, volcano silhouette) are drawn here with a tiny
shaded-primitive sprite kit and quantized to the shared area palette, so they sit in the same colours.

Pixel art is only used 1:1 (or integer scaled); all four rooms share one k-means palette
(art_src/palettes/urwald_assets.gpl).
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
sys.path.insert(0, ART)

from importers.common import (ASSETS, W, H, load, crop, tile_x, extend_top, kmeans_palette,  # noqa: E402
                              quantize, grade, save_palette_gpl)
from pixelkit.room import Room, ROOT  # noqa: E402

PACKS = os.path.join(ASSETS, "_packs")
JUNGLE = os.path.join(PACKS, "pixel-jungle-tile-scene/x/Jungle_pack")
ROCKY = os.path.join(PACKS, "gothicvania-rocky-pass-environment/x/Rocky Pass Files/PNG")
FANTASY = os.path.join(PACKS, "sideview-fantasy-patreon-collection/x/Sideview Fantasy Patreon Collection")
LAVA = os.path.join(FANTASY, "Environments/lava-background/PNG")
HOARD = os.path.join(FANTASY, "Environments/treasure-hoard-platform/PNG")
ROAD = os.path.join(FANTASY, "Environments/forest-road-background/PNG")
GROTTO = os.path.join(PACKS, "warped-super-grotto-escape-pack/x/Super Grotto Escape Files/Layers")

PALETTE_GPL = os.path.join(ROOT, "art_src", "palettes", "urwald_assets.gpl")
PALETTE_STRATA = {"rest": 22, "dark": 6, "green": 7, "bright": 7}   # 42 colours, k-means per group


# ================================================================================================
# image helpers (numpy float RGBA 0..255, full room size unless stated)
# ================================================================================================
def arr(img: Image.Image) -> np.ndarray:
    return np.asarray(img.convert("RGBA")).astype(np.float32)


def img_of(a: np.ndarray) -> Image.Image:
    out = np.clip(a, 0, 255).astype(np.uint8)
    out[..., 3] = np.where(a[..., 3] > 127, 255, 0)
    return Image.fromarray(out, "RGBA")


def blank(w=W, h=H) -> Image.Image:
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def place(src: Image.Image, x: int, y: int, size=(W, H)) -> Image.Image:
    """Puts `src` at (x, y) on an empty room-sized canvas (negative offsets crop)."""
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    sx0, sy0 = max(0, -x), max(0, -y)
    part = src.crop((sx0, sy0, src.width, src.height))
    out.alpha_composite(part, (max(0, x), max(0, y)))
    return out


def over(*layers: Image.Image) -> Image.Image:
    out = blank(*layers[0].size)
    for l in layers:
        out.alpha_composite(l)
    return out


def flip(img: Image.Image) -> Image.Image:
    return img.transpose(Image.FLIP_LEFT_RIGHT)


def lum(a: np.ndarray) -> np.ndarray:
    return (a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114) / 255.0


def hexc(c: str) -> np.ndarray:
    c = c.lstrip("#")
    return np.array([int(c[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def mix(img: Image.Image, color: str, amount, mask=None) -> Image.Image:
    """Blends towards a colour (amount scalar or HxW array) – atmospheric haze, tints."""
    a = arr(img)
    t = amount if isinstance(amount, np.ndarray) else np.full(a.shape[:2], float(amount), np.float32)
    if mask is not None:
        t = t * mask
    a[..., :3] = a[..., :3] * (1 - t[..., None]) + hexc(color) * t[..., None]
    return img_of(a)


def mul(img: Image.Image, color: str, amount=1.0) -> Image.Image:
    """Multiplies by a colour (shadow tint), amount 0..1."""
    a = arr(img)
    m = hexc(color) / 255.0
    t = amount if isinstance(amount, np.ndarray) else np.full(a.shape[:2], float(amount), np.float32)
    a[..., :3] = a[..., :3] * (1 - t[..., None]) + a[..., :3] * m * t[..., None]
    return img_of(a)


def split_tone(img: Image.Image, shadow: str, light: str, amount=0.5) -> Image.Image:
    """Maps luminance onto a two-colour ramp and blends it in (unifies sources from different packs)."""
    a = arr(img)
    l = lum(a)[..., None]
    ramp = hexc(shadow) * (1 - l) + hexc(light) * l
    a[..., :3] = a[..., :3] * (1 - amount) + ramp * amount
    return img_of(a)


def remap_ramp(img: Image.Image, ramp, mask=None, lo=0.0, hi=1.0) -> Image.Image:
    """Recolours by luminance onto a multi-stop ramp (list of hex), optionally only inside mask."""
    a = arr(img)
    l = np.clip((lum(a) - lo) / max(1e-3, hi - lo), 0, 1)
    stops = np.array([hexc(c) for c in ramp])
    pos = l * (len(stops) - 1)
    i0 = np.clip(pos.astype(int), 0, len(stops) - 2)
    f = (pos - i0)[..., None]
    col = stops[i0] * (1 - f) + stops[i0 + 1] * f
    if mask is None:
        mask = np.ones(a.shape[:2], bool)
    a[mask, :3] = col[mask]
    return img_of(a)


def vgrad(y0, y1, h=H, w=W, v0=0.0, v1=1.0) -> np.ndarray:
    """Vertical ramp v0 at y0 → v1 at y1 (clamped), as HxW."""
    y = np.arange(h, dtype=np.float32)[:, None]
    t = np.clip((y - y0) / max(1, y1 - y0), 0, 1)
    return np.broadcast_to(v0 + (v1 - v0) * t, (h, w)).astype(np.float32)


def radial(cx, cy, rx, ry, h=H, w=W) -> np.ndarray:
    """1 at the centre → 0 at the ellipse rim."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
    return np.clip(1 - d, 0, 1)


def key_out(img: Image.Image, color, tol=6) -> Image.Image:
    """Makes a flat background colour transparent."""
    a = arr(img)
    c = hexc(color) if isinstance(color, str) else np.asarray(color, np.float32)
    d = np.abs(a[..., :3] - c).max(-1)
    a[d <= tol, 3] = 0
    return img_of(a)


def alpha(img: Image.Image) -> np.ndarray:
    return np.asarray(img)[..., 3] > 127


def poly_mask(points, size=(W, H)) -> np.ndarray:
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).polygon([tuple(map(float, p)) for p in points], fill=255)
    return np.asarray(m) > 127


def keep(img: Image.Image, mask: np.ndarray) -> Image.Image:
    a = arr(img)
    a[~mask, 3] = 0
    return img_of(a)


def drop(img: Image.Image, mask: np.ndarray) -> Image.Image:
    return keep(img, ~mask)


def bayer(h=H, w=W) -> np.ndarray:
    b = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
    return np.tile(b, (h // 4 + 1, w // 4 + 1))[:h, :w]


def glow(field: np.ndarray, color: str, levels=6, strength=1.0) -> Image.Image:
    """Additive glow layer: a 0..1 field, banded into a few levels with ordered dither (pixel look)."""
    f = np.clip(field * strength, 0, 1)
    q = np.floor(f * levels + bayer(*f.shape)) / levels
    a = np.zeros(f.shape + (4,), np.float32)
    a[..., :3] = hexc(color) * q[..., None]
    a[..., 3] = np.where(q > 0, 255, 0)
    return img_of(a)


def outline(img: Image.Image, color: str, sides="all") -> Image.Image:
    """Adds a 1-px outline around the opaque pixels."""
    a = arr(img)
    m = a[..., 3] > 127
    n = np.zeros_like(m)
    n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]
    edge = n & ~m
    a[edge, :3] = hexc(color)
    a[edge, 3] = 255
    return img_of(a)


# ================================================================================================
# sprite kit: shaded primitives (sphere/cylinder normals → 3-4 tone ramps), inner lines, outline
# ================================================================================================
LIGHT_DIR = np.array([-0.55, -0.65, 0.52], np.float32)
LIGHT_DIR /= np.linalg.norm(LIGHT_DIR)


class Sprite:
    def __init__(self, w, h, light=LIGHT_DIR):
        self.w, self.h = w, h
        self.part = np.zeros((h, w), np.int32)       # 0 = empty, else index into self.ramps
        self.shade = np.zeros((h, w), np.float32)
        self.ramps = [None]
        self.inner = [False]
        self.light = light
        self.over_px = {}
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        self.x, self.y = x + 0.5, y + 0.5

    def _put(self, mask, shade, ramp, inner):
        self.ramps.append(ramp)
        self.inner.append(inner)
        k = len(self.ramps) - 1
        self.part[mask] = k
        self.shade[mask] = shade[mask] if isinstance(shade, np.ndarray) else shade
        return k

    def ellipse(self, cx, cy, rx, ry, ramp, inner=True, bias=0.0):
        nx, ny = (self.x - cx) / rx, (self.y - cy) / ry
        d = nx * nx + ny * ny
        m = d <= 1.0
        nz = np.sqrt(np.clip(1 - d, 0, 1))
        s = nx * self.light[0] + ny * self.light[1] + nz * self.light[2] + bias
        return self._put(m, s, ramp, inner)

    def capsule(self, pts, r0, r1, ramp, inner=True, bias=0.0):
        """Tapered tube along a polyline (legs, tails, bones, branches)."""
        pts = np.asarray(pts, np.float32)
        seg_len = np.sqrt(((pts[1:] - pts[:-1]) ** 2).sum(1))
        total = seg_len.sum()
        best = np.full((self.h, self.w), 1e9, np.float32)
        nxv = np.zeros_like(best); nyv = np.zeros_like(best); rad = np.zeros_like(best)
        acc = 0.0
        for i in range(len(pts) - 1):
            p, q = pts[i], pts[i + 1]
            d = q - p
            L2 = max(1e-6, float((d * d).sum()))
            t = np.clip(((self.x - p[0]) * d[0] + (self.y - p[1]) * d[1]) / L2, 0, 1)
            cx, cy = p[0] + t * d[0], p[1] + t * d[1]
            dist = np.sqrt((self.x - cx) ** 2 + (self.y - cy) ** 2)
            g = (acc + t * seg_len[i]) / max(total, 1e-6)
            r = r0 + (r1 - r0) * g
            score = dist / np.maximum(r, 0.3)
            better = score < best
            best = np.where(better, score, best)
            nxv = np.where(better, (self.x - cx) / np.maximum(r, 0.3), nxv)
            nyv = np.where(better, (self.y - cy) / np.maximum(r, 0.3), nyv)
            rad = np.where(better, r, rad)
            acc += seg_len[i]
        m = best <= 1.0
        nz = np.sqrt(np.clip(1 - nxv ** 2 - nyv ** 2, 0, 1))
        s = nxv * self.light[0] + nyv * self.light[1] + nz * self.light[2] + bias
        return self._put(m, s, ramp, inner)

    def poly(self, pts, ramp, shade=0.5, inner=True):
        m = poly_mask(pts, (self.w, self.h))
        return self._put(m, np.full((self.h, self.w), shade, np.float32), ramp, inner)

    def px(self, x, y, color):
        self.over_px[(int(x), int(y))] = color

    def render(self, outline_color="#120c14", thresholds=(-0.05, 0.35, 0.72), inner_line=True) -> Image.Image:
        out = np.zeros((self.h, self.w, 4), np.float32)
        for k in range(1, len(self.ramps)):
            m = self.part == k
            if not m.any():
                continue
            ramp = [hexc(c) for c in self.ramps[k]]
            idx = np.zeros(m.shape, int)
            for th in thresholds[:len(ramp) - 1]:
                idx += (self.shade > th).astype(int)
            idx = np.clip(idx, 0, len(ramp) - 1)
            cols = np.array(ramp)[idx]
            out[m, :3] = cols[m]
            out[m, 3] = 255
            if inner_line and self.inner[k]:
                # dark line where this part is overlapped by a part drawn later (in front)
                front = np.zeros_like(m)
                p = self.part
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    sh = np.roll(np.roll(p, dy, 0), dx, 1)
                    front |= (sh > k)
                line = m & front
                out[line, :3] = ramp[0] * 0.75
        for (x, y), c in self.over_px.items():
            if 0 <= x < self.w and 0 <= y < self.h:
                out[y, x, :3] = hexc(c)
                out[y, x, 3] = 255
        img = img_of(out)
        return outline(img, outline_color) if outline_color else img


# ================================================================================================
# drawn props & creatures
# ================================================================================================
def draw_schnappechse() -> Image.Image:
    """The cave guard: a knee-high snapping lizard, facing left, jaws open. ~60x34."""
    s = Sprite(64, 36)
    body = ["#1c2a22", "#2f4a33", "#4f7040", "#7d9a4c"]
    dark = ["#141e18", "#22362a", "#36523a"]
    belly = ["#6a5a32", "#a08848", "#c8b060"]
    spine = ["#5a1e18", "#a8402a", "#e07a3a"]
    # far legs (behind body)
    s.capsule([(40, 22), (43, 28), (41, 33)], 3.2, 2.2, dark)
    s.capsule([(20, 22), (17, 28), (19, 33)], 3.0, 2.0, dark)
    # tail: curls back and up
    s.capsule([(44, 20), (52, 22), (58, 19), (61, 13), (59, 9)], 5.0, 1.0, body)
    # body
    s.ellipse(32, 19, 15, 7.5, body)
    s.ellipse(31, 23, 12, 3.6, belly, bias=0.15)
    # back spines
    for i, sx in enumerate(range(20, 48, 4)):
        top = 10 if 24 <= sx <= 40 else 12
        s.poly([(sx - 2, top + 3), (sx, top - 1 - (i % 2)), (sx + 2, top + 3)], spine, shade=0.5)
    # neck + head (raised, looking left)
    s.capsule([(21, 17), (14, 13)], 5.5, 4.6, body)
    s.ellipse(11, 11, 7.5, 5.5, body)
    # upper jaw / snout
    s.poly([(2, 9), (8, 6), (14, 8), (13, 13), (2, 13)], body, shade=0.45)
    s.poly([(1, 11), (3, 9), (5, 13), (1, 13)], body, shade=0.2)
    # open lower jaw
    s.poly([(3, 16), (12, 15), (14, 14), (13, 18), (5, 19)], belly, shade=0.3)
    s.poly([(3, 14), (13, 14), (12, 16), (4, 16)], ["#3a0e12", "#7a1c22", "#a83030"], shade=0.3, inner=False)
    # near legs (in front)
    s.capsule([(38, 22), (41, 28), (38, 33)], 3.6, 2.4, body)
    s.capsule([(22, 22), (19, 28), (22, 33)], 3.4, 2.2, body)
    img = s.render()
    a = arr(img)

    def put(x, y, c):
        a[y, x, :3] = hexc(c); a[y, x, 3] = 255
    # teeth (upper + lower), eye with slit pupil, nostril, claws
    for tx in (4, 6, 8, 10, 12):
        put(tx, 14, "#f0e6c8")
    for tx in (5, 7, 9, 11):
        put(tx, 15, "#d8ccaa")
    put(10, 8, "#ffd040"); put(11, 8, "#ffd040"); put(10, 9, "#ffd040"); put(11, 9, "#120c14")
    put(9, 7, "#2f4a33"); put(10, 7, "#120c14"); put(11, 7, "#120c14"); put(12, 8, "#120c14")
    put(3, 10, "#120c14")
    for cx in (36, 38, 40, 20, 22, 24):
        put(cx, 34, "#d8ccaa")
    return img_of(a)


def draw_minisaurier() -> Image.Image:
    """Chicken-sized bipedal dinosaur, facing left, head lowered to sniff at the portal. ~36x28."""
    s = Sprite(38, 29)
    body = ["#2e2016", "#5e4228", "#9a6e38", "#cc9a52"]
    dark = ["#22180f", "#3e2c1c", "#5e4228"]
    belly = ["#5e4a30", "#a08a5a", "#d0b880"]
    s.capsule([(21, 16), (23, 21), (21, 26), (23, 27)], 2.0, 1.1, dark)            # far leg
    s.capsule([(23, 13), (29, 11), (36, 7)], 3.6, 0.6, body)                       # tail
    s.ellipse(18, 14, 7.5, 5.0, body)                                               # body
    s.ellipse(17, 17, 5.5, 2.2, belly, bias=0.2)
    s.capsule([(12, 12), (8, 14), (6, 16)], 3.0, 2.3, body)                         # neck, lowered
    s.ellipse(4.5, 17, 3.8, 2.9, body)                                              # head
    s.poly([(0, 17), (3, 15), (5, 18), (1, 19)], body, shade=0.35)                  # snout
    s.capsule([(12, 16), (10, 19), (9, 20)], 1.0, 0.7, dark)                        # tiny arm
    s.ellipse(19, 17, 3.6, 3.8, body)                                               # thigh
    s.capsule([(19, 19), (21, 23), (18, 27), (15, 27)], 1.8, 1.0, body)             # near leg
    img = s.render()
    a = arr(img)
    for x, y, c in ((4, 16, "#ffe070"), (5, 16, "#120c14"), (1, 18, "#22180f"),
                    (14, 10, "#3e2c1c"), (17, 9, "#3e2c1c"), (20, 9, "#3e2c1c"), (23, 10, "#3e2c1c"),
                    (14, 11, "#3e2c1c"), (17, 10, "#3e2c1c"), (20, 10, "#3e2c1c"), (26, 10, "#3e2c1c")):
        if a[y, x, 3] > 0:
            a[y, x, :3] = hexc(c)
    return img_of(a)


def draw_urfisch() -> Image.Image:
    """A fat primeval lobe-finned fish (coelacanth-like), swimming left. ~34x15."""
    s = Sprite(36, 16)
    body = ["#16242e", "#2e4a5a", "#527a86", "#8ab0b0"]
    fin = ["#1a2228", "#34484e", "#56706e"]
    s.poly([(27, 7), (34, 2), (33, 8), (35, 14), (27, 9)], fin, shade=0.3)          # tail
    s.ellipse(12, 11, 3.0, 2.2, fin)                                               # lobed pelvic fin
    s.ellipse(16, 7.5, 12.5, 5.2, body)                                            # body
    s.ellipse(14, 2.6, 3.5, 1.8, fin)                                              # dorsal fin
    s.ellipse(9, 9.5, 3.2, 2.0, fin)                                               # pectoral lobe
    img = s.render(outline_color="#0a1014")
    a = arr(img)
    for x, y, c in ((6, 6, "#e8e0b0"), (7, 6, "#0a1014"), (4, 8, "#0a1014"), (3, 8, "#0a1014"),
                    (14, 6, "#a8c8c0"), (18, 8, "#a8c8c0"), (22, 6, "#a8c8c0"), (12, 9, "#a8c8c0"), (20, 10, "#a8c8c0"),
                    (10, 4, "#0a1014"), (10, 5, "#16242e"), (10, 6, "#16242e"), (10, 7, "#16242e")):
        if a[y, x, 3] > 0:
            a[y, x, :3] = hexc(c)
    return img_of(a)


def draw_pterosaur(span=15, flap=0) -> Image.Image:
    """Tiny distant pterosaur silhouette (dark), crest and long wings."""
    w, h = span + 2, 7
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = (34, 22, 40, 255)
    cx = w // 2
    if flap == 0:
        d.line([(0, 2), (cx - 2, 4), (cx, 3)], fill=c)
        d.line([(w - 1, 2), (cx + 2, 4), (cx, 3)], fill=c)
    else:
        d.line([(1, 5), (cx - 2, 3), (cx, 3)], fill=c)
        d.line([(w - 2, 5), (cx + 2, 3), (cx, 3)], fill=c)
    d.point([(cx, 4), (cx - 1, 3), (cx + 1, 3), (cx - 1, 2), (cx - 2, 2), (cx - 3, 1)], fill=c)
    return im


def draw_feuerstein() -> Image.Image:
    """Dark flint with a pale, razor-sharp conchoidal edge, lying among a few pebbles. ~22x11."""
    s = Sprite(22, 11)
    ramp = ["#141820", "#2a3240", "#46546a", "#9aaabb"]
    peb = ["#3a3030", "#6a5a50", "#9a8a78"]
    s.ellipse(2.5, 8.5, 2.0, 1.4, peb)
    s.ellipse(19.5, 8.8, 1.8, 1.2, peb)
    s.poly([(3, 9), (5, 4), (10, 1), (16, 3), (18, 9)], ramp, shade=0.15)
    s.poly([(5, 4), (10, 1), (16, 3), (11, 5)], ramp, shade=0.55)
    s.poly([(10, 1), (16, 3), (14, 2)], ramp, shade=0.95)
    img = s.render(outline_color="#0c0a10")
    a = arr(img)
    for x in range(6, 16):
        y = 4 if x < 8 else 3 if x < 10 else 2 if x < 14 else 3
        a[y, x, :3] = hexc("#dce6ee")
    a[6, 9, :3] = hexc("#5a6a80"); a[7, 13, :3] = hexc("#5a6a80")
    return img_of(a)


def draw_ast() -> Image.Image:
    """Dry branch lying on the ground, ~46x10."""
    s = Sprite(48, 12)
    ramp = ["#2a1c14", "#5a4030", "#8a6a4a", "#b8966a"]
    s.capsule([(2, 8), (16, 6), (30, 6), (45, 4)], 2.2, 1.2, ramp)
    s.capsule([(20, 6), (27, 2), (31, 1)], 1.3, 0.7, ramp)
    s.capsule([(36, 5), (41, 8), (44, 9)], 1.1, 0.6, ramp)
    return s.render(outline_color="#140c0a")


def draw_liane(length=70) -> Image.Image:
    """Hanging vine with a few leaves, ~14 x length."""
    w, h = 18, length
    s = Sprite(w, h)
    green = ["#1a2a14", "#2e4a20", "#4e6e2a", "#7e9a3a"]
    pts = [(8 + 3 * np.sin(t * 0.09), t) for t in range(0, h - 2, 6)]
    s.capsule(pts, 1.4, 1.0, ["#1e2214", "#3a3e1e", "#5e5a2a", "#8a7e3a"])
    for i, (x, y) in enumerate(pts[1:-1]):
        side = 1 if i % 2 else -1
        s.ellipse(x + side * 3.2, y + 1, 2.6, 1.5, green)
    s.capsule([pts[-1], (pts[-1][0] - 2, h - 2)], 1.0, 0.6, green)
    return s.render(outline_color="#0e140c")


def draw_amber(big=True) -> Image.Image:
    """Amber nugget with a trapped insect, set in rock."""
    s = Sprite(18, 16)
    amber = ["#5a1e0a", "#a8480e", "#e88a1e", "#ffd060"]
    s.poly([(2, 10), (5, 3), (11, 1), (16, 6), (14, 13), (6, 14)], amber, shade=0.2)
    s.poly([(5, 3), (11, 1), (16, 6), (10, 6)], amber, shade=0.55)
    s.poly([(9, 2), (12, 2), (11, 4)], amber, shade=0.95)
    img = s.render(outline_color="#1a0c08", inner_line=False)
    a = arr(img)
    for x, y in ((8, 8), (9, 8), (9, 9), (10, 9), (8, 10), (10, 10), (7, 7), (11, 7), (7, 11), (11, 11)):
        a[y, x, :3] = hexc("#3a1406")
    return img_of(a)


def draw_bones() -> Image.Image:
    """A pile of gnawed bones with a small skull. ~44x18."""
    s = Sprite(46, 20)
    bone = ["#4a3a2e", "#8a7660", "#c8b694", "#ece0c0"]

    def b(p, q, r=1.4):
        s.capsule([p, q], r, r, bone)
        for e in (p, q):
            s.ellipse(e[0] - 0.8, e[1] - 0.6, 1.7, 1.5, bone)
            s.ellipse(e[0] + 0.8, e[1] + 0.6, 1.7, 1.5, bone)
    b((4, 15), (20, 12))
    b((14, 17), (30, 16))
    b((24, 11), (40, 15))
    s.capsule([(6, 10), (12, 6), (19, 5)], 1.0, 0.8, bone)          # rib
    s.capsule([(9, 12), (14, 8), (21, 8)], 1.0, 0.8, bone)
    b((30, 18), (43, 17), 1.2)
    s.ellipse(33, 9, 5.5, 4.5, bone)                               # skull
    s.poly([(36, 10), (43, 11), (42, 14), (35, 13)], bone, shade=0.3)
    img = s.render(outline_color="#140e0c")
    a = arr(img)
    for x, y in ((32, 9), (33, 9), (32, 10), (36, 12), (38, 13), (40, 13)):
        a[y, x, :3] = hexc("#1a120e")
    return img_of(a)


def draw_fern(w=156, h=128, cut=False) -> Image.Image:
    """Giant fern: arched, drooping fronds with lanceolate leaflets angled to the tip; back fronds darker.
    `cut` leaves out the big front-right frond (the one you tear off)."""
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    base = np.array([w * 0.5, h - 3.0])
    back = [(14, 30, 22), (24, 50, 30), (36, 70, 36), (48, 88, 40)]
    front = [(34, 66, 34), (70, 120, 46), (118, 164, 62), (184, 208, 104)]
    fronds = [(-82, 70, 0), (78, 72, 0), (-34, 102, 0), (22, 104, 0),
              (-66, 84, 1), (62, 86, 1), (-44, 98, 1), (40, 98, 1), (-12, 94, 1)]
    if cut:
        fronds = [f for f in fronds if f != (40, 98, 1)]
    for ang, length, depth in fronds:
        a0 = np.radians(ang)
        tones = front if depth else back
        n = int(length / 1.5)
        pts = []
        for i in range(n + 1):
            t = i / n
            a = a0 * (0.75 + 0.6 * t)
            droop = (t ** 2.2) * length * (0.35 + 0.45 * abs(np.sin(a0)))
            x = base[0] + np.sin(a) * length * t
            y = base[1] - np.cos(a) * length * t + droop
            pts.append((x, y, t))
        for i in range(3, len(pts) - 1, 3):
            x, y, t = pts[i]
            dx, dy = x - pts[i - 1][0], y - pts[i - 1][1]
            L = max(1e-3, np.hypot(dx, dy))
            tx_, ty_ = dx / L, dy / L
            ll = np.sin(np.pi * min(1, t * 1.05)) ** 0.7 * 10 + 1.5
            for side in (-1, 1):
                nx, ny = -ty_ * side, tx_ * side
                ex, ey = x + (nx * 0.78 + tx_ * 0.62) * ll, y + (ny * 0.78 + ty_ * 0.62) * ll + ll * 0.18
                up = ny < 0
                if depth:
                    c = tones[3] if (up and i % 9 == 3 and t < 0.8) else tones[2] if (up or i % 2 == 0) else tones[1]
                else:
                    c = tones[2] if up else tones[1]
                d.line([(x, y), (ex, ey)], fill=c + (255,))
                d.line([(x + tx_, y + ty_), (ex + tx_ * 0.5, ey + ty_ * 0.5)], fill=(tones[1] if up else tones[0]) + (255,))
        d.line([(p[0], p[1]) for p in pts], fill=tones[0] + (255,), width=1)
    return outline(im, "#0a120c")


def vnoise(h, w, cell, seed=0, octaves=3) -> np.ndarray:
    """Smooth multi-octave value noise in 0..1 (textures for painted shapes)."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = max(2, int(cell / (2 ** o)))
        gh, gw = h // c + 2, w // c + 2
        g = rng.random((gh, gw)).astype(np.float32)
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        fy, fx = y / c, x / c
        iy, ix = fy.astype(int), fx.astype(int)
        ty, tx = fy - iy, fx - ix
        ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
        v = (g[iy, ix] * (1 - tx) + g[iy, ix + 1] * tx) * (1 - ty) + (g[iy + 1, ix] * (1 - tx) + g[iy + 1, ix + 1] * tx) * ty
        out += v * amp
        tot += amp
        amp *= 0.5
    return out / tot


def paint_volcano(w=300, h=130, seed=7, near=False):
    """Volcano silhouette: concave cone with a shoulder, sunset-lit right flank, gullies, crater glow,
    two lava rivulets. Returns (volcano image w x h, smoke field h2 x w as 0..1, crater xy)."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, top = w * 0.46, 16.0
    crater_half = 13
    n1 = vnoise(1, w, 18, seed, 3)[0] * 2 - 1
    def cone(cx_, top_, half, steep):
        dx = np.abs(x[0] - cx_)
        return top_ + np.where(dx < half, 0, ((np.maximum(dx - half, 0)) / (w * 0.5)) ** steep * (h - top_) * 1.25)
    prof = np.minimum(cone(cx, top, crater_half, 1.45), cone(cx + w * 0.22, top + 34, 8, 1.3))
    prof = prof + n1 * 3.0
    mask = y >= prof[None, :]
    notch = (np.abs(x - cx) < crater_half - 2) & (y < top + 3)
    mask &= ~notch
    # facing: -1 left flank … +1 right flank (by local slope of the profile)
    slope = np.gradient(prof)
    face = np.clip(-slope / 2.5, -1, 1)[None, :] * np.ones((h, 1))
    face = np.where(np.abs(x - cx) < crater_half, 0.2, face)
    depth = np.clip((y - prof[None, :]) / 60.0, 0, 1)
    # gullies radiate from the crater down the flanks
    ang = np.arctan2(x - cx, y - top + 10)
    ring = vnoise(1, 900, 9, seed + 2, 2)[0]
    gul = ring[((ang + np.pi) / (2 * np.pi) * 899).astype(int)]
    gul = gul * 0.75 + vnoise(h, w, 14, seed + 1, 2) * 0.25
    light = 0.5 + 0.42 * face - 0.25 * depth + (gul - 0.5) * 0.35
    if near:
        dark, midc, lit = hexc("#1c1422"), hexc("#3e2a3a"), hexc("#8a4a42")
    else:
        dark, midc, lit = hexc("#3a3050"), hexc("#5e4a68"), hexc("#b07a7a")
    l3 = np.clip(light, 0, 1)[..., None]
    col = np.where(l3 < 0.5, dark + (midc - dark) * (l3 / 0.5), midc + (lit - midc) * ((l3 - 0.5) / 0.5))
    a = np.zeros((h, w, 4), np.float32)
    a[..., :3] = col
    a[..., 3] = np.where(mask, 255, 0)
    # crater rim glow
    rim = mask & (y < top + 6) & (np.abs(x - cx) < crater_half + 8)
    a[rim, :3] = a[rim, :3] * 0.35 + hexc("#ff7a30") * 0.65
    rim2 = mask & (y < top + 2) & (np.abs(x - cx) < crater_half + 3)
    a[rim2, :3] = hexc("#ffc060")
    # lava rivulets (wiggly, fading)
    for k, (dxs, drift, ln) in enumerate([(-5, -0.5, 0.5), (4, 0.4, 0.34), (-1, -0.15, 0.22)]):
        x0 = cx + dxs
        walk = 0.0
        for yy in range(int(top + 3), int(top + 3 + (h - top) * ln)):
            tt = (yy - top) / (h - top)
            walk += drift * (0.5 + 0.9 * tt) + rng.normal(0, 0.35)
            xx = x0 + walk + 2.2 * np.sin(yy * 0.13 + k * 2.1) * min(1.0, tt * 6)
            xi = int(round(xx))
            if 0 <= xi < w and mask[yy, xi]:
                c = "#ffb040" if tt < 0.12 else "#e8601e" if tt < 0.35 else "#a83a1e"
                a[yy, xi, :3] = hexc(c)
                if near and xi + 1 < w:
                    a[yy, xi + 1, :3] = hexc("#ff9a30" if tt < 0.3 else "#d8501e")
                    if xi - 1 >= 0 and rng.random() < 0.4:
                        a[yy, xi - 1, :3] = hexc("#a83a1e")
                elif tt < 0.3 and rng.random() < 0.5 and xi + 1 < w:
                    a[yy, xi + 1, :3] = hexc("#c8481e")
    volcano = img_of(a)
    # smoke plume field above the crater, drifting right
    h2 = 110
    yy, xx = np.mgrid[0:h2, 0:w].astype(np.float32)
    sm = np.zeros((h2, w), np.float32)
    nz = vnoise(h2, w, 9, seed + 5, 3)
    for i in range(80):
        tt = i / 80
        px_ = cx + tt * tt * 110 + np.sin(tt * 6) * 5
        py_ = h2 + 2 - tt * (h2 + 10)
        r = 5 + tt * 24
        sm = np.maximum(sm, np.clip(1 - np.sqrt((xx - px_) ** 2 + ((yy - py_) * 1.4) ** 2) / r, 0, 1) * (1 - tt * 0.75))
    sm = np.clip(sm * (0.55 + 0.9 * nz), 0, 1)
    return volcano, sm, (cx, top)


def smoke_layer(field: np.ndarray, tones=("#4a3a58", "#5e4a66", "#7a6478"), thresh=0.12) -> Image.Image:
    """Opaque dithered smoke from a 0..1 field (three tones)."""
    f = np.clip((field - thresh) / (1 - thresh), 0, 1)
    q = np.floor(f * 3 + bayer(*f.shape))
    a = np.zeros(f.shape + (4,), np.float32)
    for i, t in enumerate(tones):
        a[q == i + 1, :3] = hexc(t)
    a[q >= 3, :3] = hexc(tones[-1])
    a[..., 3] = np.where(q >= 1, 255, 0)
    return img_of(a)



def fill_holes(img: Image.Image, color: str) -> Image.Image:
    """Fills transparent regions that are enclosed by opaque pixels (arch openings) with a colour."""
    a = arr(img)
    m = Image.fromarray(np.where(a[..., 3] > 127, 255, 0).astype(np.uint8), "L")
    pad = Image.new("L", (m.width + 2, m.height + 2), 0)
    pad.paste(m, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    holes = np.asarray(pad)[1:-1, 1:-1] == 0
    a[holes, :3] = hexc(color)
    a[holes, 3] = 255
    return img_of(a), holes


def bark_fill(img: Image.Image, region: np.ndarray, ramp, seed=4) -> Image.Image:
    """Repaints opaque pixels inside `region` with cylinder-shaded vertical bark (keeps the silhouette)."""
    a = arr(img)
    op = (a[..., 3] > 127) & region
    h, w = op.shape
    streak = vnoise(h, w, 3, seed, 2)
    streak = np.repeat(streak[::5], 5, axis=0)[:h]
    stops = np.array([hexc(c) for c in ramp])
    for y in range(h):
        xs = np.nonzero(op[y])[0]
        if len(xs) < 2:
            continue
        # contiguous runs per row → one trunk/branch cross-section each
        runs = np.split(xs, np.nonzero(np.diff(xs) > 1)[0] + 1)
        for r in runs:
            x0, x1 = r[0], r[-1]
            u = (r - x0) / max(1, x1 - x0) * 2 - 1
            shade = np.clip(0.55 - 0.45 * u + (streak[y, r] - 0.5) * 0.7, 0, 0.999)
            edge = (r == x0) | (r == x1)
            idx = (shade * len(stops)).astype(int)
            idx[edge] = 0
            a[y, r, :3] = stops[idx]
    return img_of(a)


def texture_poly(tile: Image.Image, polygon, size=(W, H), offset=(0, 0)) -> Image.Image:
    """Fills a polygon with a repeated texture tile."""
    tw, th = tile.size
    big = Image.new("RGBA", size, (0, 0, 0, 0))
    for yy in range(-th + offset[1] % th, size[1], th):
        for xx in range(-tw + offset[0] % tw, size[0], tw):
            big.alpha_composite(tile, (xx, yy)) if xx >= 0 and yy >= 0 else big.paste(tile, (xx, yy), tile)
    return keep(big, poly_mask(polygon, size))


def recolor_by_hue(img: Image.Image, select, ramp, lo=0.0, hi=1.0) -> Image.Image:
    """Recolours the pixels picked by select(rgb array)->mask onto a luminance ramp."""
    a = arr(img)
    m = select(a[..., :3]) & (a[..., 3] > 127)
    return remap_ramp(img, ramp, mask=m, lo=lo, hi=hi)


def is_warm(rgb):   # reds / pinks / magentas (crystals, lava)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (r > g * 1.35) & (r > 90)


def lava_field(w, h, seed=21) -> Image.Image:
    """Crusted lava lake in perspective: dark plates, glowing cracks, molten pools, bright shoreline."""
    big = vnoise(h * 3, w, 20, seed, 3)
    pools = vnoise(h * 3, w, 34, seed + 1, 2)
    y = np.arange(h, dtype=np.float32)
    src = ((y / max(1, h - 1)) ** 0.62 * (h * 3 - 1)).astype(int)
    n, pl = big[src], pools[src]
    c = np.abs(n - 0.5) + (bayer(h, w) - 0.5) * 0.02
    a = np.zeros((h, w, 4), np.float32)
    a[..., :3] = np.where((pl > 0.55)[..., None], hexc("#7a2412"), hexc("#4a160e"))
    a[c < 0.085, :3] = hexc("#a8301a")
    a[c < 0.05, :3] = hexc("#e8601e")
    a[c < 0.022, :3] = hexc("#ffb030")
    molten = (pl > 0.68) | (y[:, None] < 6 + 3 * (bayer(h, w) > 0.5))
    a[molten & (c >= 0.022), :3] = hexc("#e8601e")
    a[(pl > 0.76) & (c >= 0.022), :3] = hexc("#ffb030")
    a[:2, :, :3] = hexc("#ffd060")
    a[..., 3] = 255
    return img_of(a)


def draw_lavafall(x, y0, y1, w=12, seed=5) -> Image.Image:
    """A lava fall pouring from a rock lip at (x, y0) into the lake at y1: banded flow, bright core, splash."""
    h = y1 - y0
    rng = np.random.default_rng(seed)
    a = np.zeros((H, W, 4), np.float32)
    flow = vnoise(h * 2, w + 8, 3, seed, 2)
    for i in range(h):
        t = i / h
        cxx = x + w / 2 + 3 * t * t                      # the stream curves slightly outwards
        half = w / 2 * (0.75 + 0.35 * t)
        for xx in range(int(cxx - half - 1), int(cxx + half + 2)):
            u = abs(xx + 0.5 - cxx) / half
            if u > 1 or not (0 <= xx < W):
                continue
            band = flow[(i * 2 + int(t * 9)) % (h * 2), min(w + 7, max(0, xx - x + 2))]
            v = (1 - u) * 0.75 + band * 0.45
            c = "#ffe070" if v > 0.82 else "#ffb030" if v > 0.6 else "#e8601e" if v > 0.38 else "#a8301a"
            a[y0 + i, xx, :3] = hexc(c)
            a[y0 + i, xx, 3] = 255
    for k in range(26):                                   # splash
        ang = rng.uniform(np.pi * 1.05, np.pi * 1.95)
        r = rng.uniform(2, 9)
        sx, sy = int(x + w / 2 + 3 + np.cos(ang) * r * 1.6), int(y1 + np.sin(ang) * r * 0.6)
        if 0 <= sx < W and 0 <= sy < H:
            a[sy, sx, :3] = hexc("#ffd060" if r < 5 else "#e8601e"); a[sy, sx, 3] = 255
    return img_of(a)


def footprints(points, size=(W, H), color="#2a1a14", rim="#6a4a30") -> Image.Image:
    """Three-toed footprints in mud along a list of (x, y, flip)."""
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c, rc = tuple(hexc(color).astype(int)) + (255,), tuple(hexc(rim).astype(int)) + (255,)
    for (x, y, f) in points:
        s = -1 if f else 1
        d.ellipse([x - 2, y - 1, x + 2, y + 2], fill=c)
        for dx, dy in ((-4, -3), (0, -5), (4, -3)):
            d.line([(x, y), (x + dx * s if dx else x, y + dy)], fill=c, width=2)
        d.point([(x - 3, y + 2), (x + 3, y + 2), (x, y + 3)], fill=rc)
    return im


# ================================================================================================
# room assembly
# ================================================================================================
class Spec:
    """One room: layers (PIL, unquantized) + lights/particles/effects/hotspots, written via pixelkit.Room."""

    def __init__(self, scene_id, ambient):
        self.scene_id = scene_id
        self.ambient = ambient
        self.layers = []
        self.lights, self.particles, self.effects, self.hotspots = [], [], [], []

    def layer(self, name, img, z, kind="lit", toggle=None, dither=0.0, crop=False, normal=True):
        """kind: lit (reacts to lights, gets a normal map) | emissive (self-lit) | additive (glow)."""
        self.layers.append(dict(name=name, img=img, z=z, kind=kind, toggle=toggle, dither=dither, crop=crop,
                                normal=normal))

    def light(self, *a, **k):
        self.lights.append((a, k))

    def particles_(self, *a, **k):
        self.particles.append((a, k))

    def effect(self, *a, **k):
        self.effects.append((a, k))

    def hotspot(self, hid, polygon, art=()):
        self.hotspots.append((hid, polygon, list(art)))

    def flat(self, states=None) -> Image.Image:
        """Flattened default state (items present), additive layers added on top."""
        states = states or {}
        base = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        a = arr(base)
        for l in sorted(self.layers, key=lambda l: l["z"]):
            if l["toggle"]:
                flag, inv = l["toggle"]
                on = states.get(flag, False)
                if on == inv:
                    continue
            la = arr(l["img"])
            if l["kind"] == "additive":
                a[..., :3] = np.minimum(255, a[..., :3] + la[..., :3] * (la[..., 3:] > 0))
            else:
                m = la[..., 3] > 127
                a[m, :3] = la[m, :3]
        return img_of(a)


def write(spec: Spec, palette: np.ndarray):
    room = Room(spec.scene_id, palette=None, ambient=spec.ambient)
    room.quantize = False
    room.source = "assets (knik1985, ansimuz) via tools/art/importers/urwald.py"
    for l in spec.layers:
        img = l["img"]
        if l["kind"] != "additive":
            img = quantize(img, palette, dither=l["dither"])
        a = arr(img)
        lay = room.layer(l["name"], z=l["z"], emissive=l["kind"] == "emissive", additive=l["kind"] == "additive",
                         crop=l["crop"], toggle=l["toggle"], normal=l["normal"] and l["kind"] == "lit")
        lay.rgb = a[..., :3] / 255.0
        lay.alpha = (a[..., 3] > 127).astype(np.float32)
        hm = lum(a)
        lay.height = np.clip(hm * 0.85 + 0.1, 0, 1).astype(np.float32)
    for a, k in spec.lights:
        room.light(*a, **k)
    for a, k in spec.particles:
        room.emit_particles(*a, **k)
    for a, k in spec.effects:
        room.shader_rect(*a, **k)
    for hid, poly, art in spec.hotspots:
        room.hotspot(hid, poly, art=art)
    out = room.export(verbose=True)
    # stale .import files of PNGs that no longer exist
    for f in os.listdir(out):
        if f.endswith(".import") and not os.path.exists(os.path.join(out, f[:-7])):
            os.remove(os.path.join(out, f))
    return out


# ------------------------------------------------------------------------------------------------
# shared sky / ground pieces
# ------------------------------------------------------------------------------------------------
def dusk_sky(xoff=16, mood="dusk") -> Image.Image:
    """Rocky Pass cloud sky (ansimuz), graded to a volcanic dusk: violet top, glowing orange horizon."""
    sky = load(os.path.join(ROCKY, "back.png"))
    sky = sky.crop((xoff, 0, xoff + W, 240))
    full = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    full.alpha_composite(sky, (0, 0))
    a = arr(full)
    a[240:] = a[239]
    full = img_of(a)
    if mood == "dusk":
        full = split_tone(full, "#2a2050", "#ffb890", 0.55)
        full = mix(full, "#3a2c5e", vgrad(0, 120, v0=0.55, v1=0.0))
        full = mix(full, "#ff9a60", vgrad(70, 150, v0=0.0, v1=0.45))
    else:  # ash: dark smoky red
        full = split_tone(full, "#1a0c14", "#c8503a", 0.75)
        full = mix(full, "#120a14", vgrad(0, 140, v0=0.7, v1=0.0))
        full = mix(full, "#ff5a2a", vgrad(90, 200, v0=0.0, v1=0.35))
    return full


def ground_strip(height=40, y_src=186) -> Image.Image:
    """Forest-road ground (ansimuz): dirt and grass, tiled across the room."""
    front = load(os.path.join(ROAD, "front.png"))
    strip = front.crop((0, y_src, front.width, front.height))
    return tile_x(strip, W)


def knik(name):
    return load(os.path.join(JUNGLE, name))


# ------------------------------------------------------------------------------------------------
# LICHTUNG
# ------------------------------------------------------------------------------------------------
def build_lichtung() -> Spec:
    sp = Spec("urwald.lichtung", ambient="#8c88a8")
    sp.layer("sky", dusk_sky(16), -30, kind="emissive", dither=0.25, normal=False)

    volc, smoke, (ccx, ccy) = paint_volcano(300, 130)
    vx, vy = -10, 40
    sp.layer("smoke", place(smoke_layer(smoke), vx, vy + int(ccy) - 108), -28, normal=False)
    sp.layer("volcano", place(volc, vx, vy), -27)
    cx, cy = vx + int(ccx), vy + int(ccy)
    sp.layer("volcano_glow", glow(radial(cx, cy, 30, 18) ** 1.5, "#ff6a2a", strength=0.7), -26, kind="additive")

    pt = blank()
    for (x, y, sz, f) in ((330, 30, 21, 0), (362, 44, 15, 1), (306, 50, 11, 0), (395, 26, 9, 1)):
        pt.alpha_composite(draw_pterosaur(sz, f), (x, y))
    sp.layer("pterosaurs", pt, -25, normal=False)

    far = place(knik("BG_ground_far.png"), 0, 100 - 181)
    far = split_tone(far, "#2a2846", "#b090a8", 0.6)
    far = mix(far, "#8a7090", 0.4)
    sp.layer("far_trees", far, -24, normal=False)
    mid = place(knik("BG_ground_middle.png"), -40, 118 - 212)
    mid = split_tone(mid, "#16202e", "#7a8a6a", 0.6)
    mid = mix(mid, "#4e4a6a", 0.3)
    sp.layer("mid_trees", mid, -22)
    close = place(knik("BG_ground_close.png"), -10, 204 - 400)
    close = split_tone(close, "#0c1618", "#8a9a5a", 0.5)
    close = mul(close, "#9aa0c0", 0.4)
    sp.layer("bank", close, -20)

    river = knik("river.png").crop((0, 390, 512, 390 + 60))
    river = place(river, -16, 198)
    river = split_tone(river, "#0a1222", "#4a7a90", 0.7)
    rl = lum(arr(river))
    river = mix(river, "#e0a090", np.clip((rl - 0.3) * 2.0, 0, 0.75) * vgrad(198, 236, v0=1.0, v1=0.2))
    river = mul(river, "#6a7a9a", vgrad(198, 240, v0=0.0, v1=0.5))
    sp.layer("river", river, -18, dither=0.2)

    fish = draw_urfisch()
    fish = mix(fish, "#1e4a5a", vgrad(-4, 16, 16, 36, 0.1, 0.55))      # sinks into the water towards the belly
    sp.layer("fish", place(fish, 86, 210), -17, toggle=("urwald.fisch", True), crop=True)
    rip = blank()
    d = ImageDraw.Draw(rip)
    for (x0, x1, y) in ((84, 94, 210), (100, 110, 209), (114, 120, 211), (92, 104, 226)):
        d.line([(x0, y), (x1, y)], fill=(170, 210, 220, 255))
    sp.layer("fish_ripples", rip, -16, toggle=("urwald.fisch", True), crop=True, normal=False)

    shore = place(ground_strip(), 0, 234)
    shore = split_tone(shore, "#141018", "#9a8a5a", 0.35)
    sp.layer("shore", shore, -15)

    small_fern = load(os.path.join(GROTTO, "props/palm.png"))
    deco = blank()
    deco.alpha_composite(small_fern, (152, 210))
    deco.alpha_composite(flip(small_fern), (268, 214))
    deco.alpha_composite(load(os.path.join(GROTTO, "props/plant-big.png")), (40, 230))
    deco = split_tone(deco, "#0c1814", "#8aa060", 0.35)
    sp.layer("ferns_small", deco, -14)

    sp.layer("feuerstein", place(draw_feuerstein(), 126, 254), -12, toggle=("picked-up:feuerstein", True), crop=True)
    sp.layer("saurier", place(draw_minisaurier(), 252, 233), -11, crop=True)

    px, py, pw, ph = 196, 156, 54, 96
    sp.effect("portal", "portal", (px, py, pw, ph), params={"tint": "#5ae6ff", "intensity": 1.3}, z=3)
    refl = radial(px + pw / 2, py + ph - 2, 36, 7) + radial(px + pw / 2, 224, 9, 22) * 0.55
    sp.layer("portal_glow", glow(refl, "#3ac8e8", strength=0.75), 2, kind="additive")

    sp.layer("fern", place(draw_fern(), 316, 146), 1, toggle=("urwald.farn", True))
    sp.layer("fern_cut", place(draw_fern(cut=True), 316, 146), 1, toggle=("urwald.farn", False))

    trunk = mul(knik("Tree_2.png"), "#2e2840", 0.82)
    sp.layer("fg_trunk", place(trunk, -168, -98), 8)

    sp.light("abendsonne", 470, 24, "#ffb070", energy=0.95, scale=3.8, height=70)
    sp.light("vulkanglut", cx, cy, "#ff5a20", energy=0.7, scale=1.0, height=40, flicker="fire_soft")
    sp.light("portal", px + pw // 2, py + ph // 2, "#5ae6ff", energy=1.1, scale=1.8, height=30, flicker="pulse")
    sp.light("abendlicht", 380, 236, "#ff9060", energy=0.8, scale=2.6, height=40)
    sp.effect("lichtstrahl", "light_shaft", (0, 0, 0, 0), params={"tint": "#ffc890", "strength": 0.12, "angle": 0.5},
              z=4, polygon=[(372, -70), (470, -70), (310, 240), (226, 240)])
    sp.effect("flussnebel", "fog", (0, 186, 480, 50), params={"tint": "#8a9ab8", "strength": 0.14, "speed": 0.04}, z=0)
    sp.particles_("gluehwuermchen", "dust", (20, 140, 440, 110), color="#d8ff70", amount=22, z=6)
    sp.particles_("pollen", "dust", (200, 20, 280, 160), color="#ffd8a0", amount=12, z=5)

    sp.hotspot("himmel", [(40, 0), (480, 0), (480, 92), (330, 100), (230, 84), (190, 50), (150, 30), (100, 30), (40, 22)])
    sp.hotspot("vulkan", [(112, 52), (168, 52), (200, 76), (236, 108), (54, 108), (90, 74)])
    sp.hotspot("bach", [(28, 202), (452, 202), (452, 236), (28, 238)])
    sp.hotspot("maschine", [(198, 158), (248, 158), (250, 250), (196, 250)])
    sp.hotspot("saurier", [(250, 238), (290, 238), (290, 262), (250, 262)])
    sp.hotspot("feuerstein", [(124, 251), (150, 251), (150, 267), (124, 267)])
    sp.hotspot("farn", [(330, 150), (446, 150), (452, 270), (320, 270)])
    sp.hotspot("links", [(0, 120), (28, 120), (28, 270), (0, 270)])
    sp.hotspot("rechts", [(452, 150), (480, 150), (480, 270), (452, 270)])
    return sp


# ------------------------------------------------------------------------------------------------
# VULKAN
# ------------------------------------------------------------------------------------------------
def build_vulkan() -> Spec:
    sp = Spec("urwald.vulkan", ambient="#7a5a70")
    sp.layer("sky", dusk_sky(30, mood="ash"), -30, kind="emissive", dither=0.25, normal=False)

    volc, smoke, (ccx, ccy) = paint_volcano(440, 210, seed=11, near=True)
    vx, vy = -40, 10
    cx, cy = vx + int(ccx), vy + int(ccy)
    sp.layer("smoke", place(smoke_layer(smoke, ("#2a1a24", "#3e2630", "#5a3438")), vx, cy - 108), -29, normal=False)
    sp.layer("volcano", place(volc, vx, vy), -28)
    sp.layer("crater_glow", glow(radial(cx, cy, 40, 22) ** 1.5, "#ff5a1a", strength=0.75), -27, kind="additive")

    ridge = load(os.path.join(ROCKY, "middle.png"))
    ridge = place(ridge, -20, 150 - 93)
    ridge = split_tone(ridge, "#140c14", "#7a3a3a", 0.75)
    ridge = mix(ridge, "#ff6a30", vgrad(150, 210, v0=0.0, v1=0.18))
    sp.layer("ridge", ridge, -26)

    cliff = load(os.path.join(LAVA, "middle-rocks.png"))
    cliff = split_tone(cliff, "#100810", "#a03a2a", 0.35)
    sp.layer("cliff", place(cliff, -66, -32), -24)
    fx_, fy_ = 50, 118
    sp.layer("lavafall", draw_lavafall(fx_, fy_, 212), -23, kind="emissive")

    sp.layer("lava", place(lava_field(W, 60), 0, 210), -20, kind="emissive")
    sp.layer("lava_glow", glow(vgrad(110, 212, v0=0.0, v1=1.0) ** 2.2 * 0.5 * (1 - vgrad(211, 212)), "#ff6a20", levels=8), -19,
             kind="additive")
    rock_tile = load(os.path.join(ROCKY, "tileset.png")).crop((48, 28, 80, 76))
    shore = texture_poly(rock_tile, [(0, 228), (26, 222), (54, 226), (76, 238), (90, 256), (96, 270), (0, 270)])
    shore = split_tone(shore, "#0c0608", "#6a3a32", 0.75)
    sp.layer("fg_shore", shore, -14)

    block = load(os.path.join(ROCKY, "tileset.png")).crop((48, 16, 80, 80))
    ledge_strip = tile_x(block, W)
    ledge = place(ledge_strip, 0, 206)
    la_ = arr(ledge)
    ledge = keep(img_of(la_), poly_mask([(258, 270), (266, 238), (284, 222), (320, 210), (480, 204), (480, 270)]))
    ledge = split_tone(ledge, "#120a10", "#8a4a3a", 0.7)
    sp.layer("ledge", ledge, -15)

    tree = load(os.path.join(PACKS, "gothicvania-cemetery-pack/x/gothicvania-cemetery-files/PNG/Environment/sliced-objects/tree-3.png"))
    trunk_region = np.zeros((tree.height, tree.width), bool)
    trunk_region[38:, 45:125] = True
    tree = bark_fill(tree, trunk_region, ["#1a0e16", "#2e1a22", "#4a2a2a", "#6a3e34"])
    tree = split_tone(tree, "#140a10", "#7a4a40", 0.4)
    tx, ty = 300, 210 - 171 + 6
    sp.layer("tree", place(tree, tx, ty), -12)

    lian = draw_liane(78)
    lx, ly = tx + 40, ty + 58
    sp.layer("liane", place(lian, lx, ly), -11, toggle=("picked-up:liane", True), crop=True)
    ast = draw_ast()
    ax, ay = 400, 226
    sp.layer("ast", place(ast, ax, ay), -10, toggle=("picked-up:ast", True), crop=True)


    sp.light("lava", 130, 236, "#ff6a20", energy=1.3, scale=3.4, height=30, flicker="fire")
    sp.light("lavafall", fx_ + 14, 170, "#ff8a30", energy=0.9, scale=1.5, height=30, flicker="fire")
    sp.light("krater", cx, cy, "#ff4a10", energy=0.9, scale=1.8, height=50, flicker="fire_soft")
    sp.light("lava_rechts", 330, 214, "#ff7a30", energy=0.85, scale=1.9, height=30, flicker="fire")
    sp.light("himmel", 430, 10, "#9a7ad0", energy=0.45, scale=3.0, height=60)
    sp.effect("hitzeflimmern", "heat_haze", (0, 150, 480, 80), params={"strength": 0.004}, z=4)
    sp.effect("hitze_fall", "heat_haze", (fx_ - 10, fy_, 50, 110), params={"strength": 0.003}, z=4)
    sp.particles_("glut", "embers", (0, 206, 260, 14), color="#ffb040", amount=34, z=5)
    sp.particles_("funken_fall", "embers", (fx_, 196, 30, 16), color="#ffd060", amount=12, z=5)
    sp.particles_("asche", "snow", (0, -10, 480, 40), color="#8a7a7a", amount=30, z=6)
    sp.particles_("krater_rauch", "steam", (cx - 12, cy - 6, 24, 8), color="#6a5058", amount=10, z=-27)

    sp.hotspot("vulkan", [(cx - 26, cy - 6), (cx + 26, cy - 6), (cx + 90, cy + 70), (cx + 150, 150), (cx - 150, 150), (cx - 80, cy + 60)])
    sp.hotspot("lava", [(0, 212), (fx_, 212), (fx_ + 2, fy_ + 8), (fx_ + 28, fy_ + 8), (fx_ + 30, 212), (262, 212), (256, 270), (96, 270), (76, 238), (0, 228)])
    sp.hotspot("baum", [(tx + 10, ty + 10), (tx + 170, ty + 50), (tx + 170, ty + 100), (tx + 110, ty + 110),
                        (tx + 112, ty + 170), (tx + 52, ty + 170), (tx + 60, ty + 100), (tx, ty + 70)])
    sp.hotspot("liane", [(lx + 1, ly), (lx + 17, ly), (lx + 17, ly + 78), (lx + 1, ly + 78)])
    sp.hotspot("ast", [(ax - 2, ay - 2), (ax + 50, ay - 2), (ax + 50, ay + 14), (ax - 2, ay + 14)])
    sp.hotspot("rechts", [(456, 120), (480, 120), (480, 270), (456, 270)])
    return sp


# ------------------------------------------------------------------------------------------------
# FELSEN
# ------------------------------------------------------------------------------------------------
def build_felsen() -> Spec:
    sp = Spec("urwald.felsen", ambient="#8a86a6")
    sp.layer("sky", dusk_sky(30), -30, kind="emissive", dither=0.25, normal=False)
    mts = place(load(os.path.join(ROCKY, "middle.png")), -40, 106 - 93)
    mts = split_tone(mts, "#2a2440", "#b08aa0", 0.65)
    mts = mix(mts, "#8a6a8a", 0.35)
    sp.layer("mountains", mts, -28, normal=False)
    far = place(knik("BG_ground_far.png"), 0, 138 - 181)
    far = mix(split_tone(far, "#2a2846", "#b090a8", 0.6), "#8a7090", 0.4)
    sp.layer("far_trees", far, -26, normal=False)

    near = load(os.path.join(ROCKY, "near.png"))
    near, holes = fill_holes(near, "#542438")
    na = arr(near)
    flat = (np.abs(na[..., :3] - np.array([84, 36, 56])).max(-1) < 3) & (na[..., 3] > 0)
    tex = vnoise(near.height, near.width, 7, 9, 2) + (bayer(near.height, near.width) - 0.5) * 0.12
    na[flat & (tex > 0.64), :3] = hexc("#64303e")
    na[flat & (tex < 0.33), :3] = hexc("#46202f")
    near = img_of(na)
    rx, ry = 60, 234 - 240
    rock = place(near, rx, ry)
    # cave mouth
    mouth = [(238, 236), (239, 204), (244, 180), (254, 162), (270, 152), (286, 155), (299, 168), (306, 192), (308, 236)]
    mm = poly_mask(mouth)
    ra = arr(rock)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    depth = np.clip((yy - 150) / 90.0, 0, 1)
    dd = np.clip(radial(273, 214, 40, 66) * 1.6, 0, 1)
    q = np.floor(dd * 3 + bayer() * 0.999)
    inner = np.array([hexc("#2a1424"), hexc("#140a14"), hexc("#0a060c"), hexc("#06040a")])
    ra[mm, :3] = inner[np.clip(q, 0, 3).astype(int)][mm]
    ra[mm, 3] = 255
    # rim: lit upper-left edge, shadowed band inside the top
    edge = np.zeros_like(mm)
    edge[1:] |= mm[:-1] & ~mm[1:]
    edge[:, 1:] |= mm[:, :-1] & ~mm[:, 1:]
    edge[:, :-1] |= mm[:, 1:] & ~mm[:, :-1]
    ra[edge & (xx < 290), :3] = hexc("#b8644a")
    ra[edge & (xx >= 290), :3] = hexc("#6a2c34")
    rock = img_of(ra)
    rock = split_tone(rock, "#160a12", "#c87a5a", 0.3)
    sp.layer("rock", rock, -22)
    # teeth of rock hanging into the mouth
    teeth = blank()
    d = ImageDraw.Draw(teeth)
    for (x0, x1, y0, ln) in ((250, 256, 168, 9), (262, 267, 156, 7), (284, 290, 158, 11), (296, 300, 172, 6)):
        d.polygon([(x0, y0), (x1, y0), ((x0 + x1) / 2, y0 + ln)], fill=(84, 36, 56, 255))
        d.line([(x0, y0), ((x0 + x1) / 2, y0 + ln)], fill=(150, 80, 70, 255))
    sp.layer("mouth_teeth", teeth, -21)
    sp.layer("cave_glow", glow(radial(274, 214, 22, 20) ** 1.5, "#ffa030", strength=0.5), -20, kind="additive")

    vines = blank()
    for (x, y, ln) in ((168, 126, 60), (196, 92, 70), (328, 98, 52), (360, 134, 44)):
        vines.alpha_composite(draw_liane(ln), (x, y))
    vines = split_tone(vines, "#0c140c", "#7a9a4a", 0.25)
    sp.layer("vines", vines, -19)

    close = knik("BG_ground_close.png").crop((0, 185, 240, 400))
    close = split_tone(close, "#0c1618", "#8a9a5a", 0.5)
    close = mul(close, "#9aa0c0", 0.4)
    close = place(close, -40, 236 - 215)
    yy_, xx_ = np.mgrid[0:H, 0:W].astype(np.float32)
    edge_x = 166 + 9 * np.sin(yy_ * 0.21) + 7 * np.sin(yy_ * 0.07 + 1.3) - np.clip(yy_ - 150, 0, 90) * 0.15
    sp.layer("jungle_left", keep(close, (xx_ < edge_x) | (yy_ < 150)), -18)

    ground = place(ground_strip(), 0, 228)
    ga = arr(ground)
    mud = (radial(250, 252, 120, 20) > 0) & (ga[..., 3] > 0)
    ground = mix(img_of(ga), "#3a2a20", np.clip(radial(250, 252, 120, 20) * 2.2, 0, 0.85))
    ground = split_tone(ground, "#141018", "#9a8a5a", 0.35)
    sp.layer("ground", ground, -16)
    prints = [(150, 262, 0), (166, 256, 1), (184, 254, 0), (200, 249, 1), (218, 247, 0), (234, 243, 1), (252, 241, 0)]
    sp.layer("spuren", footprints(prints), -15, normal=False)

    plants = blank()
    plants.alpha_composite(load(os.path.join(GROTTO, "props/plant-big.png")), (318, 210))
    plants.alpha_composite(load(os.path.join(GROTTO, "props/plant.png")), (210, 226))
    plants.alpha_composite(load(os.path.join(ROCKY, "Props/plant-2.png")), (382, 222))
    plants = split_tone(plants, "#0c1814", "#8aa060", 0.3)
    sp.layer("plants", plants, -14)

    liz = draw_schnappechse()
    ex, ey = 196, 200
    sp.layer("echse", place(liz, ex, ey), -12, toggle=("urwald.echse", True), crop=True)

    fern = load(os.path.join(GROTTO, "props/palm.png"))
    fgp = blank()
    fgp.alpha_composite(flip(fern), (424, 222))
    fgp.alpha_composite(fern, (-14, 226))
    fgp = mul(split_tone(fgp, "#0a120e", "#5a7a4a", 0.5), "#3a3a5a", 0.5)
    sp.layer("fg_plants", fgp, 8)

    sp.light("abendsonne", 30, 24, "#ffb070", energy=1.0, scale=3.8, height=70)
    sp.light("hoehlenglimmen", 274, 212, "#ffa030", energy=0.55, scale=0.8, height=20, flicker="pulse")
    sp.light("abendlicht", 170, 220, "#ff9a60", energy=0.8, scale=2.6, height=40)
    sp.effect("lichtstrahl", "light_shaft", (0, 0, 0, 0), params={"tint": "#ffc890", "strength": 0.1, "angle": -0.5},
              z=4, polygon=[(-6, -70), (78, -70), (240, 236), (164, 236)])
    sp.effect("bodennebel", "fog", (0, 214, 480, 40), params={"tint": "#8a8ab0", "strength": 0.08, "speed": 0.03}, z=0)
    sp.particles_("insekten", "dust", (0, 130, 230, 100), color="#d8ff70", amount=16, z=6)
    sp.particles_("staub", "dust", (120, 40, 140, 180), color="#ffe0b0", amount=12, z=5)

    sp.hotspot("hoehle", [(p[0], p[1]) for p in mouth])
    sp.hotspot("spuren", [(140, 250), (236, 236), (262, 236), (262, 248), (160, 270), (136, 268)])
    sp.hotspot("echse", [(ex, ey + 4), (ex + 30, ey + 2), (ex + 64, ey + 10), (ex + 64, ey + 38), (ex, ey + 38)])
    sp.hotspot("links", [(0, 120), (26, 120), (26, 270), (0, 270)])
    return sp


# ------------------------------------------------------------------------------------------------
# HOEHLE
# ------------------------------------------------------------------------------------------------
STONE = ["#120a0e", "#2a1818", "#4a2a24", "#74443a", "#a06a50"]
AMBER = ["#3a1206", "#7a2e0a", "#c45a12", "#f0961e", "#ffd060"]


STONE_DARK = ["#0a0608", "#1a1012", "#2e1c1a", "#4a2c24", "#6a4232"]


def stone_amber(img: Image.Image, crystal_lo=0.15, crystal_hi=0.8, stone=STONE) -> Image.Image:
    """Grotto art → amber cave: warm crystals to amber, everything else to warm brown stone."""
    a = arr(img)
    warm = is_warm(a[..., :3]) & (a[..., 3] > 127)
    img = remap_ramp(img, stone, mask=(~warm) & (a[..., 3] > 127), lo=0.02, hi=0.5)
    return remap_ramp(img, AMBER, mask=warm, lo=crystal_lo, hi=crystal_hi)


def build_hoehle() -> Spec:
    sp = Spec("urwald.hoehle", ambient="#5e4e5e")
    wall = tile_x(load(os.path.join(HOARD, "background.png")), W)
    wall = extend_top(wall, H, 2)
    wall = split_tone(wall, "#0c0608", "#7a3a30", 0.6)
    wall = mul(wall, "#3a2430", vgrad(0, 120, v0=0.7, v1=0.0))
    sp.layer("wall", wall, -30, dither=0.2)

    back = key_out(load(os.path.join(GROTTO, "back.png")), (21, 17, 35), tol=1).crop((18, 40, 168, 240))
    back = stone_amber(back, 0.1, 0.7)
    ba = arr(back)
    rockpx = (ba[..., 3] > 127) & ~((ba[..., 0] > 150) & (ba[..., 0] > ba[..., 2] * 2))
    ba[rockpx, :3] *= 0.75
    back = img_of(ba)
    sp.layer("back_crystals", place(back, 176, 34), -26)

    mid = load(os.path.join(GROTTO, "middle.png"))
    mid_dark = stone_amber(mid, 0.2, 0.85, STONE_DARK)
    mid = stone_amber(mid, 0.2, 0.85)
    sp.layer("stalactite", place(mid.crop((180, 0, 320, 110)), 160, -6), -22)
    sp.layer("mound", place(mid_dark.crop((60, 90, 200, 240)), 8, 96), -21)
    sp.layer("pillar", place(flip(mid_dark.crop((60, 90, 200, 240))), 340, 92), -21)

    st = load(os.path.join(PACKS, "warped-caves-pixel-art-pack/x/warped-files/PNG/environment/props/stalactite.png"))
    st = remap_ramp(st, STONE, lo=0.05, hi=0.6)
    tips = blank()
    for (x, y) in ((40, -14), (104, -22), (318, -18), (420, -10), (452, -26)):
        tips.alpha_composite(st, (x, y))
    sm = st.transpose(Image.FLIP_TOP_BOTTOM)
    for (x, y) in ((300, 196), (176, 206)):
        tips.alpha_composite(sm, (x, y))
    sp.layer("tropfsteine", tips, -20)

    rock_tile = load(os.path.join(ROCKY, "tileset.png")).crop((48, 28, 80, 76))
    floor_poly = [(0, 230), (40, 225), (92, 231), (142, 227), (200, 233), (262, 228), (332, 235), (402, 227),
                  (480, 231), (480, 270), (0, 270)]
    floor = texture_poly(rock_tile, floor_poly)
    floor = remap_ramp(floor, STONE_DARK, lo=0.1, hi=0.7)
    fa = arr(floor)
    top = poly_mask(floor_poly)
    rim = top & ~np.roll(top, 1, 0)
    fa[rim, :3] = hexc("#7a4a34")
    fa[np.roll(rim, 1, 0) & top, :3] = hexc("#4a2c24")
    sp.layer("floor", img_of(fa), -18)

    shards = blank()
    d = ImageDraw.Draw(shards)
    for (x, y, k) in ((30, 236, 3), (52, 240, 2), (150, 238, 2), (348, 238, 3), (372, 244, 2), (430, 236, 3),
                      (300, 246, 2), (210, 250, 2)):
        d.polygon([(x, y - k - 1), (x + k, y), (x, y + 1), (x - k, y)], fill=(232, 140, 30, 255), outline=(80, 30, 10, 255))
    sp.layer("bernstein_splitter", shards, -16, normal=False)
    sp.layer("knochen", place(draw_bones(), 92, 222), -14)

    # amber vein on the pillar: cracks + shards; the big nugget glows until it is taken
    vein = blank()
    d = ImageDraw.Draw(vein)
    for path in ([(380, 112), (388, 124), (386, 138), (394, 152), (392, 170)],
                 [(388, 124), (404, 128), (414, 120)], [(394, 152), (408, 160)]):
        d.line(path, fill=(18, 10, 12, 255), width=2)
    for (x, y, s_) in ((376, 116, 3), (410, 118, 2), (402, 158, 3), (390, 168, 2)):
        d.polygon([(x, y - s_), (x + s_, y), (x, y + s_), (x - s_, y)], fill=(240, 150, 30, 255), outline=(90, 34, 10, 255))
    sp.layer("ader_risse", vein, -13)
    ax, ay = 384, 128
    sp.layer("bernstein", place(draw_amber(), ax, ay), -12, toggle=("urwald.bernstein", True), crop=True)
    hole = Sprite(18, 16)
    hole.poly([(2, 10), (5, 3), (11, 1), (16, 6), (14, 13), (6, 14)], ["#06040a", "#140a10", "#2a1818"], shade=0.0)
    hole.poly([(3, 9), (6, 4), (11, 2), (14, 6), (12, 11)], ["#06040a", "#0a0608", "#140a10"], shade=-0.5, inner=False)
    sp.layer("bernstein_loch", place(hole.render(outline_color="#4a2a24"), ax, ay), -12,
             toggle=("urwald.bernstein", False), crop=True)
    sp.layer("bernstein_glow", glow(radial(ax + 9, ay + 8, 22, 20) ** 1.6, "#ffa030", strength=0.8), -11, kind="additive",
             toggle=("urwald.bernstein", True))
    # the amber crystals glow faintly by themselves
    shine = np.zeros((H, W, 4), np.float32)
    for l in sp.layers:
        if l["name"] in ("back_crystals", "stalactite", "mound", "pillar"):
            la = arr(l["img"])
            warm = (la[..., 3] > 127) & (la[..., 0] > 150) & (la[..., 0] > la[..., 2] * 2)
            shine[warm, :3] = la[warm, :3] * (0.22 if l["name"] == "back_crystals" else 0.35)
            shine[warm, 3] = 255
    sp.layer("crystal_glow", img_of(shine), -10, kind="additive")

    sp.layer("fackelschein", glow(radial(10, 280, 150, 110) ** 1.8, "#ff8a30", levels=6, strength=0.55), -9,
             kind="additive")
    sp.light("fackel", 40, 240, "#ff9a40", energy=1.9, scale=3.8, height=40, flicker="fire")
    sp.light("bernstein", ax + 9, ay + 8, "#ffa030", energy=0.9, scale=1.1, height=25, flicker="pulse",
             toggle=("urwald.bernstein", True))
    sp.light("kristalle", 90, 150, "#d86a20", energy=0.45, scale=1.4, height=40, flicker="pulse")
    sp.effect("bodennebel", "fog", (0, 210, 480, 60), params={"tint": "#6a4a3a", "strength": 0.12, "speed": 0.03}, z=0)
    sp.particles_("staub", "dust", (0, 40, 480, 200), color="#ffd8a0", amount=18, z=5)
    sp.particles_("tropfen_1", "rain", (226, 100, 2, 120), color="#c8a890", amount=2, z=5)
    sp.particles_("tropfen_2", "rain", (122, 30, 2, 190), color="#c8a890", amount=2, z=5)

    sp.hotspot("tropfsteine", [(160, 0), (300, 0), (262, 96), (204, 104), (170, 40)])
    sp.hotspot("knochen", [(90, 226), (140, 222), (142, 244), (90, 246)])
    sp.hotspot("ader", [(370, 108), (420, 112), (416, 176), (378, 176)])
    sp.hotspot("hinaus", [(150, 252), (340, 252), (340, 270), (150, 270)])
    return sp


ROOMS = {"lichtung": build_lichtung, "vulkan": build_vulkan, "felsen": build_felsen, "hoehle": build_hoehle}


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", default=None)
    ap.add_argument("--no-stages", action="store_true")
    ap.add_argument("rooms", nargs="*")
    args = ap.parse_args(argv)
    specs = {name: fn() for name, fn in ROOMS.items()}
    flats = [s.flat() for s in specs.values()]
    palette = area_palette(specs)
    os.makedirs(os.path.dirname(PALETTE_GPL), exist_ok=True)
    save_palette_gpl(palette, PALETTE_GPL, "CHRONOS-7 Urwald (assets)")
    print(f"  Palette: {len(palette)} Farben → {os.path.relpath(PALETTE_GPL, ROOT)}")
    for name, spec in specs.items():
        if args.rooms and name not in args.rooms:
            continue
        write(spec, palette)
        if args.preview:
            os.makedirs(args.preview, exist_ok=True)
            q = Spec(spec.scene_id, spec.ambient)
            q.layers = [dict(l, img=(l["img"] if l["kind"] == "additive" else quantize(l["img"], palette, l["dither"])))
                        for l in spec.layers]
            fl = q.flat()
            fl.save(os.path.join(args.preview, f"{name}.png"))
            ov = fl.copy()
            d = ImageDraw.Draw(ov)
            for hid, poly, _ in spec.hotspots:
                d.polygon([tuple(p) for p in poly], outline=(255, 255, 0, 255))
                d.text(tuple(poly[0]), hid, fill=(255, 255, 0, 255))
            ov.save(os.path.join(args.preview, f"{name}_hotspots.png"))
    if not args.no_stages:
        subprocess.run([sys.executable, os.path.join(ART, "stages", "normals.py"), "urwald"], check=True)
        subprocess.run([sys.executable, os.path.join(ART, "stages", "pxo.py"), "urwald"], check=True)


def area_palette(specs) -> np.ndarray:
    """One palette for all four rooms: k-means over every (non-additive) layer pixel, stratified so that small
    but important hue groups keep their own colours: darks, greens/teals (jungle, water), bright accents
    (lava, amber, highlights) and the rest."""
    imgs = [l["img"] for s in specs.values() for l in s.layers if l["kind"] != "additive"]
    px = np.concatenate([np.array(i).reshape(-1, 4) for i in imgs])
    px = px[px[:, 3] > 0][:, :3].astype(np.float32)
    lu = (px[:, 0] * 0.299 + px[:, 1] * 0.587 + px[:, 2] * 0.114) / 255
    sat = px.max(1) - px.min(1)
    dark = lu < 0.13
    bright = ~dark & ((px.max(1) > 205) | (sat > 120))
    green = ~dark & ~bright & (px[:, 1] > px[:, 0] * 1.08)
    rest = ~dark & ~bright & ~green
    out = []
    for sel, n, seed in ((rest, PALETTE_STRATA["rest"], 2), (dark, PALETTE_STRATA["dark"], 3),
                         (green, PALETTE_STRATA["green"], 4), (bright, PALETTE_STRATA["bright"], 5)):
        group = px[sel]
        if len(group) < n * 4:
            continue
        im = Image.fromarray(np.concatenate([group, np.full((len(group), 1), 255)], 1).astype(np.uint8).reshape(1, -1, 4), "RGBA")
        out.append(kmeans_palette([im], n, seed=seed))
    return np.unique(np.concatenate(out), axis=0)


if __name__ == "__main__":
    main(sys.argv[1:])
