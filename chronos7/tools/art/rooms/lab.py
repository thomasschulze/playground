"""Labor 2026, 23:47 Uhr – Nachtszene. The tutorial room: window to the sleeping city, whiteboard, clock,
shelf, desk with monitor and lamp, toolbox, fuse box and CHRONOS-7 on its platform.

Lighting concept (Primordia-like mood): cold blue night ambient, a warm amber desk lamp pool,
a cyan monitor glow and – once the fuse is in – the machine's cyan core. All glowing pixels live on
emissive layers so they stay bright under the dark CanvasModulate.
"""
import numpy as np

from pixelkit import masks as M, shapes as S, textures as T, fx
from pixelkit.font import text, text_width
from pixelkit.room import Room
from palettes import LAB

P = LAB
POWER = "lab.power"
VP = (246, 112)          # vanishing point of the crooked one-point perspective
FLOOR_Y = 192             # back wall meets the floor (slightly tilted for the cartoon feel)
ys, xs = M.grid()


def floor_line(x):
    return FLOOR_Y + (x - 240) * -0.012


def build_room():
    room = Room("lab", P, ambient="#7c84b4")
    paint_back(room)
    paint_window(room)
    paint_wall_props(room)
    paint_machine(room)
    paint_desk(room)
    paint_front(room)
    paint_glows(room)
    add_lights(room)
    add_hotspots(room)
    return room


# ------------------------------------------------------------------------------------------------
def paint_back(room):
    bg = room.layer("bg", z=-10)
    floor_poly = [(0, floor_line(0)), (480, floor_line(480)), (480, 270), (0, 270)]
    wall = M.subtract(M.rect(0, 0, 480, 270), M.poly(floor_poly))
    # plaster wall: dark at the ceiling, faint mottling, warm spill from the desk lamp baked in
    plaster = T.fbm(28, 4, seed=3) * 0.6 + T.white(4) * 0.4
    S.gradient_v(bg, wall, P.night, 0.12, 0.5, 0, FLOOR_Y, tex=plaster, tex_amount=0.14, height=0.25)
    # wall panels / seams
    for sx in (132, 296, 404):
        bg.paint(M.intersect(M.rect(sx, 18, 1, 136), wall), P.night[1], keep_height=True)
        bg.paint(M.intersect(M.rect(sx + 1, 18, 1, 136), wall), P.night[3], keep_height=True)
    # wainscot (lower wooden panelling)
    wains = M.intersect(M.rect(0, 152, 480, 60), wall)
    S.flat(bg, wains, P.wood, 0.28, tex=T.wood(seed=11), tex_amount=0.25, height=0.35)
    bg.paint(M.rect(0, 150, 480, 2), P.wood[4], height=0.6)
    bg.paint(M.rect(0, 152, 480, 1), P.wood[1], keep_height=True)
    for px in range(0, 480, 38):
        frame = M.intersect(M.rect(px + 4, 158, 30, 28), wall)
        bg.paint(M.edge(frame, "top"), P.wood[1], keep_height=True)
        bg.paint(M.edge(frame, "left"), P.wood[1], keep_height=True)
        bg.paint(M.edge(frame, "bottom"), P.wood[4], keep_height=True)
        bg.paint(M.edge(frame, "right"), P.wood[3], keep_height=True)
        bg.bump(M.erode(frame), 0.1)
    # skirting board in the tilted floor line
    skirting = M.subtract(M.poly([(0, floor_line(0) - 5), (480, floor_line(480) - 5), (480, floor_line(480)), (0, floor_line(0))]), M.rect(0, 0, 0, 0))
    S.flat(bg, skirting, P.wood, 0.18, height=0.5)
    bg.paint(M.edge(skirting, "top"), P.wood[3], keep_height=True)
    # ceiling: dark band, a steel pipe with brackets
    bg.paint(M.rect(0, 0, 480, 9), P.night[0], height=0.1)
    bg.paint(M.rect(0, 9, 480, 1), P.night[2], keep_height=True)
    S.cable(bg, [(0, 15), (480, 13)], P.steel, width=4, value=0.35, height=0.7)
    for bx in range(30, 480, 90):
        bg.paint(M.rect(bx, 9, 2, 6), P.steel[1], height=0.6)
        bg.paint(M.rect(bx - 1, 12, 4, 6), P.steel[2], keep_height=True)
    # floor: planks converging to the vanishing point, darker far away
    floor = M.poly(floor_poly)
    dist = np.clip((ys - FLOOR_Y) / (270 - FLOOR_Y), 0, 1)
    ang = np.arctan2(xs - VP[0], np.maximum(ys - VP[1], 1))
    plank = np.floor(ang / 0.075).astype(int)
    seam = np.abs(((ang / 0.075) % 1) - 0.5) > 0.44
    pv = 0.18 + 0.32 * dist + T._hash(plank, plank * 3, 7) * 0.1
    grain = T.value_noise(3, 22, seed=9)
    bg.paint(floor, P.wood.sample(np.clip(pv + (grain - 0.5) * 0.18, 0, 1)), height=0.2)
    bg.paint(M.intersect(floor, seam.astype(np.float32)), P.wood[0], height=0.05)
    # cross joints (staggered plank ends)
    rows = np.floor(1.0 / np.maximum(ys - VP[1], 1) * 2600).astype(int)
    joint = (np.abs(np.diff(np.pad(rows, ((1, 0), (0, 0)), mode="edge"), axis=0)) > 0) & ((plank + rows) % 3 == 0)
    bg.paint(M.intersect(floor, joint.astype(np.float32)), P.wood[1], keep_height=True)
    # moonlight patch from the window on the floor + baked warm lamp pool, cyan spill under the machine
    moon = M.poly([(38, 206), (130, 204), (172, 262), (40, 268)])
    bg.tint(M.intersect(moon, floor), P.night[6], 0.28)
    bg.tint(floor, P.amber[0], fx.radial(170, 214, 120, 1.8) * 0.35)
    room.bg = bg


