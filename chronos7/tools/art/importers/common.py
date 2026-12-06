"""Shared helpers for importing third-party background art into 480x270 room layers.

Every area importer (tools/art/import/<area>.py) builds its rooms from files in
third_party/candidates (downloaded, licensed assets; override with CHRONOS7_ASSETS) with these helpers,
then writes the manifest via tools/art/pixelkit/room.py and runs the optional stages
(tools/art/stages/normals.py, pxo.py).

Rules: pixel art is never scaled by non-integer factors (extend instead); photos are
downscaled by exact integer factors (1920x1080 -> 480x270); every area gets one palette.
"""
from __future__ import annotations
import os

import numpy as np
from PIL import Image

W, H = 480, 270
# Original free assets (see CREDITS.md). The files the importers use are kept in third_party/candidates;
# CHRONOS7_ASSETS can point to a fuller download of the packs instead.
ASSETS = os.environ.get("CHRONOS7_ASSETS") or os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "third_party", "candidates"))


def load(path: str) -> Image.Image:
    """Opens an image as RGBA."""
    return Image.open(path).convert("RGBA")


def crop(img: Image.Image, x: int, y: int, w: int, h: int) -> Image.Image:
    return img.crop((x, y, x + w, y + h))


def scale_int(img: Image.Image, factor: int) -> Image.Image:
    """Nearest-neighbour integer upscale (pixel art)."""
    return img.resize((img.width * factor, img.height * factor), Image.NEAREST)


def downscale_photo(img: Image.Image, size=(W, H)) -> Image.Image:
    """Area downscale for photo-like sources (exact integer ratio expected)."""
    return img.resize(size, Image.BOX)


def tile_x(img: Image.Image, width: int, offset: int = 0) -> Image.Image:
    """Repeats a horizontally tileable layer to the given width."""
    out = Image.new("RGBA", (width, img.height), (0, 0, 0, 0))
    x = -(offset % img.width)
    while x < width:
        out.alpha_composite(img, (x, 0)) if x >= 0 else out.alpha_composite(img.crop((-x, 0, img.width, img.height)), (0, 0))
        x += img.width
    return out


def extend_top(img: Image.Image, height: int, sample_rows: int = 1) -> Image.Image:
    """Grows the canvas upwards to `height`, filling with the colour of the top row(s)."""
    if img.height >= height:
        return img
    out = Image.new("RGBA", (img.width, height), (0, 0, 0, 0))
    top = np.array(img)[:sample_rows].mean(axis=0).astype(np.uint8)
    fill = np.repeat(top[None], height - img.height, axis=0)
    out.paste(Image.fromarray(fill, "RGBA"), (0, 0))
    out.alpha_composite(img, (0, height - img.height))
    return out


def stack(*layers: Image.Image, size=(W, H)) -> Image.Image:
    """Alpha-composites full-size layers bottom to top."""
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    for layer in layers:
        out.alpha_composite(layer)
    return out


def kmeans_palette(images, colors: int = 40, seed: int = 1) -> np.ndarray:
    """Builds one palette (N x 3 uint8 RGB) shared by several images (opaque pixels only)."""
    px = np.concatenate([np.array(i.convert("RGBA")).reshape(-1, 4) for i in images])
    px = px[px[:, 3] > 0][:, :3].astype(np.float32)
    rng = np.random.default_rng(seed)
    if len(px) > 200_000:
        px = px[rng.choice(len(px), 200_000, replace=False)]
    centers = px[rng.choice(len(px), colors, replace=False)]
    for _ in range(25):
        d = ((px[:, None] - centers[None]) ** 2).sum(-1)
        lab = d.argmin(1)
        for k in range(colors):
            sel = px[lab == k]
            if len(sel):
                centers[k] = sel.mean(0)
    return centers.round().astype(np.uint8)


_BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16 - 0.5


def quantize(img: Image.Image, palette: np.ndarray, dither: float = 0.0) -> Image.Image:
    """Snaps every opaque pixel to the nearest palette colour; optional ordered dither (0..1, in palette steps)."""
    a = np.array(img.convert("RGBA")).astype(np.float32)
    rgb = a[..., :3]
    if dither > 0:
        hgt, wid = rgb.shape[:2]
        t = np.tile(_BAYER, (hgt // 4 + 1, wid // 4 + 1))[:hgt, :wid]
        rgb = rgb + t[..., None] * 24.0 * dither
    pal = palette.astype(np.float32)
    flat = rgb.reshape(-1, 3)
    idx = np.empty(len(flat), dtype=np.int64)
    for s in range(0, len(flat), 65536):
        d = ((flat[s:s + 65536, None] - pal[None]) ** 2).sum(-1)
        idx[s:s + 65536] = d.argmin(1)
    out = a.copy()
    out[..., :3] = pal[idx].reshape(rgb.shape)
    out[..., 3] = np.where(a[..., 3] > 127, 255, 0)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def grade(img: Image.Image, tint=(1.0, 1.0, 1.0), lift=(0, 0, 0), contrast: float = 1.0) -> Image.Image:
    """Simple colour grade: per-channel multiply, lift, contrast around mid-grey."""
    a = np.array(img.convert("RGBA")).astype(np.float32)
    rgb = (a[..., :3] - 128.0) * contrast + 128.0
    rgb = rgb * np.array(tint, np.float32) + np.array(lift, np.float32)
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def cutout(img: Image.Image, polygon) -> Image.Image:
    """Returns a full-size layer containing only the pixels inside `polygon` (for state/prop layers)."""
    from PIL import ImageDraw
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in polygon], fill=255)
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def save_palette_gpl(palette: np.ndarray, path: str, name: str) -> None:
    """Writes a GIMP/Pixelorama palette file."""
    with open(path, "w") as f:
        f.write(f"GIMP Palette\nName: {name}\nColumns: 8\n#\n")
        for r, g, b in palette:
            f.write(f"{r:3d} {g:3d} {b:3d}\tc\n")
