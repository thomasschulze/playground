"""Finishing passes: selective outlines, rim light, ambient occlusion, baked glows, light falloff."""
import numpy as np

from . import masks as M
from .canvas import hex_rgb, W, H


def outline(layer, mask, color, sides=None):
    """Dark selective outline on the mask boundary (all sides, or e.g. ('bottom', 'right'))."""
    if sides is None:
        layer.paint(M.edge(mask), color, keep_height=True)
    else:
        for s in sides:
            layer.paint(M.edge(mask, s), color, keep_height=True)


def outer_outline(layer, mask, color, height=None):
    """Outline outside the mask (1px), cartoon style."""
    ring = M.subtract(M.dilate(mask), mask)
    layer.paint(ring, color, height=height)


def rim(layer, mask, color, side="top", width=1):
    """Light edge on the side facing the key light."""
    m = M.edge(mask, side)
    for _ in range(width - 1):
        m = M.union(m, M.edge(M.subtract(mask, m), side))
    layer.paint(M.intersect(m, mask), color, keep_height=True)


def ao(layer, occluder, receiver, strength=0.45, radius=3, offset=(0, 2)):
    """Darkens `receiver` pixels near `occluder` (contact shadow)."""
    shifted = np.roll(np.roll(occluder.astype(np.float32), offset[1], axis=0), offset[0], axis=1)
    soft = M.blur(shifted, radius)
    factor = 1.0 - strength * np.clip(soft * 1.6, 0, 1)
    layer.shade(M.subtract(receiver, occluder), factor)


def drop_shadow(layer, mask, receiver, dx=3, dy=2, strength=0.45, radius=1):
    shadow = np.roll(np.roll(mask.astype(np.float32), dy, axis=0), dx, axis=1)
    if radius:
        shadow = M.blur(shadow, radius)
    layer.shade(M.subtract(receiver, mask), 1.0 - strength * np.clip(shadow * 1.4, 0, 1))


def radial(cx, cy, r, falloff=1.6):
    """0..1 radial falloff field around (cx, cy)."""
    ys, xs = M.grid()
    d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / max(r, 1)
    return np.clip(1 - d, 0, 1) ** falloff


def light_pool(layer, mask, cx, cy, r, color, strength=0.5, falloff=1.6):
    """Baked coloured light (e.g. lamp pool on desk); dynamic lights in Godot add on top."""
    f = radial(cx, cy, r, falloff) * strength
    layer.tint(mask, color, f)


def cone(cx, cy, angle, spread, length):
    """Light cone field from (cx, cy) pointing at `angle` (radians), for god rays and lamps."""
    ys, xs = M.grid()
    dx, dy = xs - cx, ys - cy
    dist = np.sqrt(dx * dx + dy * dy) + 1e-3
    a = np.arctan2(dy, dx) - angle
    a = (a + np.pi) % (2 * np.pi) - np.pi
    inside = np.clip(1 - np.abs(a) / spread, 0, 1)
    return (inside * np.clip(1 - dist / length, 0, 1)).astype(np.float32)


def glow_layer(layer, cx, cy, r, color, steps=4):
    """Hard-stepped pixel glow rings (painted on an emissive/additive layer)."""
    for i in range(steps, 0, -1):
        rr = r * i / steps
        m = M.circle(cx, cy, rr)
        c = hex_rgb(color) * (0.25 + 0.75 * (steps - i + 1) / steps)
        layer.paint(m, c, emit=True)
