#!/usr/bin/env python3
"""Converts a BDF bitmap font into an AngelCode BMFont (.fnt text + .png page) for Godot.

Godot imports .fnt files as FontFile; glyphs stay pixel-exact at the viewport resolution.
With --outline the glyphs get a baked 1px dark outline (white fill, near-black border), so
subtitles stay readable on top of busy pixel art. Font colour in Godot tints only the fill.

Usage: bdf_to_bmfont.py in.bdf out_basename [--outline] [--face NAME]
Source font: Terminus (SIL Open Font License 1.1), see tools/fonts/LICENSE-Terminus.txt.
"""
import argparse
import os
from PIL import Image

EXTRA = "„“”‚‘’–—…•€→←↑↓·×°«»"
CHARSET = [c for c in range(32, 127)] + [c for c in range(160, 256)] + [ord(c) for c in EXTRA]


# Every font declares the same nominal size; the UI requests exactly this size, so Godot never rescales
# the bitmaps (a 13-vs-14 mismatch drops pixel columns). The baked outline is part of the glyph images.
FONT_SIZE = 13

def parse_bdf(path):
    glyphs, ascent, descent = {}, 0, 0
    with open(path, encoding="latin-1") as f:
        lines = iter(f.read().splitlines())
    for line in lines:
        if line.startswith("FONT_ASCENT"):
            ascent = int(line.split()[1])
        elif line.startswith("FONT_DESCENT"):
            descent = int(line.split()[1])
        elif line.startswith("STARTCHAR"):
            code, width, bbx, rows = None, 0, (0, 0, 0, 0), []
            for line in lines:
                if line.startswith("ENCODING"):
                    code = int(line.split()[1])
                elif line.startswith("DWIDTH"):
                    width = int(line.split()[1])
                elif line.startswith("BBX"):
                    bbx = tuple(int(v) for v in line.split()[1:5])
                elif line == "BITMAP":
                    for line in lines:
                        if line == "ENDCHAR":
                            break
                        rows.append(int(line, 16))
                    break
            glyphs[code] = {"width": width, "bbx": bbx, "rows": rows}
    return glyphs, ascent, descent


def glyph_image(glyph, outline):
    w, h, xoff, yoff = glyph["bbx"]
    pad = 1 if outline else 0
    img = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    bits = ((w + 7) // 8) * 8
    on = [(x, y) for y, row in enumerate(glyph["rows"]) for x in range(w) if row & (1 << (bits - 1 - x))]
    if outline:
        for x, y in on:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    img.putpixel((x + pad + dx, y + pad + dy), (12, 8, 16, 255))
    for x, y in on:
        img.putpixel((x + pad, y + pad), (255, 255, 255, 255))
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("bdf")
    ap.add_argument("out")
    ap.add_argument("--outline", action="store_true")
    ap.add_argument("--face", default="Chronos")
    args = ap.parse_args()
    glyphs, ascent, descent = parse_bdf(args.bdf)
    pad = 1 if args.outline else 0
    line_height = ascent + descent + 2 * pad
    cells, x, y, row_h, page_w = [], 1, 1, 0, 256
    images = {}
    for code in CHARSET:
        if code not in glyphs:
            continue
        img = glyph_image(glyphs[code], args.outline)
        if x + img.width + 1 > page_w:
            x, y, row_h = 1, y + row_h + 1, 0
        cells.append((code, x, y, img))
        images[code] = img
        x += img.width + 1
        row_h = max(row_h, img.height)
    page_h = 1
    while page_h < y + row_h + 1:
        page_h *= 2
    page = Image.new("RGBA", (page_w, page_h), (0, 0, 0, 0))
    out_dir = os.path.dirname(args.out) or "."
    base = os.path.basename(args.out)
    lines = [
        f'info face="{args.face}" size={FONT_SIZE} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=0 aa=1 padding=0,0,0,0 spacing=1,1 outline=0',
        f"common lineHeight={line_height + 1} base={ascent + pad} scaleW={page_w} scaleH={page_h} pages=1 packed=0",
        f'page id=0 file="{base}.png"',
        f"chars count={len(cells)}",
    ]
    for code, cx, cy, img in cells:
        page.paste(img, (cx, cy))
        w, h, xoff, yoff = glyphs[code]["bbx"]
        yoffset = ascent - (h + yoff)
        lines.append(
            f"char id={code} x={cx} y={cy} width={img.width} height={img.height} "
            f"xoffset={xoff} yoffset={yoffset} xadvance={glyphs[code]['width'] + pad} page=0 chnl=15"
        )
    page.save(os.path.join(out_dir, base + ".png"))
    with open(os.path.join(out_dir, base + ".fnt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{args.out}.fnt: {len(cells)} Glyphen, Zeilenhöhe {line_height + 1}px")


if __name__ == "__main__":
    main()
