#!/usr/bin/env python3
"""Generate the Linear folder icon themes.

Usage: folder_icons.py <output-dir>

Each colour becomes one icon theme (Linear-Indigo, Linear-Graphite, ...).
The themes only contain folder icons; every other icon is inherited from
Mint-L (fallback: Mint-Y, Papirus, Adwaita), so they fit into Linux Mint.

All artwork is drawn here: a flat folder with a soft tab, a sheet of paper
peeking out and a thin line glyph on the front, in the spirit of Linear's
interface icons.
"""

import pathlib
import sys

# name: (back, front top, front bottom, glyph colour, glyph opacity, comment)
PALETTES = {
    "Indigo": ("#4550b8", "#717ce0", "#5e6ad2", "#ffffff", 0.92,
               "Linear accent indigo"),
    "Lavender": ("#6f7ffe", "#b3c4ff", "#8ea5ff", "#1b1e37", 0.78,
                 "Soft Linear blue, made for dark desktops"),
    "Graphite": ("#3a3a3d", "#6b6c70", "#56575b", "#ffffff", 0.88,
                 "Neutral Linear grey, made for light desktops"),
    "Mono": ("#b8b8ba", "#f1f1f3", "#e0e0e1", "#2f2f31", 0.72,
             "Near-white, made for dark desktops"),
}

# The grey Mint variants come first so that no green Mint accent shows up
# in icons these themes do not draw themselves.
INHERITS = "Mint-L-Grey,Mint-L,Mint-Y-Grey,Mint-Y,Papirus,Adwaita,hicolor"

# --------------------------------------------------------------------------
# Glyphs: drawn on a 24x24 grid as stroked paths
# --------------------------------------------------------------------------

GLYPHS = {
    "plain": "",
    "documents": '<path d="M14 3H7.5A1.5 1.5 0 0 0 6 4.5v15A1.5 1.5 0 0 0 7.5 21h9a1.5 1.5 0 0 0 1.5-1.5V7z'
                 'M14 3v4h4M9.5 12.5h5M9.5 16.5h5"/>',
    "download": '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    "music": '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/>'
             '<circle cx="16.5" cy="15.5" r="2.5"/>',
    "pictures": '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.75"/>'
                '<path d="M20.5 15.5l-4.5-4.5-9 8.5"/>',
    "videos": '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>',
    "templates": '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.5h16M9.5 9.5V20"/>',
    "public": '<circle cx="9" cy="8" r="3.25"/><path d="M3 20a6 6 0 0 1 12 0"/>'
              '<path d="M15.5 4.9a3.25 3.25 0 0 1 0 6.2M18 14.4a6 6 0 0 1 3 5.6"/>',
    "desktop": '<rect x="3" y="4" width="18" height="12.5" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>',
    "home": '<path d="M4 11l8-7 8 7"/><path d="M6.5 9v10.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9"/>'
            '<path d="M10 20.5V15h4v5.5"/>',
    "network": '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c-3 3.5-3 13.5 0 17'
               'M12 3.5c3 3.5 3 13.5 0 17"/>',
    "recent": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    "search": '<circle cx="10.5" cy="10.5" r="6"/><path d="M20 20l-5.25-5.25"/>',
    "code": '<path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.5 5l-3 14"/>',
    "git": '<circle cx="6.5" cy="5.5" r="2.25"/><circle cx="6.5" cy="18.5" r="2.25"/>'
           '<circle cx="17.5" cy="7.5" r="2.25"/><path d="M6.5 7.75v8.5M17.5 9.75a6 6 0 0 1-6 6H8.6"/>',
    "star": '<path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    "lock": '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    "games": '<path d="M7 8h10a4 4 0 0 1 4 4v1.5a3.5 3.5 0 0 1-6.3 2.1L13.5 14h-3l-1.2 1.6'
             'A3.5 3.5 0 0 1 3 13.5V12a4 4 0 0 1 4-4zM7.5 10.5v3M6 12h3"/>'
             '<circle cx="16" cy="11.25" r=".5"/><circle cx="17.75" cy="13" r=".5"/>',
    "cloud": '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.46A3.75 3.75 0 0 1 17.25 18.5z"/>',
    "archive": '<rect x="3.5" y="4" width="17" height="5" rx="1.5"/>'
               '<path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',
}

