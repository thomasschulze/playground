"""Render previews of charset, sprites and levels to PNG (needs Pillow)."""
import os
from PIL import Image


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def draw_char(img, x0, y0, data, mc, colors, scale=1):
    """colors: (bg, c1, c2, cell)"""
    px = img.load()
    for y in range(8):
        b = data[y]
        if mc:
            for x in range(4):
                v = (b >> (6 - 2 * x)) & 3
                c = colors[v]
                for sy in range(scale):
                    for sx in range(2 * scale):
                        px[x0 + x * 2 * scale + sx, y0 + y * scale + sy] = c
        else:
            for x in range(8):
                v = (b >> (7 - x)) & 1
                c = colors[3] if v else colors[0]
                for sy in range(scale):
                    for sx in range(scale):
                        px[x0 + x * scale + sx, y0 + y * scale + sy] = c


def render_screen(cs, scr, pal, P, scale=2):
    img = Image.new('RGB', (320 * scale, 200 * scale), (0, 0, 0))
    bg, c1, c2 = [rgb(P[i]) for i in pal]
    for i, ch in enumerate(scr):
        r, c = divmod(i, 40)
        if r < 2:
            continue
        col = cs.color[ch]
        mc = bool(col & 8)
        cell = rgb(P[col & 7 if mc else col & 15])
        draw_char(img, c * 8 * scale, r * 8 * scale, cs.data[ch], mc, (bg, c1, c2, cell), scale)
    return img


def sprite_image(block, mc, colors, scale=3):
    img = Image.new('RGB', (24 * scale, 21 * scale), (169, 255, 159))
    px = img.load()
    for y in range(21):
        v = (block[y * 3] << 16) | (block[y * 3 + 1] << 8) | block[y * 3 + 2]
        if mc:
            for x in range(12):
                b = (v >> (22 - 2 * x)) & 3
                if b == 0:
                    continue
                c = colors[b]
                for sy in range(scale):
                    for sx in range(2 * scale):
                        px[x * 2 * scale + sx, y * scale + sy] = c
        else:
            for x in range(24):
                if (v >> (23 - x)) & 1:
                    for sy in range(scale):
                        for sx in range(scale):
                            px[x * scale + sx, y * scale + sy] = colors[3]
    return img


def render_all(cs, blocks, screens, LEVELS, pf, tf, build, P):
    # charset sheet
    sc = 3
    sheet = Image.new('RGB', (32 * 8 * sc, 8 * 8 * sc), (30, 30, 30))
    pal = LEVELS[0]['pal']
    bg, c1, c2 = [rgb(P[i]) for i in pal]
    for i in range(256):
        col = cs.color[i]
        mc = bool(col & 8)
        cell = rgb(P[col & 7 if mc else col & 15])
        draw_char(sheet, (i % 32) * 8 * sc, (i // 32) * 8 * sc, cs.data[i], mc, (bg, c1, c2, cell), sc)
    sheet.save(os.path.join(build, 'preview_charset.png'))
    # levels
    for i, scr in enumerate(screens):
        render_screen(cs, scr, LEVELS[i]['pal'], P).save(os.path.join(build, f'preview_level{i}.png'))
    # sprites
    sk = 3
    n = len(blocks)
    cols = 12
    rows = (n + cols - 1) // cols
    sheet = Image.new('RGB', (cols * 26 * sk, rows * 23 * sk), (60, 60, 60))
    npf, ntf = len(pf), len(tf)
    for i, b in enumerate(blocks):
        if i < 2 * npf:
            colors = [None, rgb(P[10]), rgb(P[2]), rgb(P[0])]
            mc = True
        elif i < 2 * npf + 2 * ntf:
            colors = [None, rgb(P[10]), rgb(P[6]), rgb(P[0])]
            mc = True
        else:
            colors = [None, None, None, rgb(P[1])]
            mc = False
        im = sprite_image(b, mc, colors, sk)
        sheet.paste(im, ((i % cols) * 26 * sk, (i // cols) * 23 * sk))
    sheet.save(os.path.join(build, 'preview_sprites.png'))
