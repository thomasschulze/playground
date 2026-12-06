"""Layer: a 480x270 RGBA painting surface with a height channel (for normal maps) and an emission mask."""
import numpy as np

W, H = 480, 270


def hex_rgb(color):
    if isinstance(color, (tuple, list, np.ndarray)):
        return np.asarray(color, np.float32)[:3]
    c = color.lstrip("#")
    return np.array([int(c[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)


class Layer:
    """Painting target. rgb/alpha in 0..1; height 0..1 drives Laigter normals; emit marks self-lit pixels.

    paint(mask, color, height=None) composites `color` (a hex string, an RGB triple or an HxWx3 array)
    where mask > 0.5. Pixel art has no semi-transparency, so coverage is thresholded.
    """

    def __init__(self, name, z=0, emissive=False):
        self.name = name
        self.z = z
        self.emissive = emissive
        self.rgb = np.zeros((H, W, 3), np.float32)
        self.alpha = np.zeros((H, W), np.float32)
        self.height = np.zeros((H, W), np.float32)
        self.emit = np.zeros((H, W), np.float32)

    def paint(self, mask, color, height=None, emit=False, keep_height=False):
        sel = np.asarray(mask) > 0.5
        if not sel.any():
            return sel
        col = color if isinstance(color, np.ndarray) and color.ndim == 3 else np.broadcast_to(hex_rgb(color), (H, W, 3))
        self.rgb[sel] = col[sel]
        self.alpha[sel] = 1.0
        if height is not None and not keep_height:
            hv = height if isinstance(height, np.ndarray) else np.full((H, W), float(height), np.float32)
            self.height[sel] = hv[sel]
        if emit:
            self.emit[sel] = 1.0
        return sel

    def shade(self, mask, factor):
        """Multiply existing colour inside mask (factor scalar or HxW array)."""
        sel = (np.asarray(mask) > 0.5) & (self.alpha > 0)
        f = factor if isinstance(factor, np.ndarray) else np.full((H, W), factor, np.float32)
        self.rgb[sel] *= f[sel][:, None]
        np.clip(self.rgb, 0, 1, out=self.rgb)

    def tint(self, mask, color, amount):
        """Blend existing colour towards `color` by amount (scalar or HxW array) inside mask."""
        sel = (np.asarray(mask) > 0.5) & (self.alpha > 0)
        a = amount if isinstance(amount, np.ndarray) else np.full((H, W), amount, np.float32)
        c = hex_rgb(color)
        self.rgb[sel] = self.rgb[sel] * (1 - a[sel][:, None]) + c * a[sel][:, None]

    def bump(self, mask, delta):
        """Add to the height channel inside mask."""
        sel = np.asarray(mask) > 0.5
        d = delta if isinstance(delta, np.ndarray) else np.full((H, W), delta, np.float32)
        self.height[sel] = np.clip(self.height[sel] + d[sel], 0, 1)

    def erase(self, mask):
        sel = np.asarray(mask) > 0.5
        self.alpha[sel] = 0
        self.emit[sel] = 0

    def coverage(self):
        return (self.alpha > 0.5).astype(np.float32)

    def bbox(self, margin=0):
        ys, xs = np.nonzero(self.alpha > 0.5)
        if len(xs) == 0:
            return (0, 0, 1, 1)
        x0, y0 = max(0, xs.min() - margin), max(0, ys.min() - margin)
        x1, y1 = min(W, xs.max() + 1 + margin), min(H, ys.max() + 1 + margin)
        return (int(x0), int(y0), int(x1 - x0), int(y1 - y0))
