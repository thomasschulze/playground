"""pixelkit – procedural pixel-art painting for CHRONOS-7.

Paint at 480x270 with ramps, shapes, textures and shading; quantize to a curated palette with
ordered dithering; write PNG + height maps (→ Laigter normal maps) + Pixelorama .pxo + Godot rooms.
See docs/ART_PIPELINE.md.
"""
from .canvas import Layer, W, H
from .palette import Palette, Ramp
from . import shapes, textures, masks, fx
