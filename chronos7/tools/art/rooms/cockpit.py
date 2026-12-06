"""PLACEHOLDER cockpit of CHRONOS-7 (procedural; to be replaced by the rendered art source): dark glass,
white/grey composite, cyan/amber holo readouts. Round porthole with a view per epoch, gauges,
the time dial with four lit buttons, the resonator core with three chambers, the jump lever and the hatch.

State-dependent parts are separate layers that scripts/presentation/rooms/cockpit_room.gd drives:
  view_<destination>   window views (exactly one visible)
  lamp_<destination>   grey-white emissive lamp per dial button, tinted by the script (free/selected/visited/locked)
  slot_1..3            grey-white emissive chamber glows, tinted with the inserted resonator's colour
  core_glow            the charge glow of the core (visible while charged)
"""
import numpy as np

from pixelkit import masks as M, shapes as S, textures as T, fx
from pixelkit.font import text, text_width
from pixelkit.room import Room
from palettes import COCKPIT, WINDOWS

P = COCKPIT
WP = WINDOWS
WIN = (240, 86, 64)        # porthole centre + glass radius
DIAL = [("urwald", "URWALD", "-150 MIO"), ("burg", "BURG", "1347"), ("station", "STATION", "2287"),
        ("home", "HEIMKEHR", "2026")]
DIAL_X = [137, 189, 241, 293]
PW = 44                    # label plate width
DIAL_Y = 214
CORE = (398, 150)
ys, xs = M.grid()


def build_room():
    room = Room("cockpit", P, ambient="#8a80a0", script="res://scripts/presentation/rooms/cockpit_room.gd")
    paint_shell(room)
    paint_views(room)
    paint_window_frame(room)
    paint_console(room)
    paint_core(room)
    paint_lever(room)
    paint_hatch(room)
    paint_glows(room)
    add_lights(room)
    add_hotspots(room)
    return room


def paint_shell(room):
    bg = room.layer("shell", z=-10)
    allm = M.rect(0, 0, 480, 270)
    # curved inner wall: radial shading around the porthole, composite plates with seams
    cx, cy = WIN[0], WIN[1] + 10
    d = np.hypot((xs - cx) / 1.25, ys - cy)
    ang = np.arctan2(ys - cy, xs - cx)
    v = 0.18 + 0.32 * np.clip(1 - d / 300, 0, 1) + (T.fbm(16, 3, seed=5) - 0.5) * 0.12
    bg.paint(allm, P.panel.sample(np.clip(v * 1.25, 0, 1)), height=0.3 + 0.2 * np.clip(1 - d / 300, 0, 1))
    # ribs radiating from the window (curved ribs of the sphere)
    for a in np.linspace(-np.pi, np.pi, 13, endpoint=False):
        rib = ((np.abs(((ang - a + np.pi) % (2 * np.pi)) - np.pi) * d) < 4.5) & (d > WIN[2] + 14)
        rm = rib.astype(np.float32)
        bg.paint(rm, P.trim.sample(np.clip(v * 0.9 + 0.12, 0, 1)), height=0.6)
        bg.paint(M.edge(rm, "right"), P.trim[0], keep_height=True)
        bg.paint(M.edge(rm, "left"), P.cyan[1], keep_height=True)
        for rr in range(WIN[2] + 26, 340, 18):
            px, py = cx + np.cos(a) * rr * 1.25, cy + np.sin(a) * rr
            bg.paint(M.rect(px, py, 1, 1), P.hull[6], keep_height=True)
            bg.paint(M.rect(px + 1, py + 1, 1, 1), P.hull[0], keep_height=True)
    # concentric seams
    for rr in (WIN[2] + 40, WIN[2] + 96, WIN[2] + 160):
        seam = (np.abs(d - rr) < 0.6).astype(np.float32)
        bg.paint(seam, P.hull[1], keep_height=True)
        bg.paint((np.abs(d - rr - 1) < 0.6).astype(np.float32), P.hull[4], keep_height=True)
    # vignette into darkness at the edges (sphere curving away)
    bg.shade(allm, np.clip(1.15 - d / 280, 0.35, 1.0))
    # pipes along the upper wall
    S.cable(bg, [(0, 40), (60, 26), (130, 16)], P.trim, width=5, value=0.5, height=0.8)
    S.cable(bg, [(480, 46), (420, 28), (350, 16)], P.trim, width=5, value=0.5, height=0.8)
    S.cable(bg, [(0, 52), (70, 38), (140, 30)], P.steel, width=3, value=0.4, height=0.7)
    room.shell = bg


