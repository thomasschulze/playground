"""Pixel art definitions for TEACHER BUSTER (charset tiles, stamps, sprites, font).

Multicolour char / stamp pixel legend (4 px wide per char cell, each px = 2 hw px):
    .  background ($D021)        a  $D022 colour        b  $D023 colour
    0-7  cell colour (colour RAM, bit pattern 11)
Multicolour sprite legend (12 px wide):
    .  transparent   s  $D025 (skin)   c  sprite colour   o  $D026 (outline)
"""

# --------------------------------------------------------------------------
# 5x7 font, '#' = pixel
# --------------------------------------------------------------------------
FONT = {
    'A': ".###. #...# #...# ##### #...# #...# #...#",
    'B': "####. #...# #...# ####. #...# #...# ####.",
    'C': ".###. #...# #.... #.... #.... #...# .###.",
    'D': "####. #...# #...# #...# #...# #...# ####.",
    'E': "##### #.... #.... ####. #.... #.... #####",
    'F': "##### #.... #.... ####. #.... #.... #....",
    'G': ".###. #...# #.... #.### #...# #...# .###.",
    'H': "#...# #...# #...# ##### #...# #...# #...#",
    'I': ".###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.",
    'J': "..### ...#. ...#. ...#. ...#. #..#. .##..",
    'K': "#...# #..#. #.#.. ##... #.#.. #..#. #...#",
    'L': "#.... #.... #.... #.... #.... #.... #####",
    'M': "#...# ##.## #.#.# #.#.# #...# #...# #...#",
    'N': "#...# ##..# #.#.# #..## #...# #...# #...#",
    'O': ".###. #...# #...# #...# #...# #...# .###.",
    'P': "####. #...# #...# ####. #.... #.... #....",
    'Q': ".###. #...# #...# #...# #.#.# #..#. .##.#",
    'R': "####. #...# #...# ####. #.#.. #..#. #...#",
    'S': ".#### #.... #.... .###. ....# ....# ####.",
    'T': "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
    'U': "#...# #...# #...# #...# #...# #...# .###.",
    'V': "#...# #...# #...# #...# #...# .#.#. ..#..",
    'W': "#...# #...# #...# #.#.# #.#.# ##.## #...#",
    'X': "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
    'Y': "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
    'Z': "##### ....# ...#. ..#.. .#... #.... #####",
    '0': ".###. #...# #..## #.#.# ##..# #...# .###.",
    '1': "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.",
    '2': ".###. #...# ....# ...#. ..#.. .#... #####",
    '3': ".###. #...# ....# ..##. ....# #...# .###.",
    '4': "...#. ..##. .#.#. #..#. ##### ...#. ...#.",
    '5': "##### #.... ####. ....# ....# #...# .###.",
    '6': "..##. .#... #.... ####. #...# #...# .###.",
    '7': "##### ....# ...#. ..#.. .#... .#... .#...",
    '8': ".###. #...# #...# .###. #...# #...# .###.",
    '9': ".###. #...# #...# .#### ....# ...#. .##..",
    '.': "..... ..... ..... ..... ..... .##.. .##..",
    ',': "..... ..... ..... ..... .##.. ..#.. .#...",
    '!': "..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..",
    ':': "..... .##.. .##.. ..... .##.. .##.. .....",
    '-': "..... ..... ..... .###. ..... ..... .....",
    '/': "....# ....# ...#. ..#.. .#... #.... #....",
    '?': ".###. #...# ....# ...#. ..#.. ..... ..#..",
    "'": "..#.. ..#.. .#... ..... ..... ..... .....",
    '+': "..... ..#.. ..#.. ##### ..#.. ..#.. .....",
    '=': "..... ..... ##### ..... ##### ..... .....",
    '*': "..... #.#.# .###. ##### .###. #.#.# .....",
    '>': "#.... .#... ..#.. ...#. ..#.. .#... #....",
    '<': "....# ...#. ..#.. .#... ..#.. ...#. ....#",
    '(': "...#. ..#.. .#... .#... .#... ..#.. ...#.",
    ')': ".#... ..#.. ...#. ...#. ...#. ..#.. .#...",
}

