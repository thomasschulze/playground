import { BinaryHeap } from './BinaryHeap.js';
import { DIR_X, DIR_Y } from '../core/geometry.js';

const SQRT2 = Math.SQRT2;
const MOVE_CLASSES = ['foot', 'wheel', 'track', 'beast'];

/**
 * Grid A* (8 directions, no corner cutting) with per-movement-class costs,
 * plus static connectivity labels (terrain only) for fast unreachable detection.
 */
export class Pathfinder {
  /** @param {import('../map/GameMap.js').GameMap} map */
  constructor(map) {
    this.map = map;
    const n = map.w * map.h;
    this.g = new Float64Array(n);
    this.parent = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.generation = 0;
    this.heap = new BinaryHeap(2048);
    /** @type {Record<string, Int32Array>} */
    this.components = {};
  }

  /** Recompute connectivity labels (call after terrain changes). */
  rebuildComponents() {
    for (const mc of MOVE_CLASSES) this.components[mc] = this.labelComponents(mc);
  }

  /** @returns {Int32Array} component id per tile (0 = impassable). */
  labelComponents(moveClass) {
    const { w, h } = this.map;
    const labels = new Int32Array(w * h);
    const stack = [];
    let next = 0;
    for (let i = 0; i < w * h; i++) {
      if (labels[i] || this.map.terrainSpeed(i, moveClass) <= 0) continue;
      next++;
      labels[i] = next;
      stack.push(i);
      while (stack.length) {
        const c = stack.pop();
        const cx = c % w;
        const cy = (c / w) | 0;
        for (let d = 0; d < 8; d++) {
          const nx = cx + DIR_X[d];
          const ny = cy + DIR_Y[d];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (labels[ni] || this.map.terrainSpeed(ni, moveClass) <= 0) continue;
          if (d >= 4 && (this.map.terrainSpeed(cy * w + nx, moveClass) <= 0 || this.map.terrainSpeed(ny * w + cx, moveClass) <= 0)) continue;
          labels[ni] = next;
          stack.push(ni);
        }
      }
    }
    return labels;
  }

  /** Static component of tile i for a movement class (0 = impassable). */
  componentOf(moveClass, i) {
    if (moveClass === 'air') return 1;
    if (!this.components[moveClass]) this.components[moveClass] = this.labelComponents(moveClass);
    return this.components[moveClass][i];
  }

  /**
   * If `goal` is not statically reachable from `start`, returns the closest tile to
   * `goal` that is in the same component as `start`; otherwise returns `goal`.
   */
  reachableGoal(start, goal, moveClass) {
    const comp = this.componentOf(moveClass, start);
    if (!comp || this.componentOf(moveClass, goal) === comp) return goal;
    const { w } = this.map;
    const labels = this.components[moveClass];
    const gx = goal % w;
    const gy = (goal / w) | 0;
    let best = start;
    let bestD = Infinity;
    for (let i = 0; i < labels.length; i++) {
      if (labels[i] !== comp) continue;
      const dx = (i % w) - gx;
      const dy = ((i / w) | 0) - gy;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  heuristic(a, b) {
    const w = this.map.w;
    const dx = Math.abs((a % w) - (b % w));
    const dy = Math.abs(((a / w) | 0) - ((b / w) | 0));
    return 0.9 * (Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy));
  }

  /**
   * Finds a path of tile indices from start (exclusive) to goal (inclusive).
   * When the goal is blocked/unreachable, returns a path to the closest reachable tile.
   * @param {number} start tile index
   * @param {number} goal tile index
   * @param {string} moveClass
   * @param {{extraCost?: (i:number)=>number, maxNodes?: number}} [opts]
   * @returns {number[]} empty when already there or no progress possible
   */
  findPath(start, goal, moveClass, opts = {}) {
    if (start === goal) return [];
    const map = this.map;
    const w = map.w;
    const h = map.h;
    goal = this.reachableGoal(start, goal, moveClass);
    if (start === goal) return [];
    if (++this.generation >= 0xffffffff) {
      this.generation = 1;
      this.seen.fill(0);
      this.closed.fill(0);
    }
    const gen = this.generation;
    const heap = this.heap;
    const g = this.g;
    const parent = this.parent;
    const seen = this.seen;
    const closed = this.closed;
    const extra = opts.extraCost;
    const maxNodes = opts.maxNodes || w * h;
    heap.clear();
    g[start] = 0;
    seen[start] = gen;
    parent[start] = -1;
    let best = start;
    let bestH = this.heuristic(start, goal);
    heap.push(start, bestH);
    let expanded = 0;
    while (heap.size > 0) {
      const cur = heap.pop();
      if (closed[cur] === gen) continue;
      if (cur === goal) {
        best = cur;
        break;
      }
      closed[cur] = gen;
      if (++expanded > maxNodes) break;
      const cx = cur % w;
      const cy = (cur / w) | 0;
      const gc = g[cur];
      for (let d = 0; d < 8; d++) {
        const nx = cx + DIR_X[d];
        const ny = cy + DIR_Y[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (closed[ni] === gen) continue;
        const sp = map.speedAt(ni, moveClass);
        if (sp <= 0) continue;
        if (d >= 4 && (map.speedAt(cy * w + nx, moveClass) <= 0 || map.speedAt(ny * w + cx, moveClass) <= 0)) continue;
        let cost = (d >= 4 ? SQRT2 : 1) / sp;
        if (extra) cost += extra(ni);
        const ng = gc + cost;
        if (seen[ni] !== gen || ng < g[ni]) {
          seen[ni] = gen;
          g[ni] = ng;
          parent[ni] = cur;
          const hh = this.heuristic(ni, goal);
          heap.push(ni, ng + hh);
          if (hh < bestH) {
            bestH = hh;
            best = ni;
          }
        }
      }
    }
    if (best === start) return [];
    const path = [];
    for (let c = best; c !== start && c !== -1; c = parent[c]) path.push(c);
    path.reverse();
    return path;
  }
}
