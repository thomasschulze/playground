import { DIR_X, DIR_Y, distanceToRect } from '../core/geometry.js';

/**
 * Navigation helpers shared by order, harvest, AI and command logic.
 * Units move tile-to-tile; `nav` holds the current goal and path.
 */

/** Start tile for a new path: the tile the unit is heading to, or the one it stands on. */
export function navStartTile(u) {
  return u.nextTile >= 0 ? u.nextTile : u.tile;
}

/**
 * Sets a ground goal tile (path computed asynchronously by the movement system),
 * or an air goal position for flying units.
 * @param {import('../World.js').World} world
 */
export function setDestination(world, u, goalTile, avoid = false) {
  if (u.isAir || u.moveClass === 'beast') {
    const c = world.map.tileCenter(goalTile);
    u.nav = { goal: goalTile, path: null, idx: 0, needsPath: false, wait: 0, repaths: 0, avoid, airX: c.x, airY: c.y };
    if (u.moveClass === 'beast') u.nav.needsPath = true;
    return;
  }
  u.nav = { goal: goalTile, path: null, idx: 0, needsPath: true, wait: 0, repaths: 0, avoid };
}

/** Sets a precise air destination. */
export function setAirDestination(u, x, y) {
  u.nav = { goal: -1, path: null, idx: 0, needsPath: false, wait: 0, repaths: 0, avoid: false, airX: x, airY: y };
}

/** Stops at the next tile centre. */
export function haltNav(u) {
  if (!u.nav) return;
  if (u.isAir || u.nextTile < 0) {
    u.nav = null;
    return;
  }
  u.nav.path = [];
  u.nav.idx = 0;
  u.nav.needsPath = false;
}

/** Drops the current order and target and makes the current position the guard post. */
export function holdPosition(u) {
  u.order = null;
  u.targetId = 0;
  u.guardX = u.x;
  u.guardY = u.y;
}

/** True when the unit stands still at a tile centre with no navigation. */
export function isNavIdle(u) {
  return !u.nav && u.nextTile < 0;
}

/** Edge distance from a unit to an entity (buildings: distance to footprint). */
export function distanceTo(u, e) {
  if (e.kind === 'building') return distanceToRect(u.x, u.y, e.tx, e.ty, e.w, e.h);
  return Math.hypot(e.x - u.x, e.y - u.y);
}

/** Distance between two arbitrary entities' edges. */
export function entityDistance(a, b) {
  if (a.kind === 'building' && b.kind === 'building') {
    return distanceToRect(a.x, a.y, b.tx, b.ty, b.w, b.h);
  }
  if (a.kind === 'building') return distanceToRect(b.x, b.y, a.tx, a.ty, a.w, a.h);
  return distanceTo(a, b);
}

/**
 * Nearest tile (ring search) around (x,y) that is passable for moveClass and free of
 * ground units. Optionally rejects tiles via `reject(i)`.
 * @returns {number} tile index or -1
 */
export function nearestFreeTile(world, x, y, moveClass, maxR = 6, reject = null) {
  const map = world.map;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let r = 0; r <= maxR; r++) {
    let best = -1;
    let bestD = Infinity;
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
        const tx = cx + ox;
        const ty = cy + oy;
        if (!map.inBounds(tx, ty)) continue;
        const i = map.idx(tx, ty);
        if (!map.isPassable(i, moveClass) || map.unitAt[i] !== 0) continue;
        if (reject && reject(i)) continue;
        const d = ox * ox + oy * oy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/**
 * Best passable tile adjacent to a building footprint (closest to the unit).
 * Occupied tiles are accepted but penalised.
 */
export function tileNextToBuilding(world, u, b) {
  const map = world.map;
  let best = -1;
  let bestScore = Infinity;
  for (let y = b.ty - 1; y <= b.ty + b.h; y++) {
    for (let x = b.tx - 1; x <= b.tx + b.w; x++) {
      if (x >= b.tx && x < b.tx + b.w && y >= b.ty && y < b.ty + b.h) continue;
      if (!map.inBounds(x, y)) continue;
      const i = map.idx(x, y);
      if (!map.isPassable(i, u.moveClass)) continue;
      const occ = map.unitAt[i];
      let score = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y);
      if (occ !== 0 && occ !== u.id) score += 6;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
  }
  return best;
}

/** Tile index nearest to an entity that a unit could stand on to reach it. */
export function approachTile(world, u, target) {
  if (target.kind === 'building') {
    const t = tileNextToBuilding(world, u, target);
    if (t >= 0) return t;
    return world.map.tileIndexAt(target.x, target.y);
  }
  return world.map.tileIndexAt(target.x, target.y);
}

/** Free passable neighbour tile of `tile` (for nudging), avoiding `avoidSet`. */
export function freeNeighbour(world, tile, moveClass, avoidSet) {
  const map = world.map;
  const w = map.w;
  const x = tile % w;
  const y = (tile / w) | 0;
  const start = world.rng.int(0, 7);
  for (let k = 0; k < 8; k++) {
    const d = (start + k) % 8;
    const nx = x + DIR_X[d];
    const ny = y + DIR_Y[d];
    if (!map.inBounds(nx, ny)) continue;
    const ni = ny * w + nx;
    if (avoidSet && avoidSet.has(ni)) continue;
    if (!map.isPassable(ni, moveClass) || map.unitAt[ni] !== 0) continue;
    if (d >= 4 && (!map.isPassable(y * w + nx, moveClass) || !map.isPassable(ny * w + x, moveClass))) continue;
    return ni;
  }
  return -1;
}