# hires 8x8 special glyphs mapped to ASCII slots 91..95
HEART = ["........", ".##..##.", "########", "########", ".######.", "..####..", "...##...", "........"]
SHOT = ["........", "..####..", ".######.", ".######.", ".######.", "..####..", "........", "........"]
BAR_FULL = ["........", ".######.", "########", "########", "########", "########", ".######.", "........"]
BAR_EMPTY = ["........", ".######.", "##....##", "##....##", "##....##", "##....##", ".######.", "........"]
ARROW = ["........", "..#.....", "..##....", "..###...", "..##....", "..#.....", "........", "........"]


def glyph_rows(ch):
    return [r for r in FONT[ch].split()]


# --------------------------------------------------------------------------
# Tiles (single chars, 4x8 multicolour or 8x8 hires). name -> (rows, flags)
# --------------------------------------------------------------------------
F_SOLID, F_LADDER, F_ONEWAY, F_AMMO, F_BONUS, F_LIFE = 1, 2, 4, 8, 16, 32

TILES = {
    'floor_a': (["7777", "bbbb", "bbab", "bbbb", "aaaa", "aaaa", "aaaa", "aaaa"], F_SOLID),
    'floor_b': (["7777", "bbbb", "babb", "bbbb", "aaaa", "aaaa", "aaaa", "aaaa"], F_SOLID),
    'ceiling': (["aaaa", "aaaa", "bbbb", "bbbb", "aaaa", "aaaa", "....", "...."], F_SOLID),
    'wall_a': (["bbba", "bbba", "aaaa", "abbb", "abbb", "aaaa", "bbba", "bbba"], F_SOLID),
    'wall_b': (["abbb", "abbb", "aaaa", "bbba", "bbba", "aaaa", "abbb", "abbb"], F_SOLID),
    'base_a': (["aaaa", "abab", "aaaa", "baba", "aaaa", "abab", "aaaa", "baba"], F_SOLID),
    'shade': (["aaaa", "aaaa", "a.a.", ".a.a", "....", "....", "....", "...."], 0),
    'ladder': (["b..b", "b11b", "b..b", "b..b", "b..b", "b11b", "b..b", "b..b"], F_LADDER),
    'ladtop': (["1111", "bbbb", "b..b", "b11b", "b..b", "b..b", "b..b", "b11b"], F_LADDER | F_ONEWAY),
    'desk_top': (["7777", "bbbb", "aaaa", "....", "....", "....", "....", "...."], F_ONEWAY),
    'desk_l': (["aaaa", "abbb", "abbb", "abbb", "ab..", "ab..", "ab..", "ab.."], F_SOLID),
    'desk_m': (["aaaa", "bbbb", "b1bb", "bbbb", "....", "....", "....", "...."], F_SOLID),
    'desk_r': (["aaaa", "bbba", "bbba", "bbba", "..ba", "..ba", "..ba", "..ba"], F_SOLID),
    'shelf': (["bbbb", "aaaa", "....", "....", "....", "....", "....", "...."], F_ONEWAY),
    'shelf_l': (["bbbb", "aaaa", "ba..", "....", "....", "....", "....", "...."], F_ONEWAY),
    'shelf_r': (["bbbb", "aaaa", "..ab", "....", "....", "....", "....", "...."], F_ONEWAY),
    'ammo': (["....", "....", "....", ".11.", "1111", "11a1", "1111", ".11."], F_AMMO),
    'apple': (["..a.", "..a.", ".22.", "2222", "2222", "2222", ".22.", "...."], F_BONUS),
    'heart': (["....", "....", "2.2.", "2222", "2222", ".22.", "..2.", "...."], F_LIFE),
    'block': (["33333333"], 0),  # placeholder, replaced by hires block below
}
del TILES['block']

# hires solid block for banners (colour from cell)
BLOCK = ["########"] * 8

# --------------------------------------------------------------------------
# Stamps: big multicolour bitmaps; sliced into chars.
# --------------------------------------------------------------------------


def _window():
    return (['bbbbbbbb'] + ['b33bb33b'] * 10 + ['bbbbbbbb'] + ['b33bb33b'] * 10 +
            ['bbbbbbbb', 'aaaaaaaa'])