def paint_views(room):
    cx, cy, r = WIN
    glass = M.circle(cx, cy, r)
    x0, y0 = cx - r, cy - r

    def sky(lay, ramp, top, bottom):
        S.gradient_v(lay, glass, ramp, top, bottom, y0, cy + r, height=0)

    # ---- lab: the dark lab, seen from inside the machine ----
    lab = room.layer("view_lab", z=-8, palette=WP, normal=False)
    sky(lab, WP.night, 0.15, 0.55)
    lab.paint(M.intersect(glass, M.rect(x0, cy + 22, 2 * r, r)), WP.night[1])            # floor
    lab.paint(M.intersect(glass, M.rect(x0 + 12, cy - 30, 46, 32)), WP.night[4])          # whiteboard
    lab.paint(M.intersect(glass, M.rect(x0 + 14, cy - 28, 42, 28)), WP.night[5])
    lab.paint(M.intersect(glass, M.rect(cx + 18, cy - 44, 30, 40)), WP.night[0])          # window
    lab.paint(M.intersect(glass, M.rect(cx + 20, cy - 42, 26, 36)), WP.night[2])
    lab.paint(M.intersect(glass, M.circle(cx + 28, cy - 34, 3)), "#ffffff")
    lab.paint(M.intersect(glass, M.rect(x0 + 6, cy + 4, 70, 6)), WP.night[0])              # desk
    lab.paint(M.intersect(glass, M.circle(x0 + 62, cy - 2, 5)), WP.warm[0])                # lamp
    # ---- urwald: sunset, smoking volcano, ferns, pterosaurs ----
    uw = room.layer("view_urwald", z=-8, palette=WP, normal=False)
    sky(uw, WP.sunset, 0.95, 0.15)
    uw.paint(M.intersect(glass, M.circle(cx - 20, cy + 6, 14)), WP.sunset[5])
    volcano = M.intersect(glass, M.poly([(cx - 10, cy + 40), (cx + 22, cy - 18), (cx + 34, cy - 18), (cx + 70, cy + 40)]))
    uw.paint(volcano, WP.sunset[0])
    uw.paint(M.intersect(glass, M.poly([(cx + 22, cy - 18), (cx + 34, cy - 18), (cx + 30, cy - 10), (cx + 25, cy - 12)])), WP.sunset[3])
    smoke = M.intersect(glass, M.union(*[M.circle(cx + 28 + i * 6 + np.sin(i) * 4, cy - 26 - i * 9, 6 + i * 2) for i in range(5)]))
    uw.paint(smoke, WP.sunset[1])
    uw.paint(M.intersect(smoke, M.edge(smoke, "top")), WP.sunset[2])
    lv, lm = T.leaves(x0, cy + 10, 2 * r, 60, density=1.4, size=7, seed=4)
    uw.paint(M.intersect(glass, lm), WP.jungle.sample(lv * 0.8))
    uw.paint(M.intersect(glass, M.rect(x0, cy + 40, 2 * r, r)), WP.jungle[0])
    for i, (px, py) in enumerate(((cx - 34, cy - 30), (cx - 14, cy - 40))):
        s = 1 if i == 0 else 0.7
        uw.paint(M.intersect(glass, M.poly([(px - 9 * s, py - 2 * s), (px, py + 1), (px + 9 * s, py - 3 * s), (px, py + 3 * s)])), WP.sunset[0])
    # ---- burg: storm, castle tower, rain ----
    bu = room.layer("view_burg", z=-8, palette=WP, normal=False)
    sky(bu, WP.storm, 0.1, 0.45)
    clouds = (T.fbm(18, 3, seed=9) > 0.55).astype(np.float32)
    bu.paint(M.intersect(glass, clouds), WP.storm[2])
    tower = M.union(M.rect(cx - 30, cy - 34, 22, 100), M.rect(cx - 34, cy - 40, 30, 8),
                    M.rect(cx + 6, cy - 6, 60, 70), M.rect(cx - 60, cy + 4, 34, 60))
    for k in range(5):
        tower = M.union(tower, M.rect(cx - 34 + k * 7, cy - 46, 4, 6))
    for k in range(9):
        tower = M.union(tower, M.rect(cx + 6 + k * 7, cy - 12, 4, 6))
    bu.paint(M.intersect(glass, tower), WP.storm[0])
    bu.paint(M.intersect(glass, M.rect(cx - 22, cy - 16, 5, 8)), WP.warm[0])
    bu.paint(M.intersect(glass, M.rect(cx + 30, cy + 8, 4, 6)), WP.warm[0])
    rain = M.intersect(glass, ((((xs * 3 + ys) % 23) == 0) & (T.white(3) > 0.4)).astype(np.float32))
    bu.paint(rain, WP.storm[4])
    # ---- station: space, ringed planet, station truss ----
    st = room.layer("view_station", z=-8, palette=WP, normal=False)
    sky(st, WP.space, 0.05, 0.4)
    neb = T.fbm(30, 4, seed=12)
    st.tint(glass, WP.space[4], np.clip(neb - 0.5, 0, 1) * 1.2)
    st.paint(M.intersect(glass, ((T.white(5) > 0.985)).astype(np.float32)), "#ffffff")
    pl = M.intersect(glass, M.circle(cx + 18, cy + 30, 34))
    st.paint(pl, WP.planet.sample(np.clip(fx.radial(cx + 6, cy + 18, 46, 0.8) + (T.fbm(8, 3, seed=2) - 0.5) * 0.4, 0, 1)))
    ring = M.intersect(glass, M.subtract(M.ellipse(cx + 18, cy + 30, 58, 9), M.ellipse(cx + 18, cy + 30, 44, 6)))
    ring = M.subtract(ring, M.intersect(M.circle(cx + 18, cy + 30, 34), M.rect(0, 0, 480, cy + 30)))
    st.paint(ring, WP.planet[3])
    truss = M.intersect(glass, M.union(M.rect(x0, cy - 36, 70, 3), M.rect(x0, cy - 26, 70, 2),
                                       *[M.line([(x0 + k, cy - 34), (x0 + k + 8, cy - 26)], 1) for k in range(0, 70, 8)]))
    st.paint(truss, WP.space[2])
    room.views = ["lab", "urwald", "burg", "station"]