# icon name -> glyph. Names follow the freedesktop spec plus the names
# Nemo, GTK and popular icon themes use for the same places.
ICONS = {
    "folder": "plain",
    "inode-directory": "plain",
    "folder-documents": "documents",
    "folder-download": "download",
    "folder-downloads": "download",
    "folder-music": "music",
    "folder-pictures": "pictures",
    "folder-images": "pictures",
    "folder-image": "pictures",
    "folder-photo": "pictures",
    "folder-videos": "videos",
    "folder-video": "videos",
    "folder-templates": "templates",
    "folder-publicshare": "public",
    "folder-public": "public",
    "user-desktop": "desktop",
    "folder-desktop": "desktop",
    "user-home": "home",
    "folder-home": "home",
    "folder-remote": "network",
    "folder-network": "network",
    "network-workgroup": "network",
    "folder-recent": "recent",
    "folder-saved-search": "search",
    "folder-development": "code",
    "folder-code": "code",
    "folder-projects": "code",
    "folder-git": "git",
    "folder-github": "git",
    "folder-gitlab": "git",
    "folder-favorites": "star",
    "user-bookmarks": "star",
    "folder-important": "star",
    "folder-locked": "lock",
    "folder-private": "lock",
    "folder-games": "games",
    "folder-cloud": "cloud",
    "folder-sync": "cloud",
    "folder-tar": "archive",
    "folder-backup": "archive",
}

# The file manager's app icon (panel, menu, Alt-Tab) is a plain folder too.
APP_ICONS = {
    "system-file-manager": "plain",
    "nemo": "plain",
    "file-manager": "plain",
    "org.gnome.Nautilus": "plain",
    "org.gnome.Files": "plain",
}

OPEN_ICONS = {
    "folder-open": "plain",
    "folder-drag-accept": "plain",
    "folder-visiting": "plain",
    "folder-documents-open": "documents",
    "folder-download-open": "download",
    "folder-music-open": "music",
    "folder-pictures-open": "pictures",
    "folder-videos-open": "videos",
    "user-home-open": "home",
    "folder-remote-open": "network",
}

# --------------------------------------------------------------------------
# Artwork
# --------------------------------------------------------------------------

# Large (24 px and up) on a 64 grid, small (up to 23 px) on a 16 grid.
SHAPES = {
    "large": {
        "box": 64,
        "back": "M12 8h10.3a3 3 0 0 1 2.12.88L28.3 12.76A3 3 0 0 0 30.42 13.64H52a6 6 0 0 1 6 6V50"
                "a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z",
        "paper": '<rect x="11" y="17" width="42" height="22" rx="2.5" fill="#ffffff" opacity=".9"/>',
        "front": '<rect x="6" y="22" width="52" height="34" rx="6" fill="url(#front)"/>'
                 '<rect x="6.5" y="22.5" width="51" height="33" rx="5.5" fill="none" '
                 'stroke="#ffffff" stroke-opacity=".22"/>',
        "front_open": '<path d="M14.6 26H57a3 3 0 0 1 2.94 3.6l-4.3 21.6A6 6 0 0 1 49.76 56H11.5'
                      'a5.5 5.5 0 0 1-5.4-6.5l3.6-19.5A5 5 0 0 1 14.6 26z" fill="url(#front)"/>',
        "glyph": (32, 39.5, 0.95, 1.9),   # centre x, centre y, scale, stroke width (glyph units)
        "glyph_open": (32.5, 41.5, 0.88, 2.0),
        "gradient": (22, 56),
    },
    "small": {
        "box": 16,
        "back": "M2.5 2h3.1a1 1 0 0 1 .7.3l1.1 1.2h6.1A1.5 1.5 0 0 1 15 5v8.5a1.5 1.5 0 0 1-1.5 1.5"
                "h-11A1.5 1.5 0 0 1 1 13.5v-10A1.5 1.5 0 0 1 2.5 2z",
        "paper": '<rect x="2.5" y="3.75" width="11" height="4" rx=".75" fill="#ffffff" opacity=".9"/>',
        "front": '<rect x="1" y="4.75" width="14" height="10.25" rx="1.5" fill="url(#front)"/>',
        "front_open": '<path d="M3.6 6.5H14.3a.8.8 0 0 1 .78.98l-1.4 6.36A1.5 1.5 0 0 1 12.2 15H2.4'
                      'a1.4 1.4 0 0 1-1.37-1.7l1.18-5.6A1.5 1.5 0 0 1 3.6 6.5z" fill="url(#front)"/>',
        "glyph": (8, 9.9, 0.36, 2.6),
        "glyph_open": (8.3, 10.6, 0.33, 2.7),
        "gradient": (4.75, 15),
    },
}


