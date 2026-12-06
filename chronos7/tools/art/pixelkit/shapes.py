"""Shaded primitives. Each takes a Layer, geometry and a Ramp, paints colour + height and returns its mask.

Light convention: key light from upper left. Values 0..1 index into the ramp (0 = deepest shadow).
`tex` (optional HxW field centred ~0.5) adds material texture; `tex_amount` scales it.
"""
import numpy as np

from . import masks as M
from . import fx
from .canvas import W, H


def _val(base, tex, amount):
    if tex is None:
        return base
    return base + (tex - 0.5) * amount


def flat(layer, mask, ramp, value, tex=None, tex_amount=0.3, height=0.3):
    v = _val(np.full((H, W), value, np.float32), tex, tex_amount)
    layer.paint(mask, ramp.sample(v), height=height)
    return mask


def gradient_v(layer, mask, ramp, top, bottom, y0, y1, tex=None, tex_amount=0.25, height=0.2):
    ys, _ = M.grid()
    t = np.clip((ys - y0) / max(y1 - y0, 1), 0, 1)
    v = _val(top + (bottom - top) * t, tex, tex_amount)
    layer.paint(mask, ramp.sample(v), height=height)
    return mask


def box(layer, x, y, w, h, depth, ramp, *, skew=0.0, top_value=0.85, front_value=0.55, side_value=0.28,
        tex=None, tex_amount=0.25, outline=None, rim_color=None, height=0.5, side="right"):
    """Box seen slightly from above: front face, top face (depth px, skewed), side face.
    skew tilts verticals (crooked cartoon perspective): x offset per pixel of height."""
    sx = skew * h
    front = M.poly([(x + sx, y), (x + w + sx, y), (x + w, y + h), (x, y + h)])
    d = depth
    dx = d * 0.6 if side == "right" else -d * 0.6
    top = M.poly([(x + sx, y), (x + w + sx, y), (x + w + sx + dx, y - d), (x + sx + dx, y - d)])
    if side == "right":
        side_m = M.poly([(x + w + sx, y), (x + w + sx + dx, y - d), (x + w + dx, y + h - d), (x + w, y + h)])
    else:
        side_m = M.poly([(x + sx, y), (x + sx + dx, y - d), (x + dx, y + h - d), (x, y + h)])
    ys, _ = M.grid()
    vgrad = np.clip((ys - y) / max(h, 1), 0, 1)
    layer.paint(side_m, ramp.sample(_val(side_value - 0.08 * vgrad, tex, tex_amount)), height=height * 0.8)
    layer.paint(top, ramp.sample(_val(np.full((H, W), top_value), tex, tex_amount * 0.6)), height=height)
    layer.paint(front, ramp.sample(_val(front_value - 0.12 * vgrad, tex, tex_amount)), height=height * 0.9)
    whole = M.union(front, top, side_m)
    if rim_color:
        fx.rim(layer, top, rim_color, "top")
    if outline:
        fx.outline(layer, whole, outline)
    return whole


def cylinder_v(layer, x, y, w, h, ramp, *, cap=0, light=0.3, tex=None, tex_amount=0.2, outline=None, height=0.6):
    """Vertical cylinder; `light` 0..1 = horizontal position of the highlight."""
    ys, xs = M.grid()
    u = np.clip((xs + 0.5 - x) / max(w, 1), 0, 1)
    shade = np.cos((u - light) * np.pi * 0.9)
    v = _val(0.12 + 0.8 * np.clip(shade, 0, 1), tex, tex_amount)
    body = M.rect(x, y + cap / 2, w, h - cap / 2)
    hmap = height * (0.4 + 0.6 * np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1)))
    layer.paint(body, ramp.sample(v), height=hmap)
    whole = body
    if cap:
        top = M.ellipse(x + w / 2, y + cap / 2, w / 2, cap / 2).astype(np.float32)
        layer.paint(top, ramp.sample(np.full((H, W), 0.9)), height=height)
        bottom = M.ellipse(x + w / 2, y + h, w / 2, cap / 2).astype(np.float32)
        layer.paint(M.subtract(bottom, M.rect(0, 0, W, y + h)), ramp.sample(v), height=hmap)
        whole = M.union(body, top, bottom)
    if outline:
        fx.outline(layer, whole, outline)
    return whole


