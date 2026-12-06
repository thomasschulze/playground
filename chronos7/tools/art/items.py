"""Item icons (24×24) for the inventory bar and the carried-item cursor.

Each icon is painted in its own cell of a scratch layer with the shared shaded primitives, gets a dark
outer outline for readability, is quantized onto the ITEMS palette and written to
assets/items/<id>.png plus art_src/items/<id>.pxo.
"""
import os

import numpy as np
from PIL import Image

from pixelkit import masks as M, shapes as S, textures as T, fx
from pixelkit.canvas import Layer
from pixelkit.pxo import write_pxo
from palettes import ITEMS as P, INK

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SIZE = 24
ys, xs = M.grid()


def _fuse(L, x, y):
    S.cylinder_v(L, x + 7, y + 6, 10, 13, P.paper, light=0.3)
    for yy in (y + 4, y + 17):
        S.cylinder_v(L, x + 6, yy, 12, 4, P.amber, light=0.3)
    L.paint(M.rect(x + 9, y + 10, 6, 4), P.red[1])
    L.paint(M.rect(x + 10, y + 11, 4, 1), P.paper[2])


def _flint(L, x, y):
    m = M.poly([(x + 4, y + 16), (x + 9, y + 5), (x + 17, y + 3), (x + 21, y + 11), (x + 14, y + 20), (x + 6, y + 21)])
    S.flat(L, m, P.steel, 0.12)
    L.paint(M.intersect(m, M.poly([(x + 9, y + 5), (x + 17, y + 3), (x + 13, y + 11)])), P.steel[2])
    L.paint(M.intersect(m, M.poly([(x + 13, y + 11), (x + 21, y + 11), (x + 14, y + 20)])), P.steel[0])
    L.paint(M.line([(x + 10, y + 7), (x + 15, y + 5)], 1), P.steel[4])
    L.paint(M.rect(x + 11, y + 6, 1, 1), P.steel[5])


def _fern(L, x, y, net=False):
    stem = M.line([(x + 4, y + 21), (x + 12, y + 12), (x + 20, y + 3)], 1)
    L.paint(stem, P.leaf[1])
    for t in np.linspace(0.1, 0.9, 7):
        px, py = x + 4 + 16 * t, y + 21 - 18 * t
        ln = 6 * (1 - abs(t - 0.45))
        L.paint(M.line([(px, py), (px - ln * 0.4, py - ln)], 2), P.leaf[3 if t < 0.5 else 2])
        L.paint(M.line([(px, py), (px + ln, py + ln * 0.3)], 2), P.leaf[2 if t < 0.5 else 3])
        L.paint(M.rect(px - ln * 0.4, py - ln, 1, 1), P.leaf[4])
    if net:
        loop = M.subtract(M.ellipse(x + 15, y + 8, 7, 6), M.ellipse(x + 15, y + 8, 5.5, 4.5)).astype(np.float32)
        L.paint(loop, P.wood[3])
        L.paint(M.line([(x + 4, y + 21), (x + 10, y + 13)], 2), P.wood[2])
        L.paint(M.intersect(M.ellipse(x + 15, y + 8, 6, 5).astype(np.float32), ((xs + ys) % 3 == 0).astype(np.float32)), P.leaf[1])


def _branch(L, x, y, burning=False):
    m = M.line([(x + 3, y + 21), (x + 11, y + 12), (x + 19, y + 6)], 3)
    S.flat(L, m, P.wood, 0.45)
    L.paint(M.line([(x + 11, y + 12), (x + 9, y + 6)], 2), P.wood[3])
    L.paint(M.line([(x + 4, y + 19), (x + 18, y + 6)], 1), P.wood[4])
    L.paint(M.line([(x + 4, y + 22), (x + 19, y + 8)], 1), P.wood[1])
    if burning:
        flame = M.poly([(x + 15, y + 9), (x + 17, y + 1), (x + 19, y + 4), (x + 21, y + 0), (x + 23, y + 7), (x + 20, y + 11)])
        L.paint(flame, P.amber[1])
        L.paint(M.poly([(x + 17, y + 8), (x + 19, y + 4), (x + 21, y + 8), (x + 19, y + 10)]), P.amber[3])
        L.paint(M.rect(x + 19, y + 7, 1, 2), P.amber[4])


def _vine(L, x, y):
    for r, c in ((8, 2), (5.5, 3), (3, 2)):
        L.paint(M.subtract(M.circle(x + 12, y + 12, r), M.circle(x + 12, y + 12, r - 1.6)), P.leaf[c])
    L.paint(M.line([(x + 18, y + 8), (x + 22, y + 3)], 2), P.leaf[2])
    for px, py in ((x + 5, y + 7), (x + 18, y + 17), (x + 9, y + 19)):
        L.paint(M.ellipse(px, py, 2, 1.2).astype(np.float32), P.leaf[4])


