#!/usr/bin/env python3
"""Turn an Arc theme source tree into the Linear theme for Linux Mint Cinnamon.

Usage: recolor.py <path-to-arc-theme-source>

The script works in place and in three steps:

1. Every hex colour in the SCSS, SVG, XML and gtkrc sources is translated from
   the Arc palette to the Linear palette (explicit table first, then a rule for
   the remaining blue-grey neutrals and blue accents).
2. The main colour variables in every _colors.scss are set to the Linear
   design tokens (surfaces, text, borders, accent, status colours).
3. Shapes are adjusted: rounder buttons, entries and windows, and the theme
   names become Linear-Light and Linear-Dark.
"""

import colorsys
import pathlib
import re
import sys

# --------------------------------------------------------------------------
# Linear design tokens
# --------------------------------------------------------------------------

ACCENT = "#5e6ad2"

DARK = {
    "chrome": "#09090a",   # panel, title bars, sidebars
    "window": "#111212",   # window background
    "surface": "#161718",  # views, lists, entries, cards
    "border": "#232325",
    "control_border": "#2a2a2c",
    "text": "#e2e3e5",
    "text_muted": "#949597",
    "link": "#8ea5ff",
    "visited": "#ca9cfc",
    "error": "#f34e52",
}

LIGHT = {
    "chrome": "#eeeeef",
    "window": "#f8f8f9",
    "surface": "#ffffff",
    "border": "#e3e3e3",
    "control_border": "#dedede",
    "text": "#2f2f31",
    "text_muted": "#5b5c5e",
    "link": "#3f60d9",
    "visited": "#8e54cb",
    "error": "#e1243a",
}

# --------------------------------------------------------------------------
# Step 1: Arc colour -> Linear colour
# --------------------------------------------------------------------------

EXPLICIT = {
    # accent blues
    "#5294e2": ACCENT,
    "#4080fb": ACCENT,
    "#66a1dc": "#717ce0",
    "#83b6ec": "#8ea5ff",
    "#398dd3": "#4d58c0",
    "#398cd3": "#4d58c0",
    "#337fdc": "#4d58c0",
    "#102b68": "#1b1e37",
    "#4dadd4": ACCENT,
    # dark surfaces
    "#0f1116": "#000000",
    "#15171c": "#050505",
    "#161a26": "#050506",
    "#262932": "#0b0b0c",
    "#262934": "#48484b",  # border of unchecked check/radio boxes (assets only)
    "#252a35": "#0d0d0e",
    "#282b36": "#0e0e0f",
    "#2b2e39": "#09090a",
    "#2b303b": "#0c0c0d",
    "#2d323d": "#1c1c1f",  # fill of unchecked check/radio boxes (assets only)
    "#5b627b": "#3a3a3d",  # switch trough, off (assets only)
    "#2d323f": "#101011",
    "#2f343f": DARK["chrome"],
    "#303440": "#121314",
    "#323644": "#131415",
    "#353945": "#0e0e0f",
    "#353a47": "#d4d4d6",  # switch knob (assets only)
    "#353a48": "#141516",
    "#383c4a": DARK["window"],
    "#3e4350": "#1c1c1e",
    "#404552": DARK["surface"],
    "#444a58": "#252527",
    "#454c5c": "#232325",
    "#4b5162": "#2a2a2c",
    "#525762": "#3a3a3d",
    # dark text and icons
    "#666a74": "#565658",
    "#7a7f8b": "#727376",
    "#90939b": "#949597",
    "#9398a2": "#949597",
    "#afb8c5": "#a6a7aa",
    "#bac3cf": "#d4d4d6",
    "#c4c7cc": "#d4d4d4",
    "#d3dae3": DARK["text"],
    # light surfaces and borders
    "#f5f6f7": LIGHT["window"],
    "#fbfcfc": "#fcfcfc",
    "#fcfdfd": "#fdfdfd",
    "#fdfdfd": "#ffffff",
    "#e7e8eb": LIGHT["chrome"],
    "#e2e7ef": "#e6e6e8",
    "#dde3e9": LIGHT["border"],
    "#edf5fb": "#f1f1f3",
    "#cfd6e6": LIGHT["control_border"],
    "#d1d3da": LIGHT["control_border"],
    "#d3d8e2": LIGHT["control_border"],
    "#cbd2e3": "#d8d8da",
    "#b7c0d3": "#c4c4c6",
    # light text and icons
    "#5c616c": LIGHT["text_muted"],
    "#b6b8c0": "#b8b8ba",
    "#90949e": "#8a8a8c",
    # window close button
    "#f46067": "#f34e52",
    "#f68086": "#f66b6e",
    "#f13039": "#e1243a",
    "#cc575d": "#d64b4f",
    "#d7787d": "#f34e52",
    "#be3841": "#c23b3f",
    # status colours
    "#f27835": "#ff7235",
    "#fc4138": "#f34e52",
    "#f04a50": "#f34e52",
    "#73d216": "#26a544",
    "#f08437": "#ff7235",
}

