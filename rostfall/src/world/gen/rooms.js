import { T } from '../../data/tiles.js';
import { Level } from '../level.js';
import { RNG } from '../../core/rng.js';
import { fbm } from '../../core/noise.js';

/** Räume per BSP + Gänge; liefert Räume in Reihenfolge (erster = Start, größter hinterer = Boss/Treppe). */
export function generateRooms({ id, name, w, h, depth, seed, biome, floorTile, wallTile, altFloor, bossRoom }) {
  const rng = new RNG(seed);
  const L = new Level({ id, name, biome, w, h, depth, seed });
  L.tiles.fill(wallTile);
  const rooms = [];
  const split = (x, y, ww, hh, d) => {
    const minLeaf = 14;
    if (d > 4 || (ww < minLeaf * 1.6 && hh < minLeaf * 1.6) || (d > 1 && rng.chance(0.12))) {
      const rw = rng.int(6, Math.max(6, Math.min(13, ww - 3))), rh = rng.int(5, Math.max(5, Math.min(10, hh - 3)));
      const rx = x + rng.int(1, Math.max(1, ww - rw - 1)), ry = y + rng.int(1, Math.max(1, hh - rh - 1));
      if (rx + rw < w - 1 && ry + rh < h - 1) rooms.push({ x: rx, y: ry, w: rw, h: rh, cx: rx + (rw >> 1), cy: ry + (rh >> 1) });
      return;
    }
    const horiz = ww < hh ? true : hh < ww ? false : rng.chance(0.5);
    if (horiz) { const s = rng.int(Math.floor(hh * 0.4), Math.floor(hh * 0.6)); split(x, y, ww, s, d + 1); split(x, y + s, ww, hh - s, d + 1); }
    else { const s = rng.int(Math.floor(ww * 0.4), Math.floor(ww * 0.6)); split(x, y, s, hh, d + 1); split(x + s, y, ww - s, hh, d + 1); }
  };
  split(1, 1, w - 2, h - 2, 0);
  // Räume graben
  const dig = (x, y, t) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) L.tiles[y * w + x] = t; };
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) dig(x, y, (altFloor && fbm(x, y, 4, seed) > 0.5) ? altFloor : floorTile);
  }
  // Gänge: jeden Raum mit nächstem verbinden (Minimal-Spannbaum-artig)
  const linked = [rooms[0]], rest = rooms.slice(1);
  const corridor = (a, b) => {
    let x = a.cx, y = a.cy;
    const horizFirst = rng.chance(0.5);
    const wide = rng.chance(0.4);
    const step = (tx, ty) => {
      while (x !== tx) { x += Math.sign(tx - x); dig(x, y, floorTile); if (wide) dig(x, y + 1, floorTile); }
      while (y !== ty) { y += Math.sign(ty - y); dig(x, y, floorTile); if (wide) dig(x + 1, y, floorTile); }
    };
    if (horizFirst) { step(b.cx, y); step(b.cx, b.cy); } else { step(x, b.cy); step(b.cx, b.cy); }
  };
  while (rest.length) {
    let bi = 0, bj = 0, bd = 1e9;
    rest.forEach((r, i) => linked.forEach((l, j) => { const d = Math.abs(r.cx - l.cx) + Math.abs(r.cy - l.cy); if (d < bd) { bd = d; bi = i; bj = j; } }));
    const r = rest.splice(bi, 1)[0];
    corridor(linked[bj], r);
    linked.push(r);
  }
  // zusätzliche Rundgänge
  for (let k = 0; k < 3 && rooms.length > 4; k++) corridor(rng.pick(rooms), rng.pick(rooms));
  // Start = erster Raum links oben; Ziel = am weitesten entfernter Raum
  const start = rooms[0];
  let far = rooms[0], fd = -1;
  for (const r of rooms) { const d = Math.abs(r.cx - start.cx) + Math.abs(r.cy - start.cy); if (d > fd) { fd = d; far = r; } }
  if (bossRoom) { // Bossraum vergrößern
    const bw = 15, bh = 11;
    const bx = Math.max(2, Math.min(w - bw - 2, far.cx - (bw >> 1))), by = Math.max(2, Math.min(h - bh - 2, far.cy - (bh >> 1)));
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) dig(x, y, floorTile);
    far = { x: bx, y: by, w: bw, h: bh, cx: bx + (bw >> 1), cy: by + (bh >> 1), boss: true };
    rooms.push(far);
    corridor(far, rooms.reduce((best, r) => (r !== far && Math.abs(r.cx - far.cx) + Math.abs(r.cy - far.cy) < Math.abs(best.cx - far.cx) + Math.abs(best.cy - far.cy) ? r : best), rooms[0]));
  }
  L.meta = { rooms };
  return { level: L, rooms, start, far, rng };
}