def _fish(L, x, y):
    body = M.ellipse(x + 11, y + 12, 8, 5).astype(np.float32)
    S.flat(L, body, P.glass, 0.45)
    L.paint(M.intersect(body, M.rect(0, 0, 480, y + 10)), P.glass[2])
    L.paint(M.intersect(body, ((xs % 3 == 0) & (ys > y + 9)).astype(np.float32)), P.glass[1])
    L.paint(M.poly([(x + 18, y + 12), (x + 23, y + 7), (x + 22, y + 17)]), P.glass[1])
    L.paint(M.poly([(x + 9, y + 7), (x + 14, y + 4), (x + 15, y + 8)]), P.glass[1])
    L.paint(M.rect(x + 6, y + 10, 2, 2), P.paper[2])
    L.paint(M.rect(x + 6, y + 11, 1, 1), INK)
    L.paint(M.line([(x + 3, y + 14), (x + 6, y + 14)], 1), P.glass[0])


def _amber(L, x, y):
    m = M.poly([(x + 6, y + 9), (x + 11, y + 3), (x + 18, y + 6), (x + 20, y + 14), (x + 14, y + 21), (x + 6, y + 17)])
    L.paint(m, P.amber.sample(np.clip(0.3 + 0.7 * fx.radial(x + 11, y + 9, 12, 0.9), 0, 1)))
    L.paint(M.line([(x + 11, y + 11), (x + 15, y + 15)], 1), P.wood[1])   # the insect
    L.paint(M.rect(x + 12, y + 12, 2, 2), P.wood[0])
    L.paint(M.line([(x + 10, y + 13), (x + 13, y + 11)], 1), P.wood[2])
    L.paint(M.line([(x + 9, y + 7), (x + 11, y + 5)], 1), P.amber[4])


def _tongs(L, x, y):
    L.paint(M.line([(x + 3, y + 21), (x + 13, y + 9), (x + 15, y + 3)], 2), P.steel[3])
    L.paint(M.line([(x + 7, y + 22), (x + 14, y + 10), (x + 20, y + 5)], 2), P.steel[2])
    L.paint(M.line([(x + 3, y + 20), (x + 12, y + 9)], 1), P.steel[4])
    L.paint(M.circle(x + 13.5, y + 9.5, 1.8), P.steel[5])
    L.paint(M.line([(x + 15, y + 3), (x + 17, y + 2)], 2), P.steel[1])


def _wire(L, x, y):
    S.cylinder_v(L, x + 5, y + 6, 14, 13, P.copper, light=0.3)
    for yy in range(y + 7, y + 19, 2):
        L.paint(M.rect(x + 5, yy, 14, 1), P.copper[1])
    S.cylinder_v(L, x + 4, y + 4, 16, 3, P.wood, light=0.3)
    S.cylinder_v(L, x + 4, y + 18, 16, 3, P.wood, light=0.3)
    L.paint(M.line([(x + 19, y + 10), (x + 22, y + 6), (x + 21, y + 3)], 1), P.copper[3])


def _scroll(L, x, y):
    m = M.rect(x + 5, y + 4, 14, 16)
    S.flat(L, m, P.paper, 0.7)
    for yy in range(y + 7, y + 16, 2):
        L.paint(M.rect(x + 7, yy, 9 - (yy % 3), 1), P.paper[0])
    L.paint(M.rect(x + 7, y + 17, 10, 1), P.red[1])
    S.cylinder_v(L, x + 3, y + 2, 18, 3, P.paper, light=0.3)
    S.cylinder_v(L, x + 3, y + 19, 18, 3, P.paper, light=0.3)
    L.paint(M.circle(x + 16, y + 14, 2), P.red[2])


def _flask(L, x, y, fill=None, wire=False, bolt=False):
    body = M.circle(x + 12, y + 15, 7)
    neck = M.rect(x + 10, y + 4, 4, 6)
    L.paint(M.union(body, neck), P.glass[3] if fill is None and not bolt else P.glass[2])
    if fill is not None:
        liquid = M.intersect(body, M.rect(0, y + 13, 480, 20))
        L.paint(liquid, fill[1])
        L.paint(M.intersect(liquid, M.rect(0, y + 13, 480, 1)), fill[2])
    if bolt:
        L.paint(M.intersect(body, M.circle(x + 12, y + 15, 5)), P.cyan[2])
        L.paint(M.line([(x + 10, y + 10), (x + 13, y + 14), (x + 11, y + 15), (x + 14, y + 20)], 1), P.cyan[4])
    L.paint(M.subtract(M.union(body, neck), M.erode(M.union(body, neck))), P.glass[1])
    L.paint(M.rect(x + 9, y + 11, 1, 3), P.glass[3])
    L.paint(M.rect(x + 8, y + 14, 1, 2), P.glass[3])
    L.paint(M.rect(x + 9, y + 2, 6, 3), P.wood[3])
    L.paint(M.rect(x + 9, y + 2, 6, 1), P.wood[4])
    if wire:
        L.paint(M.line([(x + 12, y + 0), (x + 12, y + 16)], 1), P.copper[2])
        L.paint(M.circle(x + 12, y + 1, 1.5), P.copper[3])