def _blackboard():
    rows = ['b' * 24]
    scribbles = [
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aa111aa1a1aaaa1111aaaa" + "b",
        "b" + "aaa1aaa1a1aaaa1aaaaaaa" + "b",
        "b" + "aaa1aaaa1aaaaa111aaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "a1a1a1aaa1111aaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aa11111111aaa1aa1aaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaa1a1aa11aaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aa1111aaaa11a1aaa1aaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
        "b" + "aaaaaaaaaaaaaaaaaaaaaa" + "b",
    ]
    rows += scribbles
    rows += ['b' * 24]
    rows += ['b' * 6 + '7' * 12 + 'b' * 6]  # chalk tray (cell colour yellow)
    rows += ['a' * 24]
    rows += ['.' * 24]
    assert len(rows) == 24, len(rows)
    return rows


def _door():
    rows = ['b' * 12, 'b' * 12]
    for i in range(13):
        rows.append('bbaaaaaaaabb')
    rows += ['b' * 12, 'b' * 12]
    for i in range(12):
        rows.append('bbaaaaaaaabb')
    rows += ['b' * 12, 'b' * 12, 'aaaaaaaaaaaa']
    # doorknob (yellow cell colour in the right-hand char)
    rows[10] = 'bbaaaaaaa77b'
    rows[11] = 'bbaaaaaaa77b'
    assert len(rows) == 32, len(rows)
    return rows


def _clock():
    return ["..bbbb..",
            ".b1111b.",
            "b11a111b",
            "b11a111b",
            "b11aaa1b",
            "b111111b",
            ".b1111b.",
            "..bbbb.."]


def _lockers():
    rows = ['00000000']
    for i in range(1, 23):
        if i in (3, 5, 7):
            rows.append('0abbbba0')
        elif i == 14:
            rows.append('0aabbaa0')
        else:
            rows.append('0aaaaaa0')
    rows.append('00000000')
    # centre divider between the two lockers
    rows = [r if k in (0, 23) else r[:3] + '0' + r[4:] for k, r in enumerate(rows)]
    return rows


def _shelf_books():
    cols = [[2, 6, 7], [5, 2, 6], [6, 7, 5], [7, 5, 2]]
    rows = []
    for shelf in range(3):
        for r in range(8):
            line = ''
            for c in cols:
                col = str(c[shelf])
                if r == 0:
                    line += 'bbbb'
                elif r < 8:
                    line += col + 'a' + col + col if r > 1 else col + col + col + 'a'
            rows.append(line)
        rows[-1] = 'bbbb' * len(cols)
    return rows


def _plant():
    return ["5.5.", ".55.", "55.5", ".55.", "5.5.", ".5..", "..5.", "..5.",
            "abba", "bbbb", "abba", "aaaa", "....", "....", "....", "...."][:16]


def _wallbars():
    rows = []
    for r in range(24):
        rows.append('bbbb' if r % 4 == 0 else 'b..b')
    return rows


def _poster():
    rows = ['bbbbbbbb',
            'b222222b', 'b22aa22b', 'b2aaaa2b', 'b22aa22b', 'b222222b', 'b2a22a2b', 'b222222b',
            'bbbbbbbb',
            'b111111b', 'b1aaaa1b', 'b111111b', 'b1aaa11b', 'b111111b', 'b1aa111b', 'bbbbbbbb']
    return rows


def _hoop():
    return ["bbbbbbbb", "b111111b", "b1aaaa1b", "b1a11a1b", "b1aaaa1b", "b111111b", "bbbbbbbb", "........",
            "..2222..", ".2....2.", "..2222..", "..a..a..", "...aa...", "........", "........", "........"]


def _banner():
    rows = []
    for r in range(16):
        if r < 12:
            rows.append('bbbbbbbb' if r % 4 == 0 else 'b222222b')
        elif r < 14:
            rows.append('.222222.')
        elif r < 15:
            rows.append('..2222..')
        else:
            rows.append('...22...')
    return rows


