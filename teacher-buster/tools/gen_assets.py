#!/usr/bin/env python3
"""Generate build/assets.inc (acme source) + preview PNGs for TEACHER BUSTER."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import art  # noqa: E402
from art import F_SOLID, F_LADDER, F_ONEWAY, F_AMMO, F_BONUS, F_LIFE  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, 'build')
os.makedirs(BUILD, exist_ok=True)

CHARSET_ADDR = 0x4000
SCREEN_ADDR = 0x4800
SPRITE_ADDR = 0x5000
LEVEL_ADDR = 0x6000

FLOOR_ROWS = [9, 16, 23]

PALETTE = ["000000", "ffffff", "813338", "75cec8", "8e3c97", "56ac4d", "2e2c9b", "edf171",
           "8e5029", "553800", "c46c71", "4a4a4a", "7b7b7b", "a9ff9f", "706deb", "b2b2b2"]

# --------------------------------------------------------------------------
# charset
# --------------------------------------------------------------------------


class CharSet:
    def __init__(self):
        self.data = [[0] * 8 for _ in range(256)]
        self.color = [1] * 256
        self.flags = [0] * 256
        self.mc = [False] * 256
        self.names = {}
        self.free = list(range(1, 32)) + [i for i in range(96, 256) if i != 127]
        self.cache = {}

    def alloc(self):
        return self.free.pop(0)

    def add_mc(self, rows, color_hint=None, flags=0, name=None):
        assert len(rows) == 8 and all(len(r) == 4 for r in rows), (name, rows)
        bts = []
        digits = set()
        for r in rows:
            b = 0
            for ch in r:
                if ch == '.':
                    v = 0
                elif ch == 'a':
                    v = 1
                elif ch == 'b':
                    v = 2
                elif ch.isdigit():
                    v = 3
                    digits.add(int(ch))
                else:
                    raise ValueError(ch)
                b = (b << 2) | v
            bts.append(b)
        assert len(digits) <= 1, (name, digits, rows)
        col = digits.pop() if digits else (color_hint if color_hint is not None else 1)
        key = (tuple(bts), col, flags)
        if key in self.cache:
            return self.cache[key]
        i = self.alloc()
        self.data[i] = bts
        self.color[i] = col | 8
        self.flags[i] = flags
        self.mc[i] = True
        self.cache[key] = i
        if name:
            self.names[name] = i
        return i

    def add_hires(self, rows, color=1, idx=None, flags=0, name=None):
        bts = [int(r.replace('#', '1').replace('.', '0'), 2) for r in rows]
        key = (tuple(bts), color, flags, 'h')
        if idx is None:
            if key in self.cache:
                return self.cache[key]
            idx = self.alloc()
            self.cache[key] = idx
        self.data[idx] = bts
        self.color[idx] = color
        self.flags[idx] = flags
        if name:
            self.names[name] = idx
        return idx

    def add_stamp(self, rows):
        h = len(rows)
        w = len(rows[0])
        assert h % 8 == 0 and w % 4 == 0, (w, h)
        assert all(len(r) == w for r in rows), [len(r) for r in rows]
        grid = []
        for cy in range(h // 8):
            line = []
            for cx in range(w // 4):
                cell = [rows[cy * 8 + y][cx * 4:cx * 4 + 4] for y in range(8)]
                if all(set(r) == {'.'} for r in cell):
                    line.append(0)
                else:
                    line.append(self.add_mc(cell))
            grid.append(line)
        return grid


def build_charset():
    cs = CharSet()
    # font in ASCII slots
    for ch in art.FONT:
        rows = []
        for r in art.glyph_rows(ch):
            rows.append(''.join('1' if c == '#' else '0' for c in r))
        # 5px glyph -> bits 6..2
        bts = [int(r + '000', 2) << 0 for r in rows]
        bts = [(int(r, 2) << 2) for r in rows] + [0]
        cs.data[ord(ch)] = bts
        cs.color[ord(ch)] = 1
    cs.add_hires(art.HEART, color=2, idx=91)
    cs.add_hires(art.SHOT, color=1, idx=92)
    cs.add_hires(art.BAR_FULL, color=5, idx=93)
    cs.add_hires(art.BAR_EMPTY, color=11 & 7, idx=94)
    cs.add_hires(art.ARROW, color=7, idx=95)
    cs.add_hires(art.BLOCK, color=0, idx=127)
    # tiles
    tiles = {}
    for name, (rows, flags) in art.TILES.items():
        tiles[name] = cs.add_mc(rows, flags=flags, name=name)
    # stamps
    stamps = {}
    for name, rows in art.STAMPS.items():
        stamps[name] = cs.add_stamp(rows)
    # logo letters (hires, 16x16)
    logo = {}
    for ch in "TEACHRBUS":
        g = art.glyph_rows(ch)
        big = [[0] * 16 for _ in range(16)]
        for ry, row in enumerate(g):
            for rx, c in enumerate(row):
                if c == '#':
                    for dy in range(2):
                        for dx in range(3):
                            big[1 + ry * 2 + dy][rx * 3 + dx] = 1
        quads = []
        for qy in range(2):
            line = []
            for qx in range(2):
                rows = []
                for y in range(8):
                    rows.append(''.join('#' if big[qy * 8 + y][qx * 8 + x] else '.' for x in range(8)))
                line.append(cs.add_hires(rows, color=7 if qy == 0 else 2))
            quads.append(line)
        logo[ch] = quads
    return cs, tiles, stamps, logo


# --------------------------------------------------------------------------
# sprites
# --------------------------------------------------------------------------
MCV = {'.': 0, 's': 1, 'c': 2, 'o': 3}


def mc_sprite(rows):
    assert len(rows) == 21, len(rows)
    out = []
    for r in rows:
        assert len(r) == 12, (len(r), r)
        bits = 0
        for ch in r:
            bits = (bits << 2) | MCV[ch]
        out += [(bits >> 16) & 255, (bits >> 8) & 255, bits & 255]
    out.append(0)
    return out


def hires_sprite(rows):
    assert len(rows) == 21
    out = []
    for r in rows:
        assert len(r) == 24, (len(r), r)
        v = int(r.replace('#', '1').replace('.', '0'), 2)
        out += [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    out.append(0)
    return out


def mirror(rows):
    return [r[::-1] for r in rows]


def pupil_frames():
    P = art
    h, hb, hh = P.PUPIL_HEAD, P.PUPIL_HEAD_BACK, P.PUPIL_HEAD_HURT
    f = []
    f.append(h + P.PUPIL_TORSO + P.PUPIL_LEGS)                      # 0 idle
    f.append(h + P.PUPIL_TORSO_RUN_A + P.PUPIL_LEGS_RUN[0])         # 1
    f.append(h + P.PUPIL_TORSO + P.PUPIL_LEGS_RUN[1])               # 2
    f.append(h + P.PUPIL_TORSO_RUN_B + P.PUPIL_LEGS_RUN[2])         # 3
    f.append(h + P.PUPIL_TORSO + P.PUPIL_LEGS_RUN[3])               # 4
    f.append(h + P.PUPIL_TORSO_UP + P.PUPIL_LEGS_JUMP)              # 5 jump
    f.append(h + P.PUPIL_TORSO_UP + P.PUPIL_LEGS_FALL)              # 6 fall
    f.append(hb + P.PUPIL_TORSO_CLIMB_A + P.PUPIL_LEGS_CLIMB_A)     # 7
    f.append(hb + P.PUPIL_TORSO_CLIMB_B + P.PUPIL_LEGS_CLIMB_B)     # 8
    f.append(h + P.PUPIL_TORSO_THROW + P.PUPIL_LEGS)                # 9 throw
    f.append(hh + P.PUPIL_TORSO_UP + P.PUPIL_LEGS_FALL)             # 10 hurt
    return f


def teacher_frames():
    P = art
    h, ha, hd = P.TEACHER_HEAD, P.TEACHER_HEAD_ANGRY, P.TEACHER_HEAD_DIZZY
    f = []
    f.append(h + P.TEACHER_TORSO + P.TEACHER_LEGS)                       # 0 idle
    for i in range(4):
        f.append(h + P.TEACHER_TORSO + P.TEACHER_LEGS_WALK[i])           # 1-4 walk
    for i in range(4):
        f.append(ha + P.TEACHER_TORSO_ARMS + P.TEACHER_LEGS_WALK[i])     # 5-8 chase
    f.append(h + P.TEACHER_TORSO_CLIMB + P.TEACHER_LEGS)                 # 9 climb A
    f.append(h + P.TEACHER_TORSO_CLIMB + P.TEACHER_LEGS_WALK[1])         # 10 climb B
    f.append(hd + P.TEACHER_TORSO_ARMS + P.TEACHER_LEGS_SIT)             # 11 stunned
    return f


def build_sprites():
    blocks = []   # list of 64-byte lists
    names = {}
    pf = pupil_frames()
    tf = teacher_frames()
    names['PUPIL'] = len(blocks)
    for fr in pf:
        blocks.append(mc_sprite(fr))
    for fr in pf:
        blocks.append(mc_sprite(mirror(fr)))
    names['TEACH'] = len(blocks)
    for fr in tf:
        blocks.append(mc_sprite(fr))
    for fr in tf:
        blocks.append(mc_sprite(mirror(fr)))
    names['BALL'] = len(blocks)
    blocks.append(hires_sprite(art.BALL_A))
    blocks.append(hires_sprite(art.BALL_B))
    names['ALERT'] = len(blocks)
    blocks.append(hires_sprite(art.ALERT))
    names['STARS'] = len(blocks)
    blocks.append(hires_sprite(art.STARS_A))
    blocks.append(hires_sprite(art.STARS_B))
    return blocks, names, len(pf), len(tf), pf, tf


# --------------------------------------------------------------------------
# levels
# --------------------------------------------------------------------------
class Level:
    def __init__(self, cs, tiles, stamps, spec):
        self.cs, self.t, self.st, self.spec = cs, tiles, stamps, spec
        self.g = [[0] * 40 for _ in range(25)]

    def put(self, col, row, tile):
        if isinstance(tile, str):
            tile = self.t[tile]
        self.g[row][col] = tile

    def stamp(self, name, col, row):
        grid = self.st[name]
        for dy, line in enumerate(grid):
            for dx, c in enumerate(line):
                if c:
                    self.g[row + dy][col + dx] = c

    def stamp_on_floor(self, name, floor, col, lift=0):
        h = len(self.st[name])
        self.stamp(name, col, FLOOR_ROWS[floor] - h - lift)

    def desk(self, floor, col, width, height=2):
        top = FLOOR_ROWS[floor] - height
        for x in range(width):
            self.put(col + x, top, 'desk_top')
        for dy in range(1, height):
            for x in range(width):
                self.put(col + x, top + dy, 'desk_l' if x == 0 else 'desk_r' if x == width - 1 else 'desk_m')

    def shelf(self, floor, col, width, rows_up):
        r = FLOOR_ROWS[floor] - rows_up
        for x in range(width):
            self.put(col + x, r, 'shelf_l' if x == 0 else 'shelf_r' if x == width - 1 else 'shelf')

    def item(self, kind, floor, col, rows_up=1):
        self.put(col, FLOOR_ROWS[floor] - rows_up, kind)

    def build(self):
        s = self.spec
        for c in range(40):
            self.put(c, 2, 'ceiling')
            self.put(c, 24, 'base_a')
        for r in range(2, 25):
            self.put(0, r, 'wall_a' if r % 2 else 'wall_b')
            self.put(39, r, 'wall_b' if r % 2 else 'wall_a')
        for f, fr in enumerate(FLOOR_ROWS):
            for c in range(1, 39):
                self.put(c, fr, 'floor_a' if c % 2 else 'floor_b')
            if f < 2:
                for c in range(1, 39):
                    self.put(c, fr + 1, 'shade')
        s['deco'](self)
        # ladders last (on top of decor)
        for k, cols in enumerate(s['ladders']):
            for c in cols:
                self.put(c, FLOOR_ROWS[k], 'ladtop')
                for r in range(FLOOR_ROWS[k] + 1, FLOOR_ROWS[k + 1]):
                    self.put(c, r, 'ladder')
        s['items'](self)
        flat = []
        for r in range(25):
            flat += self.g[r]
        return flat


def deco1(L):
    # ---- THE CLASSROOM ----
    # floor 0
    L.stamp('window', 7, 4)
    L.stamp('window', 11, 4)
    L.stamp('blackboard', 15, 4)
    L.stamp('clock', 23, 3)
    L.stamp_on_floor('door', 0, 26)
    L.stamp_on_floor('plant', 0, 36, lift=0)
    L.desk(0, 12, 3)
    L.desk(0, 30, 4)
    # floor 1
    L.stamp('window', 8, 11)
    L.stamp('window', 12, 11)
    L.stamp_on_floor('books', 1, 22)
    L.stamp('poster', 30, 12)
    L.desk(1, 17, 4)
    L.desk(1, 28, 3)
    L.desk(1, 11, 3)
    L.shelf(1, 6, 4, 5)
    # floor 2
    L.stamp('window', 6, 18)
    L.stamp('window', 24, 18)
    L.stamp('clock', 29, 18)
    L.stamp_on_floor('door', 2, 34)
    L.stamp_on_floor('plant', 2, 2)
    L.desk(2, 9, 4)
    L.desk(2, 16, 3)
    L.desk(2, 21, 3)
    L.desk(2, 25, 3)
    L.shelf(2, 28, 4, 5)


def items1(L):
    L.item('ammo', 0, 9)
    L.item('apple', 0, 31, 3)
    L.item('ammo', 0, 22)
    L.item('ammo', 1, 21)
    L.item('apple', 1, 18, 3)
    L.item('apple', 1, 8, 6)
    L.item('ammo', 1, 37)
    L.item('ammo', 2, 12 - 5)
    L.item('apple', 2, 10, 3)
    L.item('heart', 2, 30, 6)
    L.item('ammo', 2, 26)


def deco2(L):
    # ---- THE CORRIDOR ----
    for c in (5, 13, 23, 31):
        L.stamp('lockers', c, 4)
    L.stamp_on_floor('door', 0, 17)
    L.stamp('clock', 36, 3)
    L.stamp('poster', 9, 3)
    L.desk(0, 27, 3)
    L.stamp_on_floor('plant', 0, 21)
    L.stamp('window', 6, 11)
    L.stamp('window', 14, 11)
    L.stamp('lockers', 22, 11)
    L.stamp('lockers', 26, 11)
    L.stamp_on_floor('door', 1, 33)
    L.desk(1, 9, 3, 3)
    L.desk(1, 17, 3)
    L.desk(1, 26, 3)
    L.shelf(1, 30, 4, 5)
    L.stamp('lockers', 3, 18)
    L.stamp('lockers', 7, 18)
    L.stamp_on_floor('door', 2, 14)
    L.stamp('poster', 22, 18)
    L.stamp('clock', 28, 17)
    L.desk(2, 17, 3)
    L.desk(2, 31, 3)
    L.shelf(2, 21, 4, 5)


def items2(L):
    L.item('ammo', 0, 10)
    L.item('ammo', 0, 34)
    L.item('apple', 0, 28, 3)
    L.item('ammo', 1, 12)
    L.item('apple', 1, 10, 4)
    L.item('apple', 1, 32, 6)
    L.item('ammo', 1, 24)
    L.item('ammo', 2, 8)
    L.item('apple', 2, 18, 3)
    L.item('heart', 2, 23, 6)
    L.item('ammo', 2, 36)


def deco3(L):
    # ---- THE GYM ----
    for c in (3, 5, 33, 35):
        L.stamp_on_floor('wallbars', 0, c)
    L.stamp('banner', 14, 3)
    L.stamp('banner', 22, 3)
    L.stamp('hoop', 18, 4)
    L.stamp('window', 9, 4)
    L.stamp('window', 28, 4)
    L.desk(0, 12, 3)
    L.desk(0, 25, 3)
    for c in (4, 6, 30, 34):
        L.stamp_on_floor('wallbars', 1, c)
    L.stamp('clock', 19, 11)
    L.stamp('banner', 11, 10)
    L.stamp('banner', 25, 10)
    L.desk(1, 13, 3, 3)
    L.desk(1, 23, 3, 3)
    L.shelf(1, 17, 4, 5)
    for c in (2, 36):
        L.stamp_on_floor('wallbars', 2, c)
    L.stamp('window', 9, 18)
    L.stamp('window', 29, 18)
    L.stamp('hoop', 19, 18)
    L.desk(2, 14, 3)
    L.desk(2, 24, 3)
    L.desk(2, 11, 3)
    L.desk(2, 29, 3)
    L.shelf(2, 6, 4, 5)
    L.shelf(2, 31, 4, 5)


def items3(L):
    L.item('ammo', 0, 13)
    L.item('apple', 0, 26, 3)
    L.item('ammo', 0, 21)
    L.item('ammo', 1, 14)
    L.item('apple', 1, 18, 6)
    L.item('ammo', 1, 24)
    L.item('apple', 1, 37)
    L.item('ammo', 2, 8)
    L.item('ammo', 2, 19)
    L.item('heart', 2, 32, 6)
    L.item('apple', 2, 25, 3)


def deco4(L):
    # ---- THE STAFF ROOM ----
    L.stamp('books', 3, 6)
    L.stamp('books', 8, 6)
    L.stamp('window', 14, 4)
    L.stamp('window', 18, 4)
    L.stamp('clock', 23, 3)
    L.stamp('poster', 30, 4)
    L.desk(0, 24, 4)
    L.stamp_on_floor('plant', 0, 36)
    L.stamp_on_floor('door', 1, 3)
    L.stamp('window', 24, 11)
    L.stamp('window', 28, 11)
    L.desk(1, 18, 3)
    L.desk(1, 12, 3)
    L.desk(1, 33, 3, 3)
    L.shelf(1, 8, 3, 5)
    L.stamp_on_floor('books', 2, 3)
    L.stamp_on_floor('books', 2, 8)
    L.stamp('window', 20, 18)
    L.stamp('clock', 25, 18)
    L.stamp_on_floor('door', 2, 33)
    L.desk(2, 12, 4)
    L.desk(2, 27, 3)
    L.shelf(2, 17, 3, 5)


def items4(L):
    L.item('ammo', 0, 10)
    L.item('ammo', 0, 20)
    L.item('apple', 0, 25, 3)
    L.item('ammo', 1, 13)
    L.item('apple', 1, 9, 6)
    L.item('apple', 1, 19, 3)
    L.item('ammo', 1, 30)
    L.item('ammo', 2, 6)
    L.item('ammo', 2, 31)
    L.item('heart', 2, 18, 6)
    L.item('apple', 2, 13, 3)


# ladders: list per connection of column lists (max 2)
LEVELS = [
    dict(name="THE CLASSROOM", pal=(13, 5, 9), ladders=[[4, 34], [14, 32]], deco=deco1, items=items1,
         player=(20, 2), teachers=[(24, 0, 1, 3)], pspd=12, cspd=19),
    dict(name="THE CORRIDOR", pal=(14, 6, 8), ladders=[[3, 36], [20, 35]], deco=deco2, items=items2,
         player=(8, 2), teachers=[(20, 1, 0, 4)], pspd=13, cspd=21),
    dict(name="THE GYM", pal=(15, 12, 8), ladders=[[2, 21, 37], [10, 28]], deco=deco3, items=items3,
         player=(21, 1), teachers=[(8, 0, 1, 3), (32, 2, 0, 3)], pspd=13, cspd=21),
    dict(name="THE STAFF ROOM", pal=(4, 6, 14), ladders=[[2, 37], [16, 22]], deco=deco4, items=items4,
         player=(4, 0), teachers=[(30, 1, 0, 4), (14, 2, 1, 4)], pspd=14, cspd=23),
]

# --------------------------------------------------------------------------
# music
# --------------------------------------------------------------------------
NOTE_BASE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    n = NOTE_BASE[name[0]]
    i = 1
    if name[i] == '#':
        n += 1
        i += 1
    octave = int(name[i:])
    return 12 * (octave + 1) + n


def note_num(name):
    if name in ('.', '-'):
        return {'.': 0, '-': 255}[name]
    return midi(name) - 11  # C1 (midi 24) -> 13


def sid_freq(num):
    m = num + 11
    hz = 440.0 * 2 ** ((m - 69) / 12.0)
    return min(65535, int(round(hz * 16777216 / 985248.0)))


def song():
    lead = []
    bass = []
    drum = []
    # bars: (root midi name for bass, lead tokens)
    bars = [
        ('A2', "E5 . E5 . C5 . E5 . A5 . . G5 . E5 . ."),
        ('F2', "F5 . F5 . A5 . C6 . A5 . F5 . E5 . D5 ."),
        ('C3', "G5 . G5 . E5 . G5 . C6 . . B5 . G5 . ."),
        ('G2', "D5 . D5 . B4 . D5 . G5 . F5 . E5 . D5 ."),
        ('A2', "E5 . E5 . C5 . E5 . A5 . . C6 . B5 . A5"),
        ('F2', "A5 . A5 . F5 . A5 . C6 . A5 . F5 . . ."),
        ('G2', "B5 . B5 . G5 . B5 . D6 . . C6 . B5 . G5"),
        ('E2', "E5 . G#4 . B4 . E5 . G#5 . . E5 . B4 . ."),
    ]
    for root, toks in bars:
        t = toks.split()
        assert len(t) == 16, (root, len(t))
        lead += [note_num(x) for x in t]
        r = midi(root)
        pat = [r, 0, r + 12, 0, r, 0, r + 12, 0, r, 0, r + 12, 0, r + 7, 0, r + 12, 0]
        bass += [(p - 11) if p else 0 for p in pat]
        drum += [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 2]
    return lead, bass, drum


# --------------------------------------------------------------------------
# output
# --------------------------------------------------------------------------
def fmt_bytes(label, data, per=16):
    lines = [f"{label}:"] if label else []
    for i in range(0, len(data), per):
        lines.append(" !byte " + ",".join(str(b) for b in data[i:i + per]))
    return "\n".join(lines)


def main():
    cs, tiles, stamps, logo = build_charset()
    blocks, sprnames, npf, ntf, pf, tf = build_sprites()
    out = []
    w = out.append

    w("; generated by tools/gen_assets.py - do not edit")
    w(f"LEVEL_ADDR = ${LEVEL_ADDR:04x}")
    w(f"CHARSET = ${CHARSET_ADDR:04x}")
    w(f"SCREEN = ${SCREEN_ADDR:04x}")
    w(f"SPRITES = ${SPRITE_ADDR:04x}")
    base = (SPRITE_ADDR - 0x4000) // 64
    w(f"SPR_PUPIL = {base + sprnames['PUPIL']}")
    w(f"SPR_PUPIL_L = {base + sprnames['PUPIL'] + npf}")
    w(f"SPR_TEACH = {base + sprnames['TEACH']}")
    w(f"SPR_TEACH_L = {base + sprnames['TEACH'] + ntf}")
    w(f"SPR_BALL = {base + sprnames['BALL']}")
    w(f"SPR_ALERT = {base + sprnames['ALERT']}")
    w(f"SPR_STARS = {base + sprnames['STARS']}")
    w(f"NPF = {npf}")
    w(f"NTF = {ntf}")
    w(f"NLEVELS = {len(LEVELS)}")
    w(f"CH_BLOCK = 127")
    w(f"CH_HEART = 91")
    w(f"CH_SHOT = 92")
    w(f"CH_BARFULL = 93")
    w(f"CH_BAREMPTY = 94")
    w(f"CH_ARROW = 95")
    w(f"CH_FLOOR_A = {tiles['floor_a']}")
    w(f"CH_FLOOR_B = {tiles['floor_b']}")
    w(f"F_SOLID = {F_SOLID}")
    w(f"F_LADDER = {F_LADDER}")
    w(f"F_ONEWAY = {F_ONEWAY}")
    w(f"F_AMMO = {F_AMMO}")
    w(f"F_BONUS = {F_BONUS}")
    w(f"F_LIFE = {F_LIFE}")
    for r in range(3):
        w(f"FLOOR{r} = {FLOOR_ROWS[r] * 8}")

    # charset
    w(f"* = CHARSET")
    flat = []
    for i in range(256):
        flat += cs.data[i]
    w(fmt_bytes("charset", flat, 8))
    # sprites
    w("* = SPRITES")
    flat = []
    for b in blocks:
        flat += b
    w(fmt_bytes("sprite_data", flat, 21))
    # char tables + levels
    w(f"* = LEVEL_ADDR")
    w(fmt_bytes("charflags", cs.flags, 16))
    w(fmt_bytes("charcolor", cs.color, 16))

    # logo layout (two lines of big letters) as rows of char indices
    def logo_rows(text, tag):
        rows = []
        for qy in range(2):
            row = []
            for chh in text:
                if chh == ' ':
                    row += [0, 0]
                else:
                    row += logo[chh][qy]
            rows.append(row)
        return rows

    l1 = logo_rows("TEACHER", 'a')
    l2 = logo_rows("BUSTER", 'b')
    w("logo1_top:")
    w(fmt_bytes("", l1[0]))
    w("logo1_bot:")
    w(fmt_bytes("", l1[1]))
    w("logo2_top:")
    w(fmt_bytes("", l2[0]))
    w("logo2_bot:")
    w(fmt_bytes("", l2[1]))
    w(f"LOGO1_LEN = {len(l1[0])}")
    w(f"LOGO2_LEN = {len(l2[0])}")

    # levels
    screens = []
    for spec in LEVELS:
        L = Level(cs, tiles, stamps, spec)
        screens.append(L.build())
    for i, scr in enumerate(screens):
        w(fmt_bytes(f"level{i}_screen", scr, 40))
    w("lv_scr_lo:\n !byte " + ",".join(f"<level{i}_screen" for i in range(len(LEVELS))))
    w("lv_scr_hi:\n !byte " + ",".join(f">level{i}_screen" for i in range(len(LEVELS))))
    w(fmt_bytes("lv_bg", [s['pal'][0] for s in LEVELS]))
    w(fmt_bytes("lv_c1", [s['pal'][1] for s in LEVELS]))
    w(fmt_bytes("lv_c2", [s['pal'][2] for s in LEVELS]))
    w(fmt_bytes("lv_pcol", [s['player'][0] * 8 // 8 for s in LEVELS]))
    w(fmt_bytes("lv_pfloor", [s['player'][1] for s in LEVELS]))
    w(fmt_bytes("lv_nteach", [len(s['teachers']) for s in LEVELS]))
    for k in range(2):
        t = [s['teachers'][k] if k < len(s['teachers']) else (0, 0, 0, 0) for s in LEVELS]
        w(fmt_bytes(f"lv_tcol{k}", [x[0] for x in t]))
        w(fmt_bytes(f"lv_tfloor{k}", [x[1] for x in t]))
        w(fmt_bytes(f"lv_tdir{k}", [x[2] for x in t]))
        w(fmt_bytes(f"lv_thits{k}", [x[3] for x in t]))
    w(fmt_bytes("lv_pspd", [s['pspd'] for s in LEVELS]))
    w(fmt_bytes("lv_cspd", [s['cspd'] for s in LEVELS]))
    # ladder columns: per level 2 connections x 3 columns (255 = none)
    lad = []
    for s in LEVELS:
        for k in range(2):
            cols = list(s['ladders'][k]) + [255] * 3
            lad += [c if c != 255 else 255 for c in cols[:3]]
    w(fmt_bytes("lv_lad", lad, 6))
    # level names as strings (0 terminated)
    for i, s in enumerate(LEVELS):
        w(f"level{i}_name: !text \"{s['name']}\", 0")
    w("lv_name_lo:\n !byte " + ",".join(f"<level{i}_name" for i in range(len(LEVELS))))
    w("lv_name_hi:\n !byte " + ",".join(f">level{i}_name" for i in range(len(LEVELS))))

    # music
    lead, bass, drum = song()
    w(f"SONG_LEN = {len(lead)}")
    w(fmt_bytes("song_lead", lead, 16))
    w(fmt_bytes("song_bass", bass, 16))
    w(fmt_bytes("song_drum", drum, 16))
    nmax = 96
    fl = [sid_freq(n) & 255 for n in range(nmax)]
    fh = [sid_freq(n) >> 8 for n in range(nmax)]
    w(fmt_bytes("freq_lo", fl, 16))
    w(fmt_bytes("freq_hi", fh, 16))

    with open(os.path.join(BUILD, 'assets.inc'), 'w') as f:
        f.write("\n".join(out) + "\n")

    # char count info
    used = 256 - len(cs.free)
    print(f"chars used: {used}, free: {len(cs.free)}; sprite blocks: {len(blocks)}; "
          f"level data end ~ {LEVEL_ADDR + 512 + 1000 * len(LEVELS):#x}")

    # previews
    try:
        import preview
        preview.render_all(cs, blocks, screens, LEVELS, pf, tf, BUILD, PALETTE)
    except ImportError as e:
        print("no preview:", e)


if __name__ == '__main__':
    main()