def paint_window(room):
    bg = room.bg
    x0, y0, x1, y1 = 18, 28, 118, 142
    inner = M.rect(x0 + 5, y0 + 5, x1 - x0 - 10, y1 - y0 - 12)
    # sky: deep blue to a dim violet city glow at the horizon
    S.gradient_v(bg, inner, P.night, 0.1, 0.62, y0, y1 - 10, height=0.0)
    bg.tint(inner, P.red[1], np.clip((ys - 90) / 50, 0, 1) * 0.25)
    # far skyline
    rng = np.random.default_rng(5)
    city = np.zeros_like(inner)
    x = x0 + 5
    while x < x1 - 5:
        bw = int(rng.integers(6, 15))
        top = int(rng.integers(92, 122))
        city = M.union(city, M.rect(x, top, bw, 140 - top))
        x += bw - int(rng.integers(0, 3))
    city = M.intersect(city, inner)
    bg.paint(city, P.night[1], height=0.0)
    near = np.zeros_like(inner)
    x = x0 + 2
    while x < x1 - 5:
        bw = int(rng.integers(10, 20))
        top = int(rng.integers(108, 128))
        near = M.union(near, M.rect(x, top, bw, 140 - top))
        x += bw + int(rng.integers(1, 4))
    near = M.intersect(near, inner)
    bg.paint(near, P.night[0], height=0.0)
    bg.paint(M.intersect(M.edge(near, "top"), inner), P.night[2], keep_height=True)
    room.city_windows = M.intersect(M.union(city, near), (T.white(31) > 0.9).astype(np.float32) * ((ys % 3) == 0) * ((xs % 2) == 0))
    # radio mast
    mast = M.union(M.line([(100, 62), (97, 124)], 1), M.line([(100, 62), (103, 124)], 1))
    for yy in range(70, 124, 6):
        mast = M.union(mast, M.line([(97.5 + (yy - 62) * 0.0, yy), (102.5, yy + 3)], 1))
    bg.paint(M.intersect(mast, inner), P.night[0], height=0.0)
    # frame + mullions (wood), deep reveal on the right/bottom
    outer = M.rect(x0, y0, x1 - x0, y1 - y0)
    frame = M.subtract(outer, inner)
    mull = M.intersect(M.union(M.rect((x0 + x1) // 2 - 2, y0, 4, y1 - y0), M.rect(x0, 82, x1 - x0, 4)), outer)
    woodtex = T.wood(seed=21, horizontal=False)
    S.flat(bg, M.union(frame, mull), P.wood, 0.42, tex=woodtex, tex_amount=0.2, height=0.7)
    fx.rim(bg, M.union(frame, mull), P.wood[5], "top")
    fx.rim(bg, M.union(frame, mull), P.wood[5], "left")
    fx.outline(bg, outer, P.wood[0])
    for pane in (M.rect(x0 + 5, y0 + 5, 43, 49), M.rect(x0 + 52, y0 + 5, 43, 49)):
        bg.paint(M.intersect(M.edge(pane, "top"), inner), P.night[0], keep_height=True)  # shadow under the frame
    # glass glints (diagonal)
    glint = M.intersect(M.union(M.line([(27, 46), (33, 38)], 1), M.line([(74, 46), (80, 38)], 1)), inner)
    bg.paint(glint, P.night[5], keep_height=True)
    # sill with a little plant
    sill = M.poly([(x0 - 6, y1), (x1 + 6, y1), (x1 + 10, y1 + 6), (x0 - 4, y1 + 6)])
    S.flat(bg, sill, P.wood, 0.55, tex=T.wood(seed=22), tex_amount=0.2, height=0.8)
    bg.paint(M.edge(sill, "top"), P.wood[6], keep_height=True)
    bg.paint(M.edge(sill, "bottom"), P.wood[0], keep_height=True)
    pot = M.poly([(30, 128), (44, 128), (42, 142), (32, 142)])
    S.flat(bg, pot, P.red, 0.45, height=0.6)
    bg.paint(M.edge(pot, "right"), P.red[0], keep_height=True)
    bg.paint(M.rect(29, 127, 16, 2), P.red[2], height=0.7)
    lv, lm = T.leaves(26, 108, 22, 20, density=0.9, size=4, seed=8)
    bg.paint(lm, P.green.sample(lv * 0.9), height=0.7)
    fx.outline(bg, lm, P.green[0], sides=("bottom", "right"))


def paint_wall_props(room):
    lay = room.layer("wall_props", z=-5)
    # ---------- whiteboard ----------
    wb = M.rect(136, 38, 92, 64)
    lay.paint(wb, P.paper.sample(0.55 + (T.fbm(30, 2, seed=2) - 0.5) * 0.3), height=0.4)
    lay.tint(wb, P.night[4], np.clip((ys - 38) / 64, 0, 1) * 0.35)
    frame = M.subtract(M.rect(134, 36, 96, 68), wb)
    lay.paint(frame, P.steel[3], height=0.6)
    fx.rim(lay, M.rect(134, 36, 96, 68), P.steel[5], "top")
    lay.paint(M.edge(M.rect(134, 36, 96, 68), "bottom"), P.steel[1], keep_height=True)
    blue, red = P.night[3], P.red[2]
    text(lay, "1 SPRUNG = 1 RESONATOR", 140, 82, blue)
    lay.paint(M.rect(140, 89, 84, 1), red, keep_height=True)
    text(lay, "3 = HEIMWEG", 152, 92, red)
    # orbit sketch: core with three resonators, arrows
    lay.paint(M.subtract(M.circle(160, 58, 11), M.circle(160, 58, 10)), blue, keep_height=True)
    lay.paint(M.circle(160, 58, 3), blue, keep_height=True)
    for a in (0.3, 2.4, 4.4):
        lay.paint(M.circle(160 + np.cos(a) * 11, 58 + np.sin(a) * 11, 1.6), red, keep_height=True)
    text(lay, "T=", 178, 44, blue)
    lay.paint(M.line([(186, 46), (196, 46), (190, 50), (200, 50)], 1), blue, keep_height=True)
    lay.paint(M.line([(178, 56), (220, 54)], 1), blue, keep_height=True)
    text(lay, "?", 214, 62, red)
    lay.paint(M.subtract(M.circle(215.5, 64.5, 6), M.circle(215.5, 64.5, 5)), red, keep_height=True)
    text(lay, "PARADOX", 180, 64, blue)
    lay.paint(M.line([(178, 70), (212, 63)], 1), red, keep_height=True)   # crossed out
    lay.paint(M.line([(182, 74), (206, 74)], 1), blue, keep_height=True)
    # marker tray
    tray = M.rect(150, 103, 62, 3)
    lay.paint(tray, P.steel[2], height=0.7)
    lay.paint(M.rect(150, 103, 62, 1), P.steel[4], keep_height=True)
    lay.paint(M.rect(160, 101, 8, 2), P.night[3], height=0.8)
    lay.paint(M.rect(172, 101, 8, 2), P.red[1], height=0.8)
    # ---------- wall clock: 23:47 ----------
    cx, cy, r = 262, 32, 13
    S.sphere(lay, cx, cy + 1, r + 1, P.brass, height=0.8, spec=False)
    face = M.circle(cx, cy, r - 2)
    lay.paint(face, P.paper.sample(0.75 - np.clip((ys - cy + r) / (2 * r), 0, 1) * 0.5), height=0.5)
    for i in range(12):
        a = i / 12 * 2 * np.pi
        lay.paint(M.rect(cx + np.sin(a) * (r - 4) - 0.5, cy - np.cos(a) * (r - 4) - 0.5, 1, 1), P.night[1], keep_height=True)
    ha = (11 + 47 / 60) / 12 * 2 * np.pi
    ma = 47 / 60 * 2 * np.pi
    lay.paint(M.line([(cx, cy), (cx + np.sin(ha) * 6, cy - np.cos(ha) * 6)], 2), P.night[0], keep_height=True)
    lay.paint(M.line([(cx, cy), (cx + np.sin(ma) * 9, cy - np.cos(ma) * 9)], 1), P.night[0], keep_height=True)
    lay.paint(M.rect(cx, cy, 1, 1), P.red[2], keep_height=True)
    lay.paint(M.line([(cx - 7, cy - 7), (cx - 3, cy - 10)], 1), P.paper[2], keep_height=True)  # glass glint
    # ---------- fuse box (open door) ----------
    bx, by, bw, bh = 248, 86, 32, 44
    box = M.rect(bx, by, bw, bh)
    S.panel(lay, bx, by, bw, bh, P.steel, value=0.42, bevel=1, height=0.6, tex=T.brushed_metal(3, False), tex_amount=0.15)
    inner = M.rect(bx + 4, by + 4, bw - 8, bh - 8)
    lay.paint(inner, P.steel[1], height=0.3)
    lay.paint(M.edge(inner, "top"), P.steel[0], keep_height=True)
    for i, fxx in enumerate((bx + 8, bx + 15, bx + 22)):
        S.cylinder_v(lay, fxx, by + 12, 5, 14, P.steel if i != 1 else P.night, light=0.25, height=0.7)
        lay.paint(M.rect(fxx, by + 11, 5, 2), P.brass[4], height=0.8)
        lay.paint(M.rect(fxx, by + 26, 5, 2), P.brass[3], height=0.8)
    lay.paint(M.rect(bx + 15, by + 16, 5, 6), P.night[0], keep_height=True)   # burnt middle fuse
    lay.paint(M.rect(bx + 16, by + 14, 2, 1), P.wood[2], keep_height=True)
    text(lay, "230V", bx + 9, by + 32, P.paper[1])
    lay.paint(M.circle(bx + bw - 7, by + 36, 2), P.red[0], height=0.8)     # status LED housing
    door = M.poly([(bx - 14, by - 2), (bx - 1, by + 1), (bx - 1, by + bh - 1), (bx - 14, by + bh + 2)])
    S.flat(lay, door, P.steel, 0.3, tex=T.brushed_metal(4, False), tex_amount=0.15, height=0.5)
    fx.rim(lay, door, P.steel[4], "left")
    lay.paint(M.edge(door, "bottom"), P.steel[0], keep_height=True)
    lay.paint(M.poly([(bx - 12, by + 8), (bx - 4, by + 10), (bx - 4, by + 20), (bx - 12, by + 18)]), P.paper[1], keep_height=True)
    lay.paint(M.poly([(bx - 9, by + 11), (bx - 7, by + 12), (bx - 8, by + 16)]), P.amber[0], keep_height=True)  # ⚡ label
    fx.drop_shadow(room.bg, M.union(box, door), M.rect(0, 0, 480, 200), dx=3, dy=3, strength=0.5)
    # conduit from the fuse box down to the floor and over to the machine
    S.cable(lay, [(bx + 26, by + bh), (bx + 26, 176), (292, 186)], P.steel, width=3, value=0.32, height=0.6)
    # ---------- shelf ----------
    sx0, sx1 = 410, 478
    for sy in (58, 98, 140):
        board = M.poly([(sx0, sy), (sx1, sy), (sx1 + 2, sy + 4), (sx0 - 2, sy + 4)])
        S.flat(lay, board, P.wood, 0.55, tex=T.wood(seed=sy), tex_amount=0.25, height=0.7)
        lay.paint(M.edge(board, "top"), P.wood[6], keep_height=True)
        lay.paint(M.rect(sx0 - 2, sy + 4, sx1 - sx0 + 4, 1), P.wood[0], keep_height=True)
        fx.drop_shadow(room.bg, board, M.rect(0, 0, 480, 200), dx=0, dy=3, strength=0.5, radius=2)
    for bx2 in (sx0 + 2, sx1 - 4):
        lay.paint(M.rect(bx2, 24, 3, 122), P.wood[2], height=0.6)
        lay.paint(M.rect(bx2, 24, 1, 122), P.wood[4], keep_height=True)
    rng = np.random.default_rng(42)
    spines = [P.red, P.night, P.green, P.brass, P.steel, P.wood]
    for sy, x_from in ((58, 416), (98, 416), (140, 440)):
        x = x_from
        while x < sx1 - 6:
            w = int(rng.integers(3, 7))
            h = int(rng.integers(18, 30))
            lean = 0 if rng.random() > 0.15 else 3
            ramp = spines[int(rng.integers(0, len(spines)))]
            book = M.poly([(x + lean, sy - h), (x + w + lean, sy - h), (x + w, sy), (x, sy)])
            S.flat(lay, book, ramp, 0.45 + rng.uniform(-0.1, 0.15), height=0.6)
            lay.paint(M.edge(book, "left"), ramp[min(len(ramp) - 1, 4)], keep_height=True)
            lay.paint(M.edge(book, "right"), ramp[0], keep_height=True)
            if w >= 4:
                lay.paint(M.rect(x + 1 + lean // 2, sy - h + 4, w - 2, 1), P.brass[5], keep_height=True)
            x += w + (lean > 0) * 2
    # the jar of glowing "Irgendwas" on the middle shelf (glow on the emissive layer)
    S.cylinder_v(lay, 448, 74, 16, 24, P.night, light=0.3, height=0.8)
    lay.paint(M.rect(447, 72, 18, 4), P.brass[3], height=0.9)
    lay.paint(M.rect(447, 72, 18, 1), P.brass[5], keep_height=True)
    room.jar = (456, 88)
    # a box + gadget on the lower shelf
    S.box(lay, 416, 122, 20, 18, 5, P.wood, tex=T.wood(seed=3), outline=P.wood[0], height=0.6)
    room.wall_props = lay


def paint_machine(room):
    m = room.layer("machine", z=0)
    cx, cy, r = 350, 128, 50
    # PLACEHOLDER (sleek white composite capsule; to be replaced by rendered art). platform (two-step disc with rivets), floor shadow first
    room.bg.shade(M.ellipse(354, 222, 100, 22).astype(np.float32), 0.55)
    S.disc(m, cx, 218, 92, 18, P.steel, value=0.32, rim_value=0.55, height=0.4)
    m.paint(M.subtract(M.ellipse(cx, 222, 92, 18), M.ellipse(cx, 218, 92, 18)), P.steel[1], height=0.3)
    S.disc(m, cx, 212, 74, 13, P.hull, value=0.4, rim_value=0.72, height=0.5)
    for a in np.linspace(0, np.pi, 11):
        m.paint(M.rect(cx + np.cos(a) * 84 - 1, 218 + np.sin(a) * 16 - 1, 2, 2), P.steel[5], keep_height=True)
    # hazard stripe on the platform front
    stripe = M.intersect(M.subtract(M.ellipse(cx, 216, 74, 13), M.ellipse(cx, 212, 74, 13)), ((((xs + ys) // 5) % 2) == 0).astype(np.float32))
    m.paint(stripe, P.night[1], keep_height=True)
    # legs (behind the sphere bottom)
    for lx, foot in ((cx - 36, cx - 54), (cx + 36, cx + 54), (cx, cx)):
        leg = M.poly([(lx - 4, cy + 30), (lx + 4, cy + 30), (foot + 4, 208), (foot - 4, 208)])
        S.flat(m, leg, P.hull, 0.35, height=0.6)
        fx.rim(m, leg, P.hull[5], "left")
        m.paint(M.edge(leg, "right"), P.hull[0], keep_height=True)
        S.disc(m, foot, 208, 9, 3, P.hull, value=0.55, rim_value=0.3, height=0.6)
    # power conduits curling from the capsule to the platform
    for side in (-1, 1):
        pts = [(cx + side * (r - 4 + 12 * np.sin(t * np.pi * 0.5)), cy + 4 + t * 70) for t in np.linspace(0, 1, 14)]
        S.cable(m, pts, P.steel, width=4, value=0.55, height=0.7)
        for t in (0.35, 0.7):
            px, py = pts[int(t * 13)]
            m.paint(M.rect(px - 3, py - 1, 6, 3), P.hull[4], height=0.8)
    # the capsule: white/grey composite shell, panel seams, dark band with cyan rim
    sph = S.sphere(m, cx, cy, r, P.hull, light=(-0.5, -0.55), tex=T.fbm(10, 3, seed=7), tex_amount=0.08, height=1.0)
    nx = (xs + 0.5 - cx) / r
    ny = (ys + 0.5 - cy) / r
    # meridian seams (curved), equator band
    for k in (-0.62, -0.25, 0.25, 0.62):
        seam = M.intersect(sph, (np.abs(nx - k * np.sqrt(np.clip(1 - ny ** 2, 0, 1))) < 0.012 * 2).astype(np.float32))
        m.paint(seam, P.hull[1], keep_height=True)
    band = M.intersect(sph, (np.abs(ny - 0.18 - 0.06 * nx ** 2) < 0.07).astype(np.float32))
    shade = np.clip(0.3 + 0.55 * np.clip(-nx * 0.6 + 0.4, 0, 1), 0, 1)
    m.paint(band, P.night.sample(shade * 0.4 + 0.05), height=0.95)
    fx.rim(m, band, P.cyan[3], "top")
    m.paint(M.edge(band, "bottom"), P.hull[0], keep_height=True)
    for a in np.linspace(-0.9, 0.9, 9):
        rx = cx + a * r * 0.98
        ry = cy + (0.18 + 0.06 * a * a) * r
        m.paint(M.rect(rx, ry, 1, 1), P.hull[5], keep_height=True)
    # top cap + antenna with a little sphere
    cap = M.ellipse(cx, cy - r + 6, 16, 6).astype(np.float32)
    S.flat(m, M.intersect(cap, sph), P.hull, 0.75, height=1.0)
    m.paint(M.rect(cx - 1, cy - r - 22, 3, 26), P.steel[3], height=1.0)
    m.paint(M.rect(cx - 1, cy - r - 22, 1, 26), P.steel[5], keep_height=True)
    for i, yy in enumerate(range(cy - r - 14, cy - r + 2, 5)):
        m.paint(M.ellipse(cx + 0.5, yy, 5 - i, 1.5), P.cyan[3 if i % 2 else 1], height=1.0)
    S.sphere(m, cx + 0.5, cy - r - 25, 4, P.steel, height=1.0)
    # porthole hatch: composite ring, dark glass reflecting the room
    hx, hy, hr = cx - 8, cy - 6, 21
    ring = M.subtract(M.circle(hx, hy, hr), M.circle(hx, hy, hr - 5))
    m.paint(ring, P.hull.sample(np.clip(0.75 - ((xs - hx) + (ys - hy)) / (hr * 3), 0, 1)), height=1.0)
    fx.outline(m, M.circle(hx, hy, hr), P.hull[0])
    for a in np.linspace(0, 2 * np.pi, 10, endpoint=False):
        m.paint(M.rect(hx + np.cos(a) * (hr - 2.5) - 0.5, hy + np.sin(a) * (hr - 2.5) - 0.5, 1, 1), P.hull[5], keep_height=True)
    glass = M.circle(hx, hy, hr - 5)
    m.paint(glass, P.night.sample(np.clip(0.15 + 0.35 * fx.radial(hx - 6, hy - 6, hr, 1.2), 0, 1)), height=0.6)
    m.paint(M.intersect(glass, M.line([(hx - 9, hy - 2), (hx - 2, hy - 10)], 2)), P.night[5], keep_height=True)
    room.porthole = (hx, hy, hr - 5)
    # hinge + handle
    m.paint(M.rect(hx - hr - 3, hy - 6, 4, 12), P.steel[2], height=0.9)
    m.paint(M.rect(hx + hr - 2, hy - 2, 7, 4), P.steel[4], height=1.0)
    # nameplate
    plate = M.rect(cx - 22, cy + 22, 44, 9)
    S.panel(m, cx - 22, cy + 22, 44, 9, P.night, value=0.2, bevel=1, height=0.9)
    text(m, "CHRONOS-7", cx - text_width("CHRONOS-7") // 2, cy + 24, P.hull[5])
    # indicator lamps along the band (dark glass when unpowered)
    room.lamps = [(cx + a * r * 0.86, cy + (0.18 + 0.06 * a * a) * r - 8) for a in (-0.75, -0.5, 0.45, 0.7)]
    for lx2, ly2 in room.lamps:
        m.paint(M.circle(lx2, ly2, 2.2), P.steel[1], height=1.0)
        m.paint(M.rect(lx2 - 1, ly2 - 1, 1, 1), P.steel[4], keep_height=True)
    # gauge on the right side
    S.sphere(m, cx + 30, cy - 22, 7, P.steel, height=1.0, spec=False)
    m.paint(M.circle(cx + 30, cy - 22, 5), P.paper[1], height=0.9)
    m.paint(M.line([(cx + 30, cy - 22), (cx + 26, cy - 25)], 1), P.red[1], keep_height=True)
    fx.outline(m, sph, P.hull[0], sides=("bottom", "right"))
    fx.outer_outline(m, sph, P.night[0])
    # big cables from the machine down over the floor towards the viewer
    for (a, b, c), w, v in ((((388, 178), (420, 236), (480, 248)), 5, 0.3), (((318, 180), (300, 230), (262, 268)), 4, 0.22)):
        pts = [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in np.linspace(0, 1, 24)]
        S.cable(m, pts, P.night, width=w, value=v, height=0.6)


def paint_desk(room):
    d = room.layer("desk", z=2)
    # desk top in perspective, front face, legs
    top = M.poly([(92, 160), (252, 158), (262, 170), (82, 173)])
    S.flat(d, top, P.wood, 0.55, tex=T.wood(seed=31), tex_amount=0.28, height=0.6)
    d.paint(M.edge(top, "top"), P.wood[2], keep_height=True)
    front = M.poly([(82, 173), (262, 170), (262, 182), (82, 185)])
    S.flat(d, front, P.wood, 0.3, tex=T.wood(seed=32), tex_amount=0.2, height=0.6)
    d.paint(M.edge(front, "top"), P.wood[6], keep_height=True)
    d.paint(M.rect(150, 175, 26, 3), P.brass[3], height=0.8)   # drawer handle
    for lx in (88, 252):
        leg = M.poly([(lx, 184), (lx + 7, 184), (lx + 6, 240), (lx + 1, 240)])
        S.flat(d, leg, P.wood, 0.25, height=0.6)
        d.paint(M.edge(leg, "left"), P.wood[4], keep_height=True)
    fx.drop_shadow(room.bg, M.poly([(82, 236), (262, 236), (268, 244), (78, 244)]), M.rect(0, 190, 480, 80), dx=0, dy=0, strength=0.55, radius=3)
    room.bg.shade(M.poly([(86, 186), (262, 182), (270, 240), (84, 242)]), 0.7)   # dark under the desk
    # monitor (CRT-ish chunky retro monitor)
    mon = S.box(d, 112, 116, 56, 40, 8, P.steel, skew=-0.02, top_value=0.6, front_value=0.38, side_value=0.18,
                tex=T.brushed_metal(5), tex_amount=0.1, outline=P.steel[0], height=0.7)
    screen = M.rect(117, 120, 46, 31)
    d.paint(screen, P.cyan[0], height=0.4)
    room.screen = (117, 120, 46, 31)
    S.box(d, 130, 156, 20, 4, 3, P.steel, top_value=0.55, front_value=0.3, height=0.6)
    d.paint(M.rect(119, 153, 3, 1), P.green[2], keep_height=True)
    # keyboard
    kb = M.poly([(118, 163), (168, 162), (171, 168), (115, 169)])
    S.flat(d, kb, P.steel, 0.5, height=0.6)
    d.paint(M.intersect(kb, (((xs // 2) + (ys // 2)) % 2 == 0).astype(np.float32)), P.steel[2], keep_height=True)
    d.paint(M.edge(kb, "bottom"), P.steel[0], keep_height=True)
    # note from the professor, slightly rotated
    note = M.poly([(176, 161), (198, 159), (201, 167), (178, 169)])
    d.paint(note, P.paper[2], height=0.65)
    d.paint(M.edge(note, "bottom"), P.paper[0], keep_height=True)
    for i in range(3):
        d.paint(M.line([(180, 162.5 + i * 2), (195 - i * 3, 161.5 + i * 2)], 1), P.night[3], keep_height=True)
    d.paint(M.rect(194, 166, 3, 1), P.red[2], keep_height=True)
    # coffee mug
    S.cylinder_v(d, 205, 150, 10, 12, P.red, cap=3, light=0.3, height=0.8)
    d.paint(M.ellipse(210, 151.5, 4, 1.2).astype(np.float32), P.wood[1], keep_height=True)
    d.paint(M.subtract(M.circle(216, 156, 3.4), M.circle(216, 156, 1.6)), P.red[1], height=0.8)
    # desk lamp: weighted base, two-segment arm, cone shade pointing down at the note
    S.disc(d, 240, 162, 9, 3, P.steel, value=0.3, rim_value=0.55, height=0.8)
    d.paint(M.line([(240, 161), (248, 138), (234, 124)], 2), P.steel[3], height=0.9)
    d.paint(M.line([(241, 160), (249, 138)], 1), P.steel[5], keep_height=True)
    d.paint(M.circle(248, 138, 2), P.steel[5], height=1.0)
    shade = M.poly([(226, 120), (236, 122), (238, 128), (231, 138), (214, 133)])
    S.flat(d, shade, P.green, 0.3, height=0.9)
    d.paint(M.intersect(shade, M.line([(229, 122), (222, 132)], 2)), P.green[2], keep_height=True)
    fx.outline(d, shade, P.green[0], sides=("right", "bottom"))
    room.lamp_bulb = (223, 136)
    # pencils in a cup
    S.cylinder_v(d, 98, 150, 7, 10, P.steel, light=0.3, height=0.8)
    for i, c in enumerate((P.amber[0], P.red[2], P.night[4])):
        d.paint(M.line([(99 + i * 2, 151), (98 + i * 3, 142 + i)], 1), c, height=0.9)
    room.desk = d


def paint_front(room):
    f = room.layer("front", z=6)
    # toolbox on the floor, lid open, tools sticking out
    tb = S.box(f, 28, 226, 62, 26, 12, P.red, top_value=0.75, front_value=0.5, side_value=0.25,
               tex=T.fbm(6, 2, seed=12), tex_amount=0.12, outline=P.night[0], height=0.7)
    inside = M.poly([(29, 226), (89, 226), (96, 219), (36, 219)])
    f.paint(inside, P.night[0], height=0.3)
    lid = M.poly([(36, 219), (96, 219), (104, 196), (44, 196)])
    S.flat(f, lid, P.red, 0.42, tex=T.fbm(6, 2, seed=13), tex_amount=0.1, height=0.6)
    fx.rim(f, lid, P.red[3], "top")
    f.paint(M.edge(lid, "bottom"), P.night[0], keep_height=True)
    f.paint(M.rect(48, 236, 22, 3), P.steel[4], height=0.9)                    # handle
    f.paint(M.line([(46, 225), (58, 206)], 2), P.steel[4], height=0.9)          # screwdriver
    f.paint(M.line([(57, 207), (60, 202)], 3), P.amber[0], height=0.9)
    f.paint(M.line([(66, 225), (78, 210)], 3), P.steel[3], height=0.9)          # wrench
    f.paint(M.circle(79, 209, 3), P.steel[3], height=0.9)
    f.paint(M.circle(79.5, 208.5, 1.2), P.night[0], keep_height=True)
    f.paint(M.ellipse(84, 224, 5, 2).astype(np.float32), P.green[1], height=0.8)  # cable ties
    fx.drop_shadow(room.bg, tb, M.rect(0, 190, 480, 80), dx=5, dy=2, strength=0.55, radius=2)
    room.front = f


def paint_glows(room):
    g = room.layer("glow", z=8, emissive=True)
    # monitor screen: orbit simulation "RESONANZ: 0/3", scanlines
    x, y, w, h = room.screen
    scr = M.rect(x, y, w, h)
    g.paint(scr, P.cyan.sample(0.18 + 0.25 * fx.radial(x + w / 2, y + h / 2, w * 0.7, 1.0) - ((ys % 2) == 0) * 0.06))
    cx, cy = x + 16, y + 13
    g.paint(M.subtract(M.ellipse(cx, cy, 11, 6), M.ellipse(cx, cy, 10, 5)), P.cyan[2])
    g.paint(M.circle(cx, cy, 2.5), P.cyan[4])
    for a in (0.5, 2.6, 4.6):
        g.paint(M.circle(cx + np.cos(a) * 10.5, cy + np.sin(a) * 5.5, 1.2), P.amber[1])
    text(g, "RES", x + 30, y + 5, P.cyan[3])
    text(g, "0/3", x + 30, y + 12, P.cyan[4])
    g.paint(M.rect(x + 3, y + 25, 30, 2), P.cyan[2])
    g.paint(M.rect(x + 3, y + 25, 6, 2), P.cyan[4])
    # lamp bulb
    bx, by = room.lamp_bulb
    g.paint(M.poly([(bx - 9, by - 4), (bx + 7, by + 1), (bx + 5, by + 3), (bx - 10, by - 2)]), P.amber[1])
    g.paint(M.ellipse(bx - 2, by - 1, 3, 1.5).astype(np.float32), "#ffffff")
    # moon + stars + lit windows + mast beacon housing in the window
    win = M.rect(23, 33, 90, 102)
    g.paint(M.intersect(M.circle(42, 52, 7), win), P.paper[2])
    g.paint(M.intersect(M.union(M.circle(39, 50, 1.5), M.circle(44, 55, 2), M.circle(45, 49, 1)), win), P.paper[1])
    stars = M.intersect(win, ((T.white(77) > 0.985) & (ys < 95)).astype(np.float32))
    g.paint(M.subtract(stars, M.circle(42, 52, 9)), P.night[6])
    g.paint(room.city_windows, P.amber[0])
    # jar glow on the shelf
    jx, jy = room.jar
    g.paint(M.ellipse(jx, jy, 6, 7).astype(np.float32), P.green[2])
    g.paint(M.ellipse(jx - 1, jy - 1, 3, 4).astype(np.float32), P.green[3])
    # mast beacon (blinks via its own light; the pixel itself stays)
    mast = room.layer("mast_beacon", z=8, emissive=True)
    mast.paint(M.rect(99, 60, 2, 2), P.red[3])
    # powered state: porthole light, lamps, fuse + green LED
    on = room.layer("machine_on", z=9, emissive=True, toggle=(POWER, False))
    hx, hy, hr = room.porthole
    glass = M.circle(hx, hy, hr)
    on.paint(glass, P.cyan.sample(np.clip(0.35 + 0.65 * fx.radial(hx + 2, hy + 2, hr * 1.1, 0.9), 0, 1)))
    swirl = M.intersect(glass, (np.sin(np.arctan2(ys - hy, xs - hx) * 3 + np.hypot(xs - hx, ys - hy) * 0.7) > 0.55).astype(np.float32))
    on.paint(swirl, P.cyan[4])
    on.paint(M.circle(hx + 1, hy + 1, 4), P.cyan[5])
    for lx, ly in room.lamps:
        on.paint(M.circle(lx, ly, 2.2), P.amber[1])
        on.paint(M.rect(lx - 1, ly - 1, 1, 1), "#ffffff")
    on.paint(M.circle(248 + 32 - 7, 86 + 36, 1.6), P.green[3])        # fuse box LED
    fuse = room.layer("fuse_new", z=-4, toggle=(POWER, False))
    S.cylinder_v(fuse, 263, 98, 5, 14, P.steel, light=0.25, height=0.7)
    fuse.paint(M.rect(263, 97, 5, 2), P.brass[4], height=0.8)
    fuse.paint(M.rect(263, 112, 5, 2), P.brass[3], height=0.8)
    off = room.layer("fuse_led_off", z=9, emissive=True, toggle=(POWER, True))
    off.paint(M.circle(273, 122, 1.6), P.red[2])


def add_lights(room):
    room.light("Moon", 70, 70, "#7d8fd8", energy=0.55, scale=2.6, height=120)
    room.light("DeskLamp", 214, 150, "#ffc066", energy=1.25, scale=1.6, height=40, flicker="fire_soft")
    room.light("Monitor", 140, 140, "#3fd0d8", energy=0.7, scale=0.9, height=30, flicker="neon")
    room.light("Beacon", 100, 61, "#ff3a30", energy=0.9, scale=0.18, height=10, flicker="blink")
    room.light("Jar", 456, 88, "#6ce070", energy=0.6, scale=0.45, height=20, flicker="pulse")
    room.light("Core", 342, 124, "#48d8e8", energy=1.4, scale=2.0, height=60, flicker="pulse", toggle=(POWER, False))
    room.light("FuseLed", 273, 122, "#5cff70", energy=0.5, scale=0.15, height=8, toggle=(POWER, False))
    room.shader_rect("MoonShaft", "light_shaft", (14, 30, 200, 240),
                     params={"tint": "#8ea6ff", "strength": 0.16, "angle": 0.42, "speed": 0.15},
                     polygon=[(24, 34), (112, 34), (196, 268), (40, 268)], z=7)
    room.emit_particles("Dust", "dust", (40, 60, 190, 190), color="#c8d4ff", amount=30, z=7)
    room.emit_particles("LampDust", "dust", (170, 120, 70, 50), color="#ffe0a0", amount=10, z=7)
    room.emit_particles("Sparks", "sparks", (261, 100, 8, 4), color="#ffd080", amount=6, z=9, toggle=(POWER, True))


def add_hotspots(room):
    room.hotspot("fenster", (16, 26, 104, 118))
    room.hotspot("whiteboard", (133, 35, 98, 72))
    room.hotspot("uhr", [(262 + 15 * np.cos(a), 32 + 15 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)])
    room.hotspot("regal", (406, 22, 74, 126))
    room.hotspot("monitor", (108, 108, 66, 52))
    room.hotspot("notiz", (174, 156, 30, 15))
    room.hotspot("kaffee", (202, 145, 18, 20))
    room.hotspot("werkzeugkiste", (24, 194, 84, 62))
    room.hotspot("sicherungskasten", (232, 82, 52, 52))
    room.hotspot("maschine", [(300, 96), (330, 74), (346, 46), (356, 46), (372, 74), (402, 104), (404, 160),
                              (446, 214), (420, 236), (280, 236), (256, 214), (296, 160)])