# Lightness curve for blue-grey neutrals that are not in the table: Arc's dark
# variant is much lighter than Linear's, its light variant slightly bluer.
_CURVE = [
    (0.000, 0.000), (0.073, 0.000), (0.216, 0.037), (0.255, 0.069),
    (0.286, 0.090), (0.316, 0.140), (0.353, 0.220), (0.430, 0.340),
    (0.510, 0.450), (0.610, 0.580), (0.770, 0.830), (0.860, 0.885),
    (0.913, 0.935), (0.965, 0.973), (1.000, 1.000),
]


def _curve(lightness):
    for (x0, y0), (x1, y1) in zip(_CURVE, _CURVE[1:]):
        if x0 <= lightness <= x1:
            return y0 + (y1 - y0) * (lightness - x0) / (x1 - x0)
    return lightness


def _to_hex(r, g, b):
    return "#%02x%02x%02x" % tuple(round(max(0, min(1, c)) * 255) for c in (r, g, b))


def translate(hex_colour):
    key = hex_colour.lower()
    if key in EXPLICIT:
        return EXPLICIT[key]
    r, g, b = (int(key[i:i + 2], 16) / 255 for i in (1, 3, 5))
    hue, lightness, saturation = colorsys.rgb_to_hls(r, g, b)
    hue_deg = hue * 360
    if 0.03 < saturation < 0.40 and 195 <= hue_deg <= 245:
        # blue-grey neutral -> almost pure Linear grey
        return _to_hex(*colorsys.hls_to_rgb(240 / 360, _curve(lightness), 0.02))
    if saturation >= 0.40 and 195 <= hue_deg <= 225:
        # Arc blue accent shade -> Linear indigo shade
        return _to_hex(*colorsys.hls_to_rgb(234 / 360, lightness, min(saturation, 0.62)))
    return key


HEX = re.compile(r"#[0-9a-fA-F]{6}\b")
SOURCE_SUFFIXES = {".scss", ".svg", ".xml", ".rc", ".in"}
COMPONENTS = ["cinnamon", "gtk-2.0", "gtk-3.0", "gtk-4.0", "metacity-1"]


def recolour_tree(common):
    changed = 0
    for component in COMPONENTS:
        for path in (common / component).rglob("*"):
            if not path.is_file():
                continue
            if path.suffix not in SOURCE_SUFFIXES and path.name != "gtkrc":
                continue
            text = path.read_text(encoding="utf-8")
            new = HEX.sub(lambda m: translate(m.group(0)), text)
            if new != text:
                path.write_text(new, encoding="utf-8")
                changed += 1
    return changed


# --------------------------------------------------------------------------
# Step 2: design tokens in _colors.scss
# --------------------------------------------------------------------------

def _pick(light, dark):
    return f"if($variant !='dark', {light}, {dark})"


TOKENS = {
    "base_color": _pick(LIGHT["surface"], DARK["surface"]),
    "text_color": _pick(LIGHT["text"], DARK["text"]),
    "bg_color": _pick(LIGHT["window"], DARK["window"]),
    "fg_color": _pick(LIGHT["text"], DARK["text"]),
    "selected_fg_color": "#ffffff",
    "selected_bg_color": ACCENT,
    "selected_borders_color": "darken($selected_bg_color, 10%)",
    "borders_color": _pick(LIGHT["border"], DARK["border"]),
    "link_color": _pick(LIGHT["link"], DARK["link"]),
    "link_visited_color": _pick(LIGHT["visited"], DARK["visited"]),
    "warning_color": "#ff7235",
    "error_color": _pick(LIGHT["error"], DARK["error"]),
    "success_color": "#26a544",
    "destructive_color": _pick(LIGHT["error"], DARK["error"]),
    "suggested_color": ACCENT,
    "drop_target_color": "#ff7235",
    "entry_border": _pick(LIGHT["control_border"], DARK["control_border"]),
}