def sphere(layer, cx, cy, r, ramp, *, light=(-0.45, -0.55), tex=None, tex_amount=0.15, outline=None,
           height=0.9, spec=True, ry=None):
    """Shaded sphere/ellipsoid with a crisp specular highlight."""
    ry = ry or r
    ys, xs = M.grid()
    nx, ny = (xs + 0.5 - cx) / r, (ys + 0.5 - cy) / ry
    d2 = nx * nx + ny * ny
    mask = (d2 <= 1).astype(np.float32)
    nz = np.sqrt(np.clip(1 - d2, 0, 1))
    lx, ly = light
    lz = np.sqrt(max(0.0, 1 - lx * lx - ly * ly))
    lam = np.clip(nx * lx + ny * ly + nz * lz, 0, 1)
    bounce = np.clip(ny, 0, 1) * 0.18 * (d2 > 0.55)  # reflected light at the lower rim
    v = _val(0.08 + 0.82 * lam ** 1.2 + bounce, tex, tex_amount)
    layer.paint(mask, ramp.sample(v), height=height * nz)
    if spec:
        hx, hy = cx + lx * r * 0.45, cy + ly * ry * 0.45
        layer.paint(M.ellipse(hx, hy, max(1.5, r * 0.14), max(1, ry * 0.08)), ramp[-1], keep_height=True)
    if outline:
        fx.outline(layer, mask, outline)
    return mask


def disc(layer, cx, cy, rx, ry, ramp, value=0.5, rim_value=0.85, height=0.2, outline=None):
    """Flat ellipse (platform, plate) with a lit front rim."""
    m = M.ellipse(cx, cy, rx, ry).astype(np.float32)
    ys, _ = M.grid()
    v = value + 0.15 * np.clip((cy - ys) / max(ry, 1), -1, 1)
    layer.paint(m, ramp.sample(v), height=height)
    lower = M.subtract(m, M.ellipse(cx, cy - 1.5, rx, ry))
    layer.paint(lower, ramp.sample(np.full((H, W), rim_value)), keep_height=True)
    if outline:
        fx.outline(layer, m, outline)
    return m


def crooked(points, amount=1.5, seed=0):
    """Jitters polygon points for a hand-drawn, slightly wonky cartoon silhouette."""
    rng = np.random.default_rng(seed)
    return [(x + rng.uniform(-amount, amount), y + rng.uniform(-amount, amount)) for x, y in points]


def panel(layer, x, y, w, h, ramp, *, value=0.5, bevel=1, height=0.4, tex=None, tex_amount=0.2, inset=False):
    """Bevelled rectangle (metal panel, frame). inset=True lights the bottom-right instead."""
    m = M.rect(x, y, w, h)
    flat(layer, m, ramp, value, tex, tex_amount, height)
    hi, lo = (min(1, value + 0.3), max(0, value - 0.3))
    if inset:
        hi, lo = lo, hi
    for i in range(bevel):
        layer.paint(M.rect(x + i, y + i, w - 2 * i, 1), ramp.sample(np.full((H, W), hi)), keep_height=True)
        layer.paint(M.rect(x + i, y + i, 1, h - 2 * i), ramp.sample(np.full((H, W), hi)), keep_height=True)
        layer.paint(M.rect(x + i, y + h - 1 - i, w - 2 * i, 1), ramp.sample(np.full((H, W), lo)), keep_height=True)
        layer.paint(M.rect(x + w - 1 - i, y + i, 1, h - 2 * i), ramp.sample(np.full((H, W), lo)), keep_height=True)
    return m


def rivets(layer, points, ramp, size=1):
    for px, py in points:
        layer.paint(M.rect(px, py, size, size), ramp[-1], height=0.9)
        layer.paint(M.rect(px + size, py + size, size, size), ramp[1], keep_height=True)


def cable(layer, points, ramp, width=2, sag=0.0, value=0.4, height=0.5):
    """Cable/pipe along a polyline with a highlight line on top."""
    pts = points
    if sag and len(points) == 2:
        (x0, y0), (x1, y1) = points
        pts = [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)) for t in np.linspace(0, 1, 24)]
    body = M.line(pts, width)
    layer.paint(body, ramp.sample(np.full((H, W), value)), height=height)
    if width >= 2:
        hl = M.line([(x, y - width / 2 + 0.5) for x, y in pts], 1)
        layer.paint(M.intersect(hl, body), ramp.sample(np.full((H, W), min(1, value + 0.35))), keep_height=True)
    return body
