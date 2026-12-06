/** Small math helpers in tile space. Angles: radians, 0 = east, +PI/2 = south. */

export const TAU = Math.PI * 2;

/** Shortest signed difference from angle a to angle b in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d <= -Math.PI) d += TAU;
  return d;
}

/** Normalises an angle to [0, TAU). */
export function normalizeAngle(a) {
  a %= TAU;
  return a < 0 ? a + TAU : a;
}

/** Rotates `current` towards `target` by at most `maxStep` radians. */
export function rotateToward(current, target, maxStep) {
  const d = angleDiff(current, target);
  if (Math.abs(d) <= maxStep) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(d) * maxStep);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Distance from a point to an axis-aligned rectangle (0 when inside). */
export function distanceToRect(px, py, rx, ry, rw, rh) {
  const cx = px < rx ? rx : px > rx + rw ? rx + rw : px;
  const cy = py < ry ? ry : py > ry + rh ? ry + rh : py;
  return Math.hypot(px - cx, py - cy);
}

/** 8-neighbourhood offsets: first 4 orthogonal, then 4 diagonal. */
export const DIR_X = [1, 0, -1, 0, 1, -1, -1, 1];
export const DIR_Y = [0, 1, 0, -1, 1, 1, -1, -1];

/**
 * Square-ring search around (cx, cy): visits rings r = minR..maxR (Chebyshev distance)
 * and, within a ring, cells in row-major order. Returns the first truthy `visit` result.
 * @template T
 * @param {number} cx @param {number} cy integer centre
 * @param {number} maxR
 * @param {(x:number, y:number, r:number) => T} visit
 * @param {number} [minR]
 * @returns {T|null}
 */
export function ringSearch(cx, cy, maxR, visit, minR = 0) {
  for (let r = minR; r <= maxR; r++) {
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
        const found = visit(cx + ox, cy + oy, r);
        if (found) return found;
      }
    }
  }
  return null;
}