def set_tokens(colors_file):
    text = colors_file.read_text(encoding="utf-8")
    for name, value in TOKENS.items():
        # the definition may span two lines (link colours)
        pattern = re.compile(rf"^\${name}:[^;]*;", re.MULTILINE)
        text, count = pattern.subn(f"${name}: {value};", text, count=1)
        if count == 0 and name in ("base_color", "bg_color", "selected_bg_color"):
            raise SystemExit(f"{colors_file}: ${name} not found")
    colors_file.write_text(text, encoding="utf-8")


# --------------------------------------------------------------------------
# Step 3: shapes and names
# --------------------------------------------------------------------------

RADIUS = {"2px": "4px", "3px": "6px"}


def round_corners(scss_file):
    text = scss_file.read_text(encoding="utf-8")
    new = re.sub(r"(border-radius:\s*)([23]px)(?=\s*[;}])",
                 lambda m: m.group(1) + RADIUS[m.group(2)], text)
    new = re.sub(r"(radius:\s*if\(\$variant=='light' or \$variant=='lighter', )4px, 3px\)",
                 r"\g<1>8px, 8px)", new)
    if new != text:
        scss_file.write_text(new, encoding="utf-8")


def round_metacity(xml_file):
    text = xml_file.read_text(encoding="utf-8")
    new = re.sub(r'(<constant name="C_border_radius" value=")\d+(")', r"\g<1>8\g<2>", text)
    if new != text:
        xml_file.write_text(new, encoding="utf-8")


def rename(source):
    meson = source / "meson.build"
    text = meson.read_text(encoding="utf-8")
    text = re.sub(r"variant_name = \{.*?\n\}", (
        "variant_name = {\n"
        "  'light' : 'Linear-Light',\n"
        "  'darker' : 'Linear-Darker',\n"
        "  'dark' : 'Linear-Dark',\n"
        "  'lighter' : 'Linear-Lighter',\n"
        "}"), text, count=1, flags=re.DOTALL)
    meson.write_text(text, encoding="utf-8")

    index = source / "common" / "index.theme.in"
    text = index.read_text(encoding="utf-8")
    text = text.replace("Comment=A flat theme with transparent elements",
                        "Comment=Linear-inspired flat theme for Cinnamon (based on Arc)")
    index.write_text(text, encoding="utf-8")


def recolour_thumbnails(common):
    """Recolour the small GTK and window-frame previews (needs Pillow)."""
    try:
        from PIL import Image
    except ImportError:
        print("Pillow not installed: theme previews keep Arc colours")
        return
    for png in list((common / "gtk-3.0" / "thumbnail").glob("*.png")) + \
            list((common / "metacity-1").glob("thumbnail*.png")):
        image = Image.open(png).convert("RGBA")
        cache = {}
        pixels = image.load()
        for y in range(image.height):
            for x in range(image.width):
                r, g, b, a = pixels[x, y]
                if (r, g, b) not in cache:
                    new = translate("#%02x%02x%02x" % (r, g, b))
                    cache[(r, g, b)] = tuple(int(new[i:i + 2], 16) for i in (1, 3, 5))
                pixels[x, y] = cache[(r, g, b)] + (a,)
        image.save(png)


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    source = pathlib.Path(sys.argv[1]).resolve()
    common = source / "common"
    if not (common / "gtk-3.0").is_dir():
        raise SystemExit(f"{source} does not look like an Arc theme source tree")

    files = recolour_tree(common)
    recolour_thumbnails(common)
    for colors_file in common.rglob("_colors.scss"):
        set_tokens(colors_file)
    for component in ("cinnamon", "gtk-3.0", "gtk-4.0"):
        for scss in (common / component).rglob("*.scss"):
            round_corners(scss)
    for xml in (common / "metacity-1").glob("metacity-theme-*.xml"):
        round_metacity(xml)
    rename(source)
    print(f"recoloured {files} files")


if __name__ == "__main__":
    main()