STAMPS = {
    'window': _window(),
    'blackboard': _blackboard(),
    'door': _door(),
    'clock': _clock(),
    'lockers': _lockers(),
    'books': _shelf_books(),
    'plant': _plant(),
    'wallbars': _wallbars(),
    'poster': _poster(),
    'hoop': _hoop(),
    'banner': _banner(),
}

# --------------------------------------------------------------------------
# Sprites: 12 px wide multicolour, 21 rows. 'o'=outline/hair/shoes 's'=skin 'c'=clothes
# --------------------------------------------------------------------------
PUPIL_HEAD = [
    "...oooooo...",
    "..oooooooo..",
    "..ooosssso..",
    "..oosssssss.",
    "..ossssosss.",
    "..ossssssss.",
    "...sssooss..",
    "....ssss....",
    "....oooo....",
]
PUPIL_HEAD_BACK = [
    "...oooooo...",
    "..oooooooo..",
    ".oooooooooo.",
    ".sooooooooos",
    ".sooooooooos",
    "..oooooooo..",
    "..oooooooo..",
    "....oooo....",
    "....oooo....",
]
PUPIL_HEAD_HURT = [
    "o..oooooo..o",
    ".oooooooooo.",
    "..ooosssso..",
    "..oossssoss.",
    "..osossosss.",
    "..ossssssss.",
    "...ssooooss.",
    "....sooos...",
    "....oooo....",
]
# torsos: 6 rows (rows 9..14)
PUPIL_TORSO = [
    "..occcccco..",
    ".osccccccso.",
    ".osccccccso.",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_RUN_A = [
    "..occcccco..",
    "..occccccsso",
    "..occccccsso",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_RUN_B = [
    "..occcccco..",
    ".ssccccccco.",
    ".ssccccccco.",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_UP = [
    "so.occcco.os",
    "so.occcco.os",
    ".occccccco..",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_THROW = [
    "..occcccco..",
    "..occccccsss",
    "..occccccsss",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_CLIMB_A = [
    "so.occcco...",
    "so.occcco.os",
    ".occcccco.os",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
PUPIL_TORSO_CLIMB_B = [
    "...occcco.os",
    "so.occcco.os",
    "so.occccco..",
    "..occcccco..",
    "...cccccc...",
    "...oooooo...",
]
# legs: 6 rows (rows 15..20)
PUPIL_LEGS = [
    "...cccccc...",
    "...cc..cc...",
    "...ss..ss...",
    "...ss..ss...",
    "...ss..ss...",
    "..ooo..ooo..",
]
PUPIL_LEGS_RUN = [
    [
        "...cccccc...",
        "..ccc..cc...",
        "..ss....ss..",
        ".ss......ss.",
        ".ss.....ss..",
        ".ooo....ooo.",
    ],
    [
        "...cccccc...",
        "....cccc....",
        "....ssss....",
        "....ss.ss...",
        "....ss.ss...",
        "...ooo.ooo..",
    ],
    [
        "...cccccc...",
        "...ccc.cc...",
        "..ss....ss..",
        "..ss.....ss.",
        ".ss......ss.",
        ".ooo....ooo.",
    ],
    [
        "...cccccc...",
        "....cccc....",
        "....ssss....",
        "...ss.ss....",
        "...ss.ss....",
        "..ooo.ooo...",
    ],
]
PUPIL_LEGS_JUMP = [
    "...cccccc...",
    "..ccc..ccc..",
    "..ss.....ss.",
    "..sss...ss..",
    "...ooo.ooo..",
    "............",
]
PUPIL_LEGS_FALL = [
    "...cccccc...",
    "..ccc..ccc..",
    ".ss......ss.",
    ".ss......ss.",
    ".oo......oo.",
    "............",
]
PUPIL_LEGS_CLIMB_A = [
    "...cccccc...",
    "...cc..cc...",
    "...ss...ss..",
    "...ss..ss...",
    "...ss..ooo..",
    "..ooo.......",
]
PUPIL_LEGS_CLIMB_B = [
    "...cccccc...",
    "...cc..cc...",
    "..ss...ss...",
    "...ss..ss...",
    "..ooo..ss...",
    ".......ooo..",
]

TEACHER_HEAD = [
    "....oooo....",
    "...osssso...",
    "..ossssssso.",
    "..osooosooso",
    "..osssssssso",
    "..osssssssoo",
    "...sooooss..",
    "....ssss....",
    "....oooo....",
]
TEACHER_HEAD_ANGRY = [
    "..o.oooo.o..",
    "...osssso...",
    "..ooosooooo.",
    "..osooosooso",
    "..osssssssso",
    "..osssssssoo",
    "...soooooss.",
    "....sooos...",
    "....oooo....",
]
TEACHER_HEAD_DIZZY = [
    "....oooo....",
    "...osssso...",
    "..ossssssso.",
    "..osxoosxoso".replace('x', 's'),
    "..osssssssso",
    "..ossssssoo.",
    "...ssooosss.",
    "....ssss....",
    "....oooo....",
]
TEACHER_TORSO = [
    ".occcccccco.",
    "occcccoccccs",
    "oscccoccccss",
    "oscccoccccs.",
    ".occcoccccoo",
    "..cccoccc...",
]
TEACHER_TORSO_ARMS = [
    "soccccccccos",
    "socccocccoss",
    "so.cccocc...",
    "...cccocc...",
    "..cccoccc...",
    "..ooooooo...",
]
TEACHER_TORSO_CLIMB = [
    "so.occcco.os",
    "so.occocco.s",
    "..occcoccco.",
    "..occcoccco.",
    "..cccoccc...",
    "..oooooooo..",
]
TEACHER_LEGS = [
    "..oooooooo..",
    "..ooo..ooo..",
    "..ooo..ooo..",
    "..ooo..ooo..",
    "..ooo..ooo..",
    ".oooo..oooo.",
]
TEACHER_LEGS_WALK = [
    [
        "..oooooooo..",
        "..ooo..oooo.",
        ".ooo....ooo.",
        ".ooo....ooo.",
        ".oo......oo.",
        "ooo......ooo",
    ],
    [
        "...oooooo...",
        "...oo.ooo...",
        "...oo.ooo...",
        "...oo.ooo...",
        "...oo.ooo...",
        "..ooo.oooo..",
    ],
    [
        "..oooooooo..",
        ".oooo..ooo..",
        ".ooo....ooo.",
        ".ooo....ooo.",
        ".oo......oo.",
        ".ooo....ooo.",
    ],
    [
        "...oooooo...",
        "...ooo.oo...",
        "...ooo.oo...",
        "....oo.oo...",
        "....oo.oo...",
        "...ooo.ooo..",
    ],
]
TEACHER_LEGS_SIT = [
    "............",
    "............",
    "..oooooooooo",
    ".ooo.....ooo",
    ".oo.......oo",
    "ooo.......oo",
]

# Effects (hires sprites 24x21, '#' pixel)
def hires_rows(art, w=24, h=21):
    """pad a list of strings (using '#') to w x h"""
    out = []
    for r in art:
        out.append(r.ljust(w, '.')[:w])
    while len(out) < h:
        out.append('.' * w)
    return out


BALL_A = hires_rows([
    "", "", "", "", "", "", "", "", "",
    "........####............",
    "......########..........",
    ".....##########.........",
    ".....####.#.###.........",
    ".....###.####.#.........",
    ".....##########.........",
    "......########..........",
    "........####............",
])
BALL_B = hires_rows([
    "", "", "", "", "", "", "", "", "",
    "........####............",
    "......########..........",
    ".....###.#.####.........",
    ".....####.#.###.........",
    ".....#.#######.........",
    ".....##########.........",
    "......########..........",
    "........####............",
])
ALERT = hires_rows([
    "........####............",
    "........####............",
    "........####............",
    "........####............",
    "........####............",
    "........####............",
    "........####............",
    ".........##.............",
    "........................",
    "........####............",
    "........####............",
])
STARS_A = hires_rows([
    "........................",
    "..#.........#...........",
    ".###.......###..........",
    "..#.........#...........",
    "........................",
    "........#...............",
    ".......###..............",
    "........#...............",
])
STARS_B = hires_rows([
    "........................",
    "........#...............",
    ".......###..............",
    "........#.........#.....",
    "..................#.....",
    "..#.............###.....",
    ".###..............#.....",
    "..#...............#.....",
])
