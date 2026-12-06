"""Curated palettes made of hue-shifted ramps, and ordered-dither quantization onto them."""
import colorsys
import numpy as np

from .canvas import hex_rgb, W, H

BAYER8 = np.array([
    [0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21],
], np.float32) / 64.0 - 0.5
_THRESH = np.tile(BAYER8, (H // 8 + 1, W // 8 + 1))[:H, :W]


class Ramp:
    """Ordered colours from shadow to highlight. sample(v) interpolates continuously (v in 0..1);
    quantization later snaps the result back onto palette colours with dithering."""

    def __init__(self, name, colors):
        self.name = name
        self.colors = [c if c.startswith("#") else "#" + c for c in colors]
        self._rgb = np.stack([hex_rgb(c) for c in self.colors])

    def __getitem__(self, i):
        return self.colors[i]

    def __len__(self):
        return len(self.colors)

    def sample(self, v):
        v = np.clip(np.asarray(v, np.float32), 0, 1) * (len(self.colors) - 1)
        i0 = np.floor(v).astype(int)
        i1 = np.minimum(i0 + 1, len(self.colors) - 1)
        t = (v - i0)[..., None]
        return self._rgb[i0] * (1 - t) + self._rgb[i1] * t

    @staticmethod
    def hue_shifted(name, base_hex, steps=6, hue_shift=0.06, sat=(0.55, 0.35), light=(0.08, 0.86)):
        """Generates a ramp around a base hue: shadows drift cooler (towards blue/purple), highlights warmer."""
        r, g, b = hex_rgb(base_hex)
        h, _, _ = colorsys.rgb_to_hls(r, g, b)
        colors = []
        for i in range(steps):
            t = i / (steps - 1)
            hh = (h + hue_shift * (0.5 - t) * 2 * (1 if h > 0.17 and h < 0.67 else -1)) % 1.0
            l = light[0] + (light[1] - light[0]) * t
            s = sat[0] + (sat[1] - sat[0]) * t
            rr, gg, bb = colorsys.hls_to_rgb(hh, l, s)
            colors.append("#%02x%02x%02x" % (int(rr * 255), int(gg * 255), int(bb * 255)))
        return Ramp(name, colors)


class Palette:
    """Named ramps forming one area's palette (24–48 colours)."""

    def __init__(self, name, ramps, extras=()):
        self.name = name
        self.ramps = {r.name: r for r in ramps}
        cols = [c for r in ramps for c in r.colors] + list(extras)
        seen, uniq = set(), []
        for c in cols:
            if c.lower() not in seen:
                seen.add(c.lower())
                uniq.append(c)
        self.colors = uniq
        self._rgb = np.stack([hex_rgb(c) for c in uniq])
        self._lin = self._rgb ** 2.2

    def __getitem__(self, name):
        return self.ramps[name]

    def __getattr__(self, name):
        ramps = self.__dict__.get("ramps", {})
        if name in ramps:
            return ramps[name]
        raise AttributeError(name)

    def quantize(self, rgb, strength=0.09, mask=None):
        """Maps every pixel to a palette colour. Ordered (Bayer 8x8) dither of `strength` blends
        neighbouring palette colours in gradients, the classic hand-pixelled look."""
        src = rgb + _THRESH[..., None] * strength
        lin = np.clip(src, 0, 1) ** 2.2
        flat = lin.reshape(-1, 3)
        # perceptual weights (green matters most)
        wts = np.array([0.30, 0.59, 0.11], np.float32) * 3
        out = np.empty_like(flat)
        chunk = 32768
        for s in range(0, flat.shape[0], chunk):
            block = flat[s:s + chunk]
            d = (((block[:, None, :] - self._lin[None, :, :]) ** 2) * wts).sum(-1)
            out[s:s + chunk] = self._rgb[np.argmin(d, axis=1)]
        q = out.reshape(rgb.shape)
        if mask is not None:
            q = np.where((np.asarray(mask) > 0.5)[..., None], q, rgb)
        return q

    def swatch_png(self, path, cell=12):
        from PIL import Image
        n = len(self.colors)
        cols = 8
        rows = (n + cols - 1) // cols
        img = Image.new("RGB", (cols * cell, rows * cell), (0, 0, 0))
        for i, c in enumerate(self.colors):
            x, y = (i % cols) * cell, (i // cols) * cell
            img.paste(tuple(int(v * 255) for v in hex_rgb(c)), (x, y, x + cell, y + cell))
        img.save(path)

    def gpl(self, path):
        """GIMP/Pixelorama palette file."""
        with open(path, "w") as f:
            f.write(f"GIMP Palette\nName: {self.name}\nColumns: 8\n#\n")
            for c in self.colors:
                r, g, b = (int(v * 255) for v in hex_rgb(c))
                f.write(f"{r:3d} {g:3d} {b:3d}\t{c}\n")
