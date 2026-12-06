"""Value fields (HxW float32, roughly 0..1 or centred on 0) used to modulate ramp lookups and height."""
import numpy as np

from .canvas import W, H
from .masks import grid


def _hash(ix, iy, seed):
    n = (ix * 374761393 + iy * 668265263 + seed * 2147483647) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def value_noise(scale_x, scale_y=None, seed=0):
    """Smooth value noise with cells of scale_x × scale_y pixels."""
    scale_y = scale_y or scale_x
    ys, xs = grid()
    fx, fy = xs / scale_x, ys / scale_y
    ix, iy = np.floor(fx).astype(np.int64), np.floor(fy).astype(np.int64)
    tx, ty = fx - ix, fy - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = _hash(ix, iy, seed), _hash(ix + 1, iy, seed)
    c, d = _hash(ix, iy + 1, seed), _hash(ix + 1, iy + 1, seed)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(scale, octaves=4, seed=0, aspect=1.0):
    total, amp, norm = np.zeros((H, W), np.float32), 1.0, 0.0
    for o in range(octaves):
        total += amp * value_noise(scale / 2 ** o * aspect, scale / 2 ** o, seed + o * 17)
        norm += amp
        amp *= 0.5
    return total / norm


def white(seed=0):
    ys, xs = grid()
    return _hash(xs.astype(np.int64), ys.astype(np.int64), seed).astype(np.float32)


def wood(x0=0, y0=0, horizontal=True, seed=0, grain=3.0):
    """Wood grain: stretched noise with ring bands. Returns 0..1."""
    ys, xs = grid()
    u, v = (xs - x0, ys - y0) if horizontal else (ys - y0, xs - x0)
    warp = fbm(14, 3, seed) * 6
    rings = np.sin((v + warp) * (2 * np.pi / grain) + value_noise(40, 8, seed + 3) * 4) * 0.5 + 0.5
    streak = value_noise(30, 2, seed + 9) if horizontal else value_noise(2, 30, seed + 9)
    return np.clip(0.55 * rings + 0.45 * streak, 0, 1).astype(np.float32)


def bricks(x0, y0, bw=16, bh=7, mortar=1, seed=0):
    """Returns (brick_value 0..1 with per-brick variation, mortar_mask)."""
    ys, xs = grid()
    row = np.floor((ys - y0) / bh).astype(int)
    off = (row % 2) * (bw // 2)
    col = np.floor((xs - x0 + off) / bw).astype(int)
    lx = (xs - x0 + off) - col * bw
    ly = (ys - y0) - row * bh
    m = (lx < mortar) | (ly < mortar)
    var = _hash(col, row, seed)
    val = 0.35 + 0.4 * var + 0.25 * fbm(6, 2, seed + 5)
    # bevel: top-left of each brick lighter, bottom-right darker
    val += np.where(ly == mortar, 0.18, 0) + np.where(ly == bh - 1, -0.15, 0)
    return np.clip(val, 0, 1).astype(np.float32), m.astype(np.float32)


def stones(cell=14, seed=0):
    """Voronoi cobble stones: returns (value, crack_mask)."""
    ys, xs = grid()
    gx, gy = np.floor(xs / cell).astype(int), np.floor(ys / cell).astype(int)
    best = np.full((H, W), 1e9, np.float32)
    second = np.full((H, W), 1e9, np.float32)
    owner = np.zeros((H, W), np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx, cy = gx + dx, gy + dy
            px = (cx + 0.15 + 0.7 * _hash(cx, cy, seed)) * cell
            py = (cy + 0.15 + 0.7 * _hash(cx, cy, seed + 1)) * cell
            d = (xs - px) ** 2 + (ys - py) ** 2
            closer = d < best
            second = np.where(closer, best, np.minimum(second, d))
            owner = np.where(closer, _hash(cx, cy, seed + 2), owner)
            best = np.where(closer, d, best)
    edge = np.sqrt(second) - np.sqrt(best)
    crack = (edge < 1.3).astype(np.float32)
    dome = np.clip(edge / (cell * 0.5), 0, 1)
    val = 0.3 + 0.35 * owner + 0.35 * dome
    return np.clip(val, 0, 1).astype(np.float32), crack


def brushed_metal(seed=0, horizontal=True):
    n = value_noise(60, 1.5, seed) if horizontal else value_noise(1.5, 60, seed)
    return (0.5 + 0.5 * (n - 0.5) + 0.3 * (fbm(20, 2, seed + 4) - 0.5)).astype(np.float32)


def scratches(count=40, seed=0, length=10):
    """Sparse thin bright scratch lines (mask)."""
    from .masks import line, union
    rng = np.random.default_rng(seed)
    ms = []
    for _ in range(count):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        a = rng.uniform(-0.6, 0.6)
        l = rng.uniform(length * 0.4, length)
        ms.append(line([(x, y), (x + np.cos(a) * l, y + np.sin(a) * l)]))
    return union(*ms)


def leaves(x, y, w, h, density=0.5, size=4, seed=0):
    """Foliage cluster value field: overlapping leaf blobs, returns (value 0..1, mask)."""
    from .masks import ellipse
    rng = np.random.default_rng(seed)
    val = np.zeros((H, W), np.float32)
    mask = np.zeros((H, W), np.float32)
    n = int(w * h * density / (size * size))
    for _ in range(n):
        cx, cy = rng.uniform(x, x + w), rng.uniform(y, y + h)
        rx, ry = size * rng.uniform(0.7, 1.3), size * rng.uniform(0.5, 0.9)
        m = ellipse(cx, cy, rx, ry)
        shade = np.clip(0.35 + 0.65 * (1 - (cy - y) / max(h, 1)) + rng.uniform(-0.15, 0.15), 0, 1)
        val = np.where(m, shade, val)
        mask = np.maximum(mask, m)
    return val, mask
