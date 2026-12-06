"""Coverage masks (float32 0..1, shape HxW) for painting. All coordinates are pixels in the 480x270 frame."""
import numpy as np
from PIL import Image, ImageDraw

from .canvas import W, H

_YY, _XX = np.mgrid[0:H, 0:W].astype(np.float32)


def grid():
    """Pixel-centre coordinate arrays (ys, xs)."""
    return _YY, _XX


def _draw(fn):
    img = Image.new("L", (W, H), 0)
    fn(ImageDraw.Draw(img))
    return np.asarray(img, dtype=np.float32) / 255.0


def rect(x, y, w, h):
    m = np.zeros((H, W), np.float32)
    x0, y0, x1, y1 = max(0, int(x)), max(0, int(y)), min(W, int(x + w)), min(H, int(y + h))
    if x1 > x0 and y1 > y0:
        m[y0:y1, x0:x1] = 1.0
    return m


def poly(points):
    """Filled polygon; points as [(x, y), ...]."""
    return _draw(lambda d: d.polygon([tuple(map(float, p)) for p in points], fill=255))


def ellipse(cx, cy, rx, ry):
    return ((_XX + 0.5 - cx) / max(rx, 0.01)) ** 2 + ((_YY + 0.5 - cy) / max(ry, 0.01)) ** 2 <= 1.0


def circle(cx, cy, r):
    return ellipse(cx, cy, r, r).astype(np.float32)


def line(points, width=1):
    return _draw(lambda d: d.line([tuple(map(float, p)) for p in points], fill=255, width=int(width)))


def union(*ms):
    out = np.zeros((H, W), np.float32)
    for m in ms:
        out = np.maximum(out, m.astype(np.float32))
    return out


def subtract(a, b):
    return np.clip(a.astype(np.float32) - b.astype(np.float32), 0, 1)


def intersect(a, b):
    return np.minimum(a.astype(np.float32), b.astype(np.float32))


def erode(m, n=1):
    b = m > 0.5
    for _ in range(n):
        s = b.copy()
        s[1:, :] &= b[:-1, :]
        s[:-1, :] &= b[1:, :]
        s[:, 1:] &= b[:, :-1]
        s[:, :-1] &= b[:, 1:]
        b = s
    return b.astype(np.float32)


def dilate(m, n=1):
    b = m > 0.5
    for _ in range(n):
        s = b.copy()
        s[1:, :] |= b[:-1, :]
        s[:-1, :] |= b[1:, :]
        s[:, 1:] |= b[:, :-1]
        s[:, :-1] |= b[:, 1:]
        b = s
    return b.astype(np.float32)


def edge(m, side=None):
    """Boundary pixels of a mask. side: None (all), 'top', 'bottom', 'left', 'right'."""
    b = m > 0.5
    if side is None:
        return (b & (erode(m) < 0.5)).astype(np.float32)
    shifted = np.zeros_like(b)
    if side == "top":
        shifted[1:, :] = b[:-1, :]
    elif side == "bottom":
        shifted[:-1, :] = b[1:, :]
    elif side == "left":
        shifted[:, 1:] = b[:, :-1]
    elif side == "right":
        shifted[:, :-1] = b[:, 1:]
    return (b & ~shifted).astype(np.float32)


def blur(m, radius=2):
    """Cheap box blur (separable, repeated) for soft AO and glows."""
    out = m.astype(np.float32)
    k = 2 * radius + 1
    for _ in range(2):
        pad = np.pad(out, ((0, 0), (radius, radius)), mode="edge")
        c = np.cumsum(pad, axis=1)
        c = np.concatenate([np.zeros((H, 1), np.float32), c], axis=1)
        out = (c[:, k:] - c[:, :-k]) / k
        pad = np.pad(out, ((radius, radius), (0, 0)), mode="edge")
        c = np.cumsum(pad, axis=0)
        c = np.concatenate([np.zeros((1, W), np.float32), c], axis=0)
        out = (c[k:, :] - c[:-k, :]) / k
    return out