def paint_window_frame(room):
    cx, cy, r = WIN
    f = room.layer("window_frame", z=-6)
    ring = M.subtract(M.circle(cx, cy, r + 14), M.circle(cx, cy, r))
    ang = np.arctan2(ys - cy, xs - cx)
    lit = np.clip(0.5 - 0.35 * np.sin(ang + 0.8), 0, 1)
    f.paint(ring, P.hull.sample(0.25 + 0.6 * lit), height=1.0 - np.clip(np.abs(np.hypot(xs - cx, ys - cy) - r - 7) / 7, 0, 1) * 0.6)
    inner_lip = M.subtract(M.circle(cx, cy, r + 2), M.circle(cx, cy, r))
    f.paint(inner_lip, P.hull[1], height=0.4)
    fx.outer_outline(f, M.circle(cx, cy, r + 14), P.dark[0])
    for a in np.linspace(0, 2 * np.pi, 16, endpoint=False):
        bx, by = cx + np.cos(a) * (r + 8), cy + np.sin(a) * (r + 8)
        S.sphere(f, bx, by, 2.2, P.hull, height=1.0, spec=False)
        f.paint(M.rect(bx - 1, by - 1, 1, 1), P.hull[6], keep_height=True)
    # glass reflection overlay (stays on top of every view)
    refl = room.layer("window_glass", z=-5, additive=True)
    arc = M.intersect(M.circle(cx, cy, r), M.subtract(M.circle(cx - 6, cy - 6, r - 4), M.circle(cx + 4, cy + 4, r - 4)))
    refl.paint(arc, np.array([0.10, 0.12, 0.16]))
    refl.paint(M.intersect(M.circle(cx, cy, r), M.line([(cx - 40, cy - 18), (cx - 18, cy - 42)], 3)), np.array([0.14, 0.16, 0.2]))
    refl.paint(M.intersect(M.circle(cx, cy, r), M.line([(cx - 30, cy - 4), (cx - 4, cy - 32)], 1)), np.array([0.1, 0.12, 0.15]))
    # gauges cluster (Chronometer) upper left
    g = room.layer("gauges", z=-4)
    for i, (gx, gy, gr) in enumerate(((112, 54, 17), (82, 92, 13), (126, 100, 11))):
        S.sphere(g, gx, gy, gr + 3, P.hull, height=1.0, spec=False)
        face = M.circle(gx, gy, gr)
        g.paint(face, P.steel.sample(0.92 - 0.3 * np.clip((ys - gy + gr) / (2 * gr), 0, 1)), height=0.6)
        for k in range(9):
            a = np.pi * 0.75 + k / 8 * np.pi * 1.5
            g.paint(M.rect(gx + np.cos(a) * (gr - 3), gy + np.sin(a) * (gr - 3), 1, 1), P.dark[1], keep_height=True)
        g.paint(M.intersect(face, M.subtract(M.circle(gx, gy, gr - 1), M.circle(gx, gy, gr - 2)) *
                            ((ang_of(gx, gy) > 0.0) & (ang_of(gx, gy) < 0.8)).astype(np.float32)), P.red[2], keep_height=True)
        a = [-0.6, 2.4, 0.9][i]
        g.paint(M.line([(gx, gy), (gx + np.cos(a) * (gr - 3), gy + np.sin(a) * (gr - 3))], 1), P.red[1], keep_height=True)
        g.paint(M.rect(gx - 1, gy - 1, 2, 2), P.hull[5], keep_height=True)
        g.paint(M.line([(gx - gr * 0.5, gy - gr * 0.6), (gx - gr * 0.2, gy - gr * 0.8)], 1), "#ffffff", keep_height=True)
    # year display (nixie window; the digits are drawn by the room script)
    S.panel(g, 64, 124, 82, 18, P.dark, value=0.15, bevel=1, height=0.8)
    S.panel(g, 62, 122, 86, 22, P.hull, value=0.55, bevel=1, height=0.9)
    g.paint(M.rect(66, 126, 78, 14), P.dark[0], height=0.3)
    room.marker("year_display", 105, 133)
    # window light colour per epoch (cockpit_room.gd reads it; keyed by Destination.window_view)
    room.params["window_light"] = {"lab": "#8090d0", "urwald": "#ffa060", "burg": "#7088d0", "station": "#a070ff"}
    # the same plates on the right: a speaking tube and a small CRT
    S.cable(g, [(352, 50), (366, 40), (380, 40)], P.trim, width=5, value=0.55, height=0.9)
    S.sphere(g, 384, 40, 6, P.hull, height=1.0)
    g.paint(M.circle(386, 40, 3), P.dark[0], keep_height=True)
    room.gauges = g


