"""UI art: corner icons, cursors, the title logo, the app icon and the inventory slot frame.

Painted with the same primitives as the rooms and quantized onto the cockpit palette (white/grey composite, dark glass, cyan + amber holo),
so the interface reads as part of CHRONOS-7.
"""
import os

import numpy as np
from PIL import Image

from pixelkit import masks as M, shapes as S, fx
from pixelkit.canvas import Layer
from pixelkit.font import text, text_width
from pixelkit.pxo import write_pxo
from palettes import COCKPIT as P, INK

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "ui")


def _save(L, x, y, w, h, name, outline=True, quantize=True):
    if outline:
        fx.outer_outline(L, M.intersect(L.coverage(), M.rect(x, y, w, h)), INK)
    q = P.quantize(L.rgb, strength=0.03, mask=L.alpha) if quantize else L.rgb
    rgba = np.zeros((270, 480, 4), np.uint8)
    rgba[..., :3] = np.clip(q * 255 + 0.5, 0, 255).astype(np.uint8)
    rgba[..., 3] = np.where(L.alpha > 0.5, 255, 0)
    img = rgba[y:y + h, x:x + w]
    Image.fromarray(img, "RGBA").save(os.path.join(OUT, f"{name}.png"))
    return img


def icon_bag(L, x, y):
    body = M.poly([(x + 3, y + 6), (x + 13, y + 6), (x + 14, y + 14), (x + 2, y + 14)])
    S.flat(L, body, P.panel, 0.6)
    L.paint(M.rect(x + 3, y + 6, 10, 2), P.panel[4])
    L.paint(M.subtract(M.circle(x + 8, y + 6, 3.5), M.circle(x + 8, y + 6, 2)), P.hull[4])
    L.paint(M.rect(x + 7, y + 9, 2, 2), P.hull[5])


def icon_hotspots(L, x, y):
    L.paint(M.subtract(M.circle(x + 8, y + 8, 6.5), M.circle(x + 8, y + 8, 5)), P.cyan[3])
    L.paint(M.circle(x + 8, y + 8, 2), P.cyan[4])
    for dx, dy in ((0, -7), (0, 7), (-7, 0), (7, 0)):
        L.paint(M.rect(x + 8 + dx - (dx != 0) * 0, y + 8 + dy, 1, 1), P.cyan[5])


def icon_sound(L, x, y, on=True):
    L.paint(M.poly([(x + 2, y + 6), (x + 5, y + 6), (x + 9, y + 2), (x + 9, y + 14), (x + 5, y + 10), (x + 2, y + 10)]), P.hull[4])
    if on:
        L.paint(M.subtract(M.circle(x + 9, y + 8, 4.5), M.circle(x + 9, y + 8, 3.5)) * (M.grid()[1] > x + 10), P.cyan[4])
        L.paint(M.subtract(M.circle(x + 9, y + 8, 7), M.circle(x + 9, y + 8, 6)) * (M.grid()[1] > x + 11), P.cyan[3])
    else:
        L.paint(M.line([(x + 11, y + 5), (x + 15, y + 11)], 1), P.red[2])
        L.paint(M.line([(x + 15, y + 5), (x + 11, y + 11)], 1), P.red[2])


def icon_menu(L, x, y):
    S.sphere(L, x + 8, y + 8, 6, P.hull, spec=False)
    L.paint(M.circle(x + 8, y + 8, 2.5), P.dark[1])
    for a in np.linspace(0, 2 * np.pi, 8, endpoint=False):
        L.paint(M.rect(x + 8 + np.cos(a) * 6.5 - 0.5, y + 8 + np.sin(a) * 6.5 - 0.5, 2, 2), P.hull[3])


def cursor_cross(L, x, y, hot=False):
    c = P.cyan[4] if hot else "#efe6cc"
    for dx, dy, w, h in ((-5, 0, 4, 1), (2, 0, 4, 1), (0, -5, 1, 4), (0, 2, 1, 4)):
        L.paint(M.rect(x + 6 + dx, y + 6 + dy, w, h), c)
    if hot:
        L.paint(M.subtract(M.circle(x + 6.5, y + 6.5, 6), M.circle(x + 6.5, y + 6.5, 5)), P.cyan[3])
        L.paint(M.rect(x + 6, y + 6, 1, 1), P.cyan[5])


