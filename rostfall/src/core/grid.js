import { DIRS8, DIRS4 } from './constants.js';

/** Bresenham-Linie, inklusive Start und Ende. */
export function line(x0, y0, x1, y1) {
  const pts = [];
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (;;) {
    pts.push({ x, y });
    if (x === x1 && y === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return pts;
}

/** Sichtlinie: kein undurchsichtiges Feld zwischen den Endpunkten. */
export function hasLOS(level, x0, y0, x1, y1) {
  const l = line(x0, y0, x1, y1);
  for (let i = 1; i < l.length - 1; i++) if (level.isOpaque(l[i].x, l[i].y)) return false;
  return true;
}

/** Rekursives Shadowcasting. visit(x,y) wird für jedes sichtbare Feld aufgerufen. */
export function fov(level, ox, oy, radius, visit) {
  visit(ox, oy);
  const r2 = radius * radius;
  for (let o = 0; o < 8; o++) {
    const xx = [1, 0, 0, -1, -1, 0, 0, 1][o], xy = [0, 1, -1, 0, 0, -1, 1, 0][o];
    const yx = [0, 1, 1, 0, 0, -1, -1, 0][o], yy = [1, 0, 0, 1, -1, 0, 0, -1][o];
    cast(1, 1.0, 0.0, xx, xy, yx, yy);
  }
  function cast(row, start, end, xx, xy, yx, yy) {
    if (start < end) return;
    let newStart = start;
    for (let j = row; j <= radius; j++) {
      let blocked = false;
      for (let dx = -j, dy = -j; dx <= 0; dx++) {
        const cx = ox + dx * xx + dy * xy, cy = oy + dx * yx + dy * yy;
        const lS = (dx - 0.5) / (dy + 0.5), rS = (dx + 0.5) / (dy - 0.5);
        if (start < rS) continue;
        if (end > lS) break;
        if (dx * dx + dy * dy <= r2 + radius) visit(cx, cy);
        const opaque = level.isOpaque(cx, cy);
        if (blocked) {
          if (opaque) { newStart = rS; continue; }
          blocked = false; start = newStart;
        } else if (opaque && j < radius) {
          blocked = true;
          cast(j + 1, start, lS, xx, xy, yx, yy);
          newStart = rS;
        }
      }
      if (blocked) break;
    }
  }
}

/** Kleiner Binär-Heap für A*. */
class Heap {
  constructor() { this.a = []; }
  push(n, p) { const a = this.a; a.push([n, p]); let i = a.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (a[q][1] <= a[i][1]) break; [a[q], a[i]] = [a[i], a[q]]; i = q; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < a.length && a[l][1] < a[m][1]) m = l; if (r < a.length && a[r][1] < a[m][1]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top[0]; }
  get size() { return this.a.length; }
}

/**
 * A* auf dem Raster, 8 Richtungen, keine Diagonalen durch Ecken.
 * passable(x,y) entscheidet über Begehbarkeit; das Ziel selbst darf blockiert sein, wenn goalOK.
 */
export function findPath(level, sx, sy, gx, gy, passable, { maxNodes = 2500, goalAdjacent = false, allowGoal = false } = {}) {
  const w = level.w;
  const key = (x, y) => y * w + x;
  const open = new Heap();
  const g = new Map([[key(sx, sy), 0]]);
  const from = new Map();
  const h = (x, y) => Math.max(Math.abs(x - gx), Math.abs(y - gy));
  open.push(key(sx, sy), h(sx, sy));
  let nodes = 0;
  const isGoal = (x, y) => (goalAdjacent ? Math.max(Math.abs(x - gx), Math.abs(y - gy)) <= 1 && !(x === gx && y === gy) : x === gx && y === gy);
  while (open.size && nodes++ < maxNodes) {
    const cur = open.pop();
    const cx = cur % w, cy = (cur / w) | 0;
    if (isGoal(cx, cy)) {
      const path = [];
      let k = cur;
      while (k !== key(sx, sy)) { path.push({ x: k % w, y: (k / w) | 0 }); k = from.get(k); }
      return path.reverse();
    }
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (!level.inBounds(nx, ny)) continue;
      const atGoal = nx === gx && ny === gy;
      if (!passable(nx, ny) && !(atGoal && !goalAdjacent && allowGoal)) continue;
      if (dx !== 0 && dy !== 0 && (!level.isWalkable(cx + dx, cy) || !level.isWalkable(cx, cy + dy))) continue;
      const ng = g.get(cur) + (dx !== 0 && dy !== 0 ? 1.01 : 1);
      const nk = key(nx, ny);
      if (g.has(nk) && g.get(nk) <= ng) continue;
      g.set(nk, ng); from.set(nk, cur);
      open.push(nk, ng + h(nx, ny));
    }
  }
  return null;
}

/** Flutfüllung (BFS) von einem Punkt; liefert Karte Distanz→Feld für begehbare Felder. */
export function bfs(level, sx, sy, passable, maxDist = 999) {
  const w = level.w, dist = new Int16Array(level.w * level.h).fill(-1);
  const q = [[sx, sy]];
  dist[sy * w + sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i], d = dist[y * w + x];
    if (d >= maxDist) continue;
    for (const [dx, dy] of DIRS8) {
      const nx = x + dx, ny = y + dy;
      if (!level.inBounds(nx, ny) || dist[ny * w + nx] >= 0 || !passable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!level.isWalkable(x + dx, y) || !level.isWalkable(x, y + dy))) continue;
      dist[ny * w + nx] = d + 1;
      q.push([nx, ny]);
    }
  }
  return dist;
}
export { DIRS4 };