def ang_of(gx, gy):
    return np.arctan2(ys - gy, xs - gx)


def paint_console(room):
    c = room.layer("console", z=0)
    # curved console desk: dark panel top, gunmetal trim, dark front
    top = M.poly([(0, 196), (60, 180), (160, 172), (320, 172), (420, 180), (480, 196), (480, 214), (0, 214)])
    S.flat(c, top, P.panel, 0.5, tex=T.fbm(4, 2, seed=8), tex_amount=0.25, height=0.5)
    c.tint(top, P.panel[4], fx.radial(240, 170, 260, 1.5) * 0.4)
    trim = M.subtract(top, M.poly([(0, 199), (60, 183), (160, 175), (320, 175), (420, 183), (480, 199), (480, 214), (0, 214)]))
    c.paint(trim, P.cyan[3], height=0.8)
    front = M.rect(0, 214, 480, 56)
    S.gradient_v(c, front, P.dark, 0.55, 0.15, 214, 270, tex=T.fbm(6, 2, seed=3), tex_amount=0.15, height=0.4)
    c.paint(M.rect(0, 214, 480, 2), P.hull[3], height=0.9)
    c.paint(M.rect(0, 216, 480, 1), P.hull[1], keep_height=True)
    # quilted leather (button tufts) on the front
    for ty in (232, 252):
        for tx in range(12 + (ty // 20 % 2) * 14, 480, 28):
            c.paint(M.circle(tx, ty, 1.2), P.dark[0], keep_height=True)
            c.paint(M.line([(tx - 14, ty - 10), (tx, ty), (tx + 14, ty - 10)], 1), P.dark[1], keep_height=True)
    # time dial panel: composite plate with four buttons + label plates; lamps above every button
    S.panel(c, 128, 182, 218, 50, P.hull, value=0.45, bevel=2, height=0.7, tex=T.brushed_metal(9), tex_amount=0.15)
    text(c, "ZEITWAHL", 237 - text_width("ZEITWAHL") // 2, 185, P.hull[1])
    for (dest, label, year), x in zip(DIAL, DIAL_X):
        # lamp socket
        c.paint(M.circle(x + PW // 2, 198, 4.5), P.dark[1], height=0.9)
        c.paint(M.circle(x + PW // 2, 198, 3.5), P.glass[1], height=1.0)
        # button
        S.cylinder_v(c, x + PW // 2 - 8, 204, 16, 9, P.red if dest != "home" else P.green, cap=4, light=0.3, height=0.9)
        # label plate
        S.panel(c, x, 216, PW, 13, P.dark, value=0.12, bevel=1, height=0.8)
        text(c, label, x + PW // 2 - text_width(label) // 2, 217, P.cyan[4])
        text(c, year, x + PW // 2 - text_width(year) // 2, 223, P.amber[3])
    # small toggles and switches left
    for i in range(5):
        x = 30 + i * 14
        c.paint(M.rect(x, 190, 8, 8), P.dark[1], height=0.7)
        c.paint(M.line([(x + 4, 194), (x + 4 + (2 if i % 2 else -2), 187)], 2), P.steel[4], height=1.0)
        c.paint(M.circle(x + 4 + (2 if i % 2 else -2), 187, 1.5), P.red[2] if i == 2 else P.steel[5], height=1.0)
    # logbook on the console
    book = M.poly([(370, 186), (406, 184), (410, 196), (372, 198)])
    S.flat(c, book, P.panel, 0.3, height=0.7)
    c.paint(M.poly([(373, 188), (404, 186), (407, 194), (375, 195)]), "#efe6cc", height=0.75)
    c.paint(M.line([(389, 187), (391, 195)], 1), P.panel[1], keep_height=True)
    for i in range(3):
        c.paint(M.line([(377, 189.5 + i * 2), (387, 189 + i * 2)], 1), P.dark[3], keep_height=True)
    room.console = c


def paint_core(room):
    c = room.layer("core", z=1)
    cx, cy = CORE
    # pedestal + glass cylinder with composite caps, three chamber sockets on the front
    S.box(c, cx - 30, cy + 46, 60, 22, 8, P.hull, top_value=0.8, front_value=0.5, side_value=0.25, height=0.7,
          outline=P.dark[0], tex=T.brushed_metal(2), tex_amount=0.1)
    S.cylinder_v(c, cx - 26, cy - 54, 52, 12, P.hull, cap=6, light=0.3, height=0.9, outline=P.dark[0])
    S.cylinder_v(c, cx - 28, cy + 32, 56, 14, P.hull, cap=6, light=0.3, height=0.9, outline=P.dark[0])
    glass = M.rect(cx - 22, cy - 44, 44, 78)
    c.paint(glass, P.glass.sample(0.3 + 0.5 * np.clip(np.cos((xs - cx) / 22 * 1.4), 0, 1)), height=0.5)
    c.paint(M.rect(cx - 18, cy - 42, 2, 72), P.glass[2], keep_height=True)
    c.paint(M.rect(cx + 15, cy - 42, 1, 72), P.glass[2], keep_height=True)
    # the inner coil (unlit): gunmetal helix
    for k in range(9):
        yy = cy - 38 + k * 8
        c.paint(M.subtract(M.ellipse(cx, yy, 10, 3), M.ellipse(cx, yy - 1, 9, 2)).astype(np.float32), P.trim[2], height=0.7)
    c.paint(M.rect(cx - 1, cy - 40, 3, 70), P.trim[1], height=0.6)
    # three chambers on a composite ring in front
    room.slots = []
    for i, sx in enumerate((cx - 22, cx, cx + 22)):
        sy = cy + 58
        S.sphere(c, sx, sy, 8, P.hull, height=1.0, spec=False)
        c.paint(M.circle(sx, sy, 5), P.dark[0], height=0.2)
        c.paint(M.subtract(M.circle(sx, sy, 5), M.circle(sx + 1, sy + 1, 5)), P.dark[2], keep_height=True)
        room.slots.append((sx, sy))
    text(c, "KERN", cx - text_width("KERN") // 2, cy + 36, P.hull[1])
    # cables from the core into the console
    S.cable(c, [(cx + 30, cy + 50), (cx + 48, cy + 40), (480, cy + 30)], P.dark, width=4, value=0.4, height=0.6)
    S.cable(c, [(cx - 30, cy + 54), (cx - 50, cy + 62), (cx - 70, cy + 64)], P.trim, width=3, value=0.5, height=0.6)
    room.core = c


def paint_lever(room):
    lv = room.layer("lever", z=2)
    # slot plate with a quadrant, the lever arm and a big red knob
    S.panel(lv, 438, 178, 24, 44, P.steel, value=0.35, bevel=1, height=0.7)
    lv.paint(M.rect(448, 182, 4, 36), P.dark[0], height=0.2)
    for k, yy in enumerate(range(184, 218, 6)):
        lv.paint(M.rect(441, yy, 4, 1), P.steel[5] if k % 2 == 0 else P.steel[3], keep_height=True)
    arm = M.poly([(448, 214), (452, 214), (462, 136), (457, 135)])
    S.flat(lv, arm, P.steel, 0.6, height=0.9)
    fx.rim(lv, arm, P.steel[5], "left")
    lv.paint(M.edge(arm, "right"), P.steel[1], keep_height=True)
    S.sphere(lv, 460, 130, 10, P.amber, height=1.0, ry=9)
    fx.outer_outline(lv, M.circle(460, 130, 10), P.dark[0])
    lv.paint(M.rect(440, 224, 20, 7), P.hull[4], height=0.8)
    text(lv, "SPRUNG", 438, 233, P.hull[5])
    room.lever = lv


def paint_hatch(room):
    h = room.layer("hatch", z=-3)
    cx, cy = 34, 150
    door = M.ellipse(cx, cy, 34, 62).astype(np.float32)
    S.flat(h, door, P.steel, 0.38, tex=T.brushed_metal(6, False), tex_amount=0.15, height=0.7)
    h.tint(door, P.steel[5], np.clip((cx + 20 - xs) / 60, 0, 1) * 0.25)
    rim = M.subtract(M.ellipse(cx, cy, 38, 66), M.ellipse(cx, cy, 34, 62)).astype(np.float32)
    h.paint(rim, P.hull[3], height=0.9)
    fx.rim(h, M.ellipse(cx, cy, 38, 66).astype(np.float32), P.hull[5], "right")
    for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
        h.paint(M.rect(cx + np.cos(a) * 31, cy + np.sin(a) * 58, 2, 2), P.steel[5], keep_height=True)
    # wheel
    wheel = M.subtract(M.circle(cx + 6, cy, 16), M.circle(cx + 6, cy, 13))
    h.paint(wheel, P.trim[3], height=1.0)
    fx.rim(h, wheel, P.cyan[3], "top")
    for a in (0.3, 0.3 + 2 * np.pi / 3, 0.3 + 4 * np.pi / 3):
        h.paint(M.line([(cx + 6, cy), (cx + 6 + np.cos(a) * 14, cy + np.sin(a) * 14)], 2), P.trim[2], height=0.95)
    S.sphere(h, cx + 6, cy, 4, P.hull, height=1.0)
    fx.outer_outline(h, M.ellipse(cx, cy, 38, 66).astype(np.float32), P.dark[0])
    room.hatch = h


def paint_glows(room):
    # dial lamps: grey-white, tinted by the room script
    for (dest, _l, _y), x in zip(DIAL, DIAL_X):
        lamp = room.layer(f"lamp_{dest}", z=5, emissive=True, crop=True)
        lamp.paint(M.circle(x + PW // 2, 198, 3.5), "#b8b8b8")
        lamp.paint(M.circle(x + PW // 2 - 1, 197, 1.6), "#ffffff")
    # chamber glows
    for i, (sx, sy) in enumerate(room.slots, start=1):
        sl = room.layer(f"slot_{i}", z=5, emissive=True, crop=True)
        sl.paint(M.circle(sx, sy, 5), "#a0a0a0")
        sl.paint(M.circle(sx - 1, sy - 1, 3), "#e0e0e0")
        sl.paint(M.rect(sx - 2, sy - 2, 1, 1), "#ffffff")
    # core charge glow: lit coil + plasma column
    cg = room.layer("core_glow", z=4, emissive=True, crop=True)
    cx, cy = CORE
    col = M.rect(cx - 20, cy - 42, 40, 74)
    cg.paint(col, P.cyan.sample(np.clip(0.25 + 0.7 * np.clip(np.cos((xs - cx) / 20 * 1.5), 0, 1) - 0.1 * ((ys // 2) % 2), 0, 1)))
    for k in range(9):
        yy = cy - 38 + k * 8
        cg.paint(M.subtract(M.ellipse(cx, yy, 10, 3), M.ellipse(cx, yy - 1, 9, 2)).astype(np.float32), P.cyan[5])
    cg.paint(M.rect(cx - 1, cy - 40, 3, 70), "#ffffff")
    # console glows: small CRT, toggle LEDs
    misc = room.layer("console_glow", z=5, emissive=True)
    for i in range(5):
        misc.paint(M.rect(32 + i * 14, 199, 4, 1), P.green[2] if i != 2 else P.red[2])


def add_lights(room):
    room.light("window", WIN[0], WIN[1], "#8090d0", energy=0.9, scale=2.2, height=80)
    room.light("core", CORE[0], CORE[1], "#48d8e8", energy=1.3, scale=1.8, height=50, flicker="pulse")
    room.light("console_lamp", 240, 190, "#ffb860", energy=0.55, scale=2.6, height=60, flicker="fire_soft")
    room.light("lever", 460, 130, "#ff4030", energy=0.4, scale=0.4, height=20)
    room.light("year", 105, 133, "#ff9040", energy=0.5, scale=0.5, height=15, flicker="neon")
    room.emit_particles("Dust", "dust", (120, 30, 240, 180), color="#ffe0b0", amount=16, z=6)


def add_hotspots(room):
    cx, cy, r = WIN
    room.hotspot("fenster", [(cx + (r + 4) * np.cos(a), cy + (r + 4) * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)])
    room.hotspot("anzeigen", [(64, 70), (96, 34), (134, 40), (140, 116), (150, 146), (60, 146)])
    room.hotspot("kern", (CORE[0] - 34, CORE[1] - 62, 68, 140))
    room.hotspot("hebel", (436, 118, 40, 126))
    room.hotspot("luke", [(34 + 40 * np.cos(a), 150 + 68 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)])
    for (dest, _l, _y), x in zip(DIAL, DIAL_X):
        room.hotspot(f"ziel-{dest}", (x, 192, PW, 38))