def cursor_arrow(L, x, y, direction):
    pts = {"right": [(x + 3, y + 2), (x + 11, y + 6.5), (x + 3, y + 11)],
           "left": [(x + 10, y + 2), (x + 2, y + 6.5), (x + 10, y + 11)],
           "up": [(x + 2, y + 10), (x + 6.5, y + 2), (x + 11, y + 10)],
           "down": [(x + 2, y + 3), (x + 6.5, y + 11), (x + 11, y + 3)]}[direction]
    L.paint(M.poly(pts), P.hull[5])
    L.paint(M.edge(M.poly(pts), "bottom"), P.hull[3])


def logo(L, x, y):
    s = 5
    w = text_width("CHRONOS-7") * s
    m = Layer("tmp")
    text(m, "CHRONOS-7", x, y, "#ffffff", scale=s)
    mask = m.coverage()
    ys, _ = M.grid()
    L.paint(mask, P.hull.sample(np.clip(0.95 - (ys - y) / (5 * s) * 0.75, 0, 1)), height=1)
    L.paint(M.intersect(mask, (((ys - y) % s) == 0).astype(np.float32)), P.hull[6])   # top bevel of each pixel row
    L.paint(M.intersect(mask, (((ys - y) % s) == s - 1).astype(np.float32)), P.hull[2])
    fx.outer_outline(L, mask, P.dark[0])
    fx.outer_outline(L, M.dilate(mask), P.cyan[2])
    return w


def app_icon(L, x, y):
    S.sphere(L, x + 32, y + 34, 26, P.hull, height=1)
    L.paint(M.circle(x + 30, y + 32, 12), P.hull[2])
    L.paint(M.circle(x + 30, y + 32, 9), P.cyan[3])
    L.paint(M.circle(x + 31, y + 33, 4), P.cyan[5])
    L.paint(M.rect(x + 31, y + 2, 2, 8), P.steel[4])
    S.sphere(L, x + 32, y + 3, 3, P.steel)
    L.paint(M.ellipse(x + 32, y + 46, 24, 3).astype(np.float32) * (M.grid()[0] > y + 44), P.trim[3])


def slot(L, x, y):
    S.panel(L, x, y, 26, 26, P.dark, value=0.25, bevel=1, inset=True)
    for px, py in ((x + 1, y + 1), (x + 24, y + 1), (x + 1, y + 24), (x + 24, y + 24)):
        L.paint(M.rect(px, py, 1, 1), P.hull[4])


def build_ui():
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(ROOT, "art_src", "ui")
    os.makedirs(src, exist_ok=True)
    jobs = [
        ("icon_bag", icon_bag, 16, 16), ("icon_hotspots", icon_hotspots, 16, 16),
        ("icon_sound_on", lambda L, x, y: icon_sound(L, x, y, True), 16, 16),
        ("icon_sound_off", lambda L, x, y: icon_sound(L, x, y, False), 16, 16),
        ("icon_menu", icon_menu, 16, 16),
        ("cursor", cursor_cross, 13, 13), ("cursor_hot", lambda L, x, y: cursor_cross(L, x, y, True), 13, 13),
        ("cursor_left", lambda L, x, y: cursor_arrow(L, x, y, "left"), 13, 13),
        ("cursor_right", lambda L, x, y: cursor_arrow(L, x, y, "right"), 13, 13),
        ("cursor_up", lambda L, x, y: cursor_arrow(L, x, y, "up"), 13, 13),
        ("cursor_down", lambda L, x, y: cursor_arrow(L, x, y, "down"), 13, 13),
        ("slot", slot, 26, 26),
    ]
    for name, fn, w, h in jobs:
        L = Layer(name)
        fn(L, 4, 4)
        img = _save(L, 3, 3, w + 2, h + 2, name, outline=name != "slot")
        write_pxo(os.path.join(src, f"{name}.pxo"), [(name, img.copy(), True)], P)
    L = Layer("logo")
    w = logo(L, 6, 6)
    img = _save(L, 3, 3, w + 8, 5 * 5 + 8, "logo", outline=False)
    write_pxo(os.path.join(src, "logo.pxo"), [("logo", img.copy(), True)], P)
    L = Layer("icon")
    app_icon(L, 2, 2)
    img = _save(L, 2, 2, 64, 64, "icon")
    Image.fromarray(img, "RGBA").resize((256, 256), Image.NEAREST).save(os.path.join(OUT, "icon_256.png"))
    print(f"  UI: {len(jobs) + 2} Grafiken → assets/ui/")