def svg(size, palette, glyph_name, is_open):
    shape = SHAPES[size]
    back, top, bottom, glyph_colour, glyph_opacity, _ = PALETTES[palette]
    cx, cy, scale, stroke = shape["glyph_open" if is_open else "glyph"]
    y1, y2 = shape["gradient"]
    glyph = GLYPHS[glyph_name]
    glyph_group = ""
    if glyph:
        glyph_group = (
            f'<g transform="translate({cx} {cy}) scale({scale}) translate(-12 -12)" fill="none" '
            f'stroke="{glyph_colour}" stroke-opacity="{glyph_opacity}" stroke-width="{stroke}" '
            f'stroke-linecap="round" stroke-linejoin="round">{glyph}</g>')
    box = shape["box"]
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{box}" height="{box}" viewBox="0 0 {box} {box}">'
        f'<defs><linearGradient id="front" x1="0" y1="{y1}" x2="0" y2="{y2}" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>'
        f'</linearGradient></defs>'
        f'<path d="{shape["back"]}" fill="{back}"/>'
        f'{shape["paper"]}'
        f'{shape["front_open" if is_open else "front"]}'
        f'{glyph_group}</svg>\n')


def index_theme(palette):
    comment = PALETTES[palette][5]
    return (
        "[Icon Theme]\n"
        f"Name=Linear-{palette}\n"
        f"Comment=Linear folders ({comment}), other icons from Mint-L\n"
        f"Inherits={INHERITS}\n"
        "Example=folder\n"
        "Directories=16x16/places,scalable/places,16x16/apps,scalable/apps\n\n"
        "[16x16/places]\nContext=Places\nSize=16\nMinSize=8\nMaxSize=23\nType=Scalable\n\n"
        "[scalable/places]\nContext=Places\nSize=48\nMinSize=24\nMaxSize=512\nType=Scalable\n\n"
        "[16x16/apps]\nContext=Applications\nSize=16\nMinSize=8\nMaxSize=23\nType=Scalable\n\n"
        "[scalable/apps]\nContext=Applications\nSize=48\nMinSize=24\nMaxSize=512\nType=Scalable\n")


def build(out):
    for palette in PALETTES:
        theme = out / f"Linear-{palette}"
        for size, folder in (("small", "16x16/places"), ("large", "scalable/places")):
            target = theme / folder
            target.mkdir(parents=True, exist_ok=True)
            for name, glyph in ICONS.items():
                (target / f"{name}.svg").write_text(svg(size, palette, glyph, False))
            for name, glyph in OPEN_ICONS.items():
                (target / f"{name}.svg").write_text(svg(size, palette, glyph, True))
            apps = theme / folder.replace("places", "apps")
            apps.mkdir(parents=True, exist_ok=True)
            for name, glyph in APP_ICONS.items():
                (apps / f"{name}.svg").write_text(svg(size, palette, glyph, False))
        (theme / "index.theme").write_text(index_theme(palette))
    count = len(ICONS) + len(OPEN_ICONS) + len(APP_ICONS)
    print(f"{len(PALETTES)} icon themes, {count} icons each, in {out}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    build(pathlib.Path(sys.argv[1]))
