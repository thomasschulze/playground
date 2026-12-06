"""Writes Pixelorama project files (.pxo, format version 8): a zip with data.json and raw RGBA8 layer images.

Each painted layer becomes one Pixelorama layer of a single frame, so artists can open a room in
Pixelorama, repaint it and export the layers again (see docs/ART_PIPELINE.md, "Hand-editing").
"""
import io
import json
import zipfile

import numpy as np
from PIL import Image


def write_pxo(path, layers, palette=None):
    """layers: list of (name, HxWx4 uint8 array, visible) from bottom to top."""
    h, w = layers[0][1].shape[:2]
    layer_data, cels = [], []
    for i, (name, _img, visible) in enumerate(layers):
        layer_data.append({
            "name": name, "visible": bool(visible), "locked": False, "blend_mode": 0,
            "clipping_mask": False, "opacity": 1.0, "ui_color": "(0, 0, 0, 0)",
            "use_cel_image_for_effects": False, "parent": -1, "effects": [],
            "animated_params": "{}", "type": 0, "new_cels_linked": False, "metadata": {},
        })
        cels.append({"opacity": 1.0, "z_index": 0, "ui_color": "(0, 0, 0, 0)", "offset": "(0, 0)",
                     "image_size": f"Vector2i({w}, {h})", "metadata": {}})
    palettes = []
    if palette is not None:
        colors = [{"color": "(%f, %f, %f, 1)" % tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)), "index": idx}
                  for idx, c in enumerate(palette.colors)]
        palettes.append({palette.name: json.dumps({"name": palette.name, "comment": "CHRONOS-7", "width": 8,
                                                   "height": (len(colors) + 7) // 8, "colors": colors})})
    data = {
        "pixelorama_version": "v1.1", "pxo_version": 8, "size_x": w, "size_y": h, "color_mode": 5,
        "tile_mode_x_basis_x": w, "tile_mode_x_basis_y": 0, "tile_mode_y_basis_x": 0, "tile_mode_y_basis_y": h,
        "layers": layer_data, "next_keyframe_id": 0, "tags": [], "guides": [],
        "symmetry_points": [w / 2, h / 2, "Vector2(%d, %d)" % (w // 2, h // 2), "Vector2(%d, %d)" % (w // 2, h // 2)],
        "frames": [{"cels": cels, "duration": 1.0, "metadata": {}}], "current_frame": 0, "current_layer": 0,
        "brushes": [], "palettes": palettes, "reference_images": [], "tilesets": [], "metadata": {},
        "fps": 6.0, "user_data": "", "project_current_frame": 0,
    }
    preview = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for _name, img, visible in layers:
        if visible:
            preview.alpha_composite(Image.fromarray(img, "RGBA"))
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("data.json", json.dumps(data))
        z.writestr("mimetype", "application/x-pixelorama")
        buf = io.BytesIO()
        preview.save(buf, "PNG")
        z.writestr("preview.png", buf.getvalue())
        z.writestr("image_data/final_images/1", np.asarray(preview, np.uint8).tobytes())
        for i, (_name, img, _visible) in enumerate(layers, start=1):
            z.writestr(f"image_data/frames/1/layer_{i}", np.ascontiguousarray(img, np.uint8).tobytes())
            z.writestr(f"image_data/frames/1/indices_layer_{i}", bytes(w * h))