def _multitool(L, x, y):
    body = M.poly([(x + 4, y + 16), (x + 16, y + 6), (x + 20, y + 10), (x + 8, y + 20)])
    S.flat(L, body, P.red, 0.5)
    L.paint(M.edge(body, "top"), P.red[2])
    L.paint(M.line([(x + 15, y + 7), (x + 20, y + 2)], 2), P.steel[4])
    L.paint(M.line([(x + 6, y + 15), (x + 2, y + 10)], 1), P.steel[3])
    L.paint(M.rect(x + 11, y + 12, 2, 2), P.paper[2])


def _drone(L, x, y, active=False):
    S.sphere(L, x + 12, y + 13, 7, P.steel, spec=True)
    L.paint(M.rect(x + 2, y + 7, 20, 2), P.steel[2])
    for px in (x + 3, x + 21):
        L.paint(M.ellipse(px, y + 6, 3, 1).astype(np.float32), P.steel[4])
    L.paint(M.circle(x + 12, y + 14, 3), INK)
    if active:
        L.paint(M.circle(x + 12, y + 14, 2.4), P.cyan[3])
        L.paint(M.rect(x + 11, y + 13, 1, 1), P.cyan[4])
    else:
        L.paint(M.rect(x + 11, y + 13, 1, 1), P.steel[2])


def _cell(L, x, y, ramp, big=False):
    w = 10 if big else 8
    h = 16 if big else 12
    x0, y0 = x + 12 - w // 2, y + 12 - h // 2 + 1
    S.cylinder_v(L, x0, y0, w, h, P.steel, light=0.3)
    L.paint(M.rect(x0 + 2, y0 + 3, w - 4, h - 6), ramp[2])
    L.paint(M.rect(x0 + 3, y0 + 4, 1, h - 8), ramp[3])
    L.paint(M.rect(x0 + w // 2 - 1, y0 - 2, 3, 2), P.steel[4])
    if big:
        L.paint(M.line([(x0 + 3, y0 + 6), (x0 + 6, y0 + 9), (x0 + 4, y0 + 11)], 1), ramp[3])


ICONS = {
    "sicherung": _fuse, "feuerstein": _flint, "farnwedel": _fern,
    "ast": _branch, "fackel": lambda L, x, y: _branch(L, x, y, burning=True),
    "liane": _vine, "farnkescher": lambda L, x, y: _fern(L, x, y, net=True),
    "urfisch": _fish, "bernstein": _amber, "zange": _tongs, "kupferdraht": _wire,
    "wachplan": _scroll, "glaskolben": _flask,
    "wasserkolben": lambda L, x, y: _flask(L, x, y, fill=P.glass),
    "leidener": lambda L, x, y: _flask(L, x, y, fill=P.glass, wire=True),
    "blitzflasche": lambda L, x, y: _flask(L, x, y, wire=True, bolt=True),
    "multitool": _multitool, "drohne": _drone, "drohne_aktiv": lambda L, x, y: _drone(L, x, y, active=True),
    "mikrozelle": lambda L, x, y: _cell(L, x, y, P.cyan),
    "plasmazelle": lambda L, x, y: _cell(L, x, y, P.magenta, big=True),
}


def build_items(sheet_path=None):
    out_dir = os.path.join(ROOT, "assets", "items")
    src_dir = os.path.join(ROOT, "art_src", "items")
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(src_dir, exist_ok=True)
    L = Layer("items")
    cells = {}
    for i, (item_id, fn) in enumerate(ICONS.items()):
        x, y = 2 + (i % 16) * 28, 2 + (i // 16) * 28
        fn(L, x, y)
        cells[item_id] = (x, y)
    fx.outer_outline(L, L.coverage(), INK)
    q = P.quantize(L.rgb, strength=0.04, mask=L.alpha)
    rgba = np.zeros((270, 480, 4), np.uint8)
    rgba[..., :3] = np.clip(q * 255 + 0.5, 0, 255).astype(np.uint8)
    rgba[..., 3] = np.where(L.alpha > 0.5, 255, 0)
    for item_id, (x, y) in cells.items():
        icon = rgba[y:y + SIZE, x:x + SIZE]
        Image.fromarray(icon, "RGBA").save(os.path.join(out_dir, f"{item_id}.png"))
        write_pxo(os.path.join(src_dir, f"{item_id}.pxo"), [(item_id, icon.copy(), True)], P)
    if sheet_path:
        Image.fromarray(rgba[:60, :460], "RGBA").resize((460 * 4, 60 * 4), Image.NEAREST).save(sheet_path)
    print(f"  Items: {len(cells)} Icons → assets/items/")
