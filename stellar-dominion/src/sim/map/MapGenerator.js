import { Terrain, RESOURCE_MAX } from '../../data/terrain.js';
import { BIOMES } from '../../data/biomes.js';
import { GameMap } from './GameMap.js';
import { createNoise } from '../core/noise.js';
import { Rng, mixSeed } from '../core/rng.js';
import { Pathfinder } from '../path/Pathfinder.js';
import { BinaryHeap } from '../path/BinaryHeap.js';
import { DIR_X, DIR_Y } from '../core/geometry.js';

/** Terrain fractions per biome (share of all tiles). */
const BIOME_SHAPE = {
  desert: { liquid: 0.03, mountain: 0.08, rock: 0.17, forest: 0.0, rough: 0.30, scale: 15 },
  ice:    { liquid: 0.09, mountain: 0.08, rock: 0.12, forest: 0.08, rough: 0.20, scale: 13 },
  jungle: { liquid: 0.10, mountain: 0.06, rock: 0.10, forest: 0.20, rough: 0.10, scale: 12 },
  moon:   { liquid: 0.06, mountain: 0.09, rock: 0.18, forest: 0.0, rough: 0.20, scale: 11 },
  lava:   { liquid: 0.12, mountain: 0.09, rock: 0.18, forest: 0.0, rough: 0.12, scale: 13 },
  toxic:  { liquid: 0.10, mountain: 0.07, rock: 0.12, forest: 0.13, rough: 0.12, scale: 12 },
  ashen:  { liquid: 0.09, mountain: 0.10, rock: 0.18, forest: 0.0, rough: 0.15, scale: 14 },
};

const DECOR_KINDS = {
  desert: ['bones', 'boulder', 'wreck', 'boulder'],
  ice: ['boulder', 'wreck', 'boulder'],
  jungle: ['ruin', 'boulder', 'boulder'],
  moon: ['crater', 'crater', 'boulder', 'wreck'],
  lava: ['boulder', 'crater', 'boulder'],
  toxic: ['bones', 'ruin', 'boulder'],
  ashen: ['wreck', 'ruin', 'crater', 'boulder'],
};

/**
 * Procedural, biome-aware map generation with guaranteed connectivity between
 * start zones for tracked vehicles.
 */
export class MapGenerator {
  /**
   * @param {{w:number,h:number,biome:string,seed:number,zones:{x:number,y:number,radius?:number}[],
   *          extraFields?:number, fieldRichness?:number}} spec
   */
  constructor(spec) {
    this.spec = spec;
    this.rng = new Rng(mixSeed(spec.seed, 0x51ed));
    this.noise = createNoise(spec.seed);
    this.noise2 = createNoise(mixSeed(spec.seed, 77));
    this.noise3 = createNoise(mixSeed(spec.seed, 991));
  }

  /** @returns {GameMap} */
  generate() {
    const { w, h, biome, seed } = this.spec;
    const map = new GameMap(w, h, biome, seed);
    this.map = map;
    map.zones = this.spec.zones.map((z) => ({ x: z.x, y: z.y, radius: z.radius ?? 7.5 }));
    this.shapeTerrain();
    this.flattenZones();
    this.ensureConnectivity();
    this.placeCrystalFields();
    this.placeDecor();
    map.initialResource.set(map.resource);
    return map;
  }

  /** Percentile threshold of a float array. */
  static percentile(values, p) {
    const sorted = Float64Array.from(values).sort();
    const i = Math.max(0, Math.min(sorted.length - 1, Math.floor(p * sorted.length)));
    return sorted[i];
  }

  shapeTerrain() {
    const map = this.map;
    const { w, h } = map;
    const shape = BIOME_SHAPE[map.biome] || BIOME_SHAPE.desert;
    const info = BIOMES[map.biome];
    const n = w * h;
    const height = new Float64Array(n);
    const moist = new Float64Array(n);
    const dunes = new Float64Array(n);
    const s = shape.scale;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wx = x + (this.noise3.fbm(x / 9, y / 9, 2) - 0.5) * 6;
        const wy = y + (this.noise3.fbm(x / 9 + 40, y / 9 + 40, 2) - 0.5) * 6;
        const i = y * w + x;
        height[i] = this.noise.fbm(wx / s, wy / s, 5);
        moist[i] = this.noise2.fbm(x / (s * 0.8), y / (s * 0.8), 4);
        dunes[i] = this.noise2.fbm(x / 5 + 100, y / 7 + 100, 3);
      }
    }
    const tLiquid = info.liquid ? MapGenerator.percentile(height, shape.liquid) : -1;
    const tMountain = MapGenerator.percentile(height, 1 - shape.mountain);
    const tRock = MapGenerator.percentile(height, 1 - shape.mountain - shape.rock);
    const tForest = info.forest && shape.forest > 0 ? MapGenerator.percentile(moist, 1 - shape.forest) : 2;
    const tRough = MapGenerator.percentile(dunes, 1 - shape.rough);
    for (let i = 0; i < n; i++) {
      let t = Terrain.GROUND;
      if (height[i] < tLiquid) t = Terrain.LIQUID;
      else if (height[i] >= tMountain) t = Terrain.MOUNTAIN;
      else if (height[i] >= tRock) t = Terrain.ROCK;
      else if (moist[i] >= tForest && height[i] > tLiquid + 0.02) t = Terrain.FOREST;
      else if (dunes[i] >= tRough) t = Terrain.ROUGH;
      map.terrain[i] = t;
    }
    this.removeSpeckles();
  }

  /** Removes isolated single tiles of mountain/liquid/forest for cleaner shapes. */
  removeSpeckles() {
    const map = this.map;
    const { w, h } = map;
    const copy = map.terrain.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const t = copy[i];
        if (t === Terrain.GROUND) continue;
        let same = 0;
        for (let d = 0; d < 4; d++) if (copy[i + DIR_X[d] + DIR_Y[d] * w] === t) same++;
        if (same === 0) map.terrain[i] = t === Terrain.MOUNTAIN ? Terrain.ROCK : Terrain.GROUND;
      }
    }
  }

  flattenZones() {
    const map = this.map;
    const w = map.w;
    for (const z of map.zones) {
      const outer = z.radius + 2.5;
      for (let y = Math.floor(z.y - outer); y <= Math.ceil(z.y + outer); y++) {
        for (let x = Math.floor(z.x - outer); x <= Math.ceil(z.x + outer); x++) {
          if (!map.inBounds(x, y)) continue;
          const i = y * w + x;
          const wobble = (this.noise3.value(x * 0.7, y * 0.7) - 0.5) * 1.5;
          const d = Math.hypot(x - z.x, y - z.y) + wobble;
          if (d <= z.radius) map.terrain[i] = Terrain.ROCK;
          else if (d <= outer) {
            const t = map.terrain[i];
            if (t === Terrain.MOUNTAIN || t === Terrain.LIQUID || t === Terrain.FOREST) map.terrain[i] = Terrain.GROUND;
          }
        }
      }
    }
  }

  /** Carves passages until every zone is reachable from zone 0 for tracked vehicles. */
  ensureConnectivity() {
    const map = this.map;
    const pf = new Pathfinder(map);
    for (let guard = 0; guard < 12; guard++) {
      const labels = pf.labelComponents('track');
      const z0 = map.zones[0];
      const base = labels[map.idx(z0.x, z0.y)];
      const disconnected = map.zones.find((z) => labels[map.idx(z.x, z.y)] !== base);
      if (!disconnected) return;
      this.carve(z0, disconnected);
    }
  }

  carve(a, b) {
    const map = this.map;
    const { w, h } = map;
    const n = w * h;
    const dist = new Float64Array(n).fill(Infinity);
    const parent = new Int32Array(n).fill(-1);
    const heap = new BinaryHeap(1024);
    const start = map.idx(a.x, a.y);
    const goal = map.idx(b.x, b.y);
    dist[start] = 0;
    heap.push(start, 0);
    while (heap.size) {
      const c = heap.pop();
      if (c === goal) break;
      const cx = c % w;
      const cy = (c / w) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = cx + DIR_X[d];
        const ny = cy + DIR_Y[d];
        if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
        const ni = ny * w + nx;
        const blocked = map.terrainSpeed(ni, 'track') <= 0;
        const nd = dist[c] + (blocked ? 9 : 1) + this.rng.next() * 0.2;
        if (nd < dist[ni]) {
          dist[ni] = nd;
          parent[ni] = c;
          heap.push(ni, nd);
        }
      }
    }
    for (let c = goal; c !== -1; c = parent[c]) {
      const cx = c % w;
      const cy = (c / w) | 0;
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x = cx + ox;
        const y = cy + oy;
        if (!map.inBounds(x, y)) continue;
        const i = y * w + x;
        const t = map.terrain[i];
        if (t === Terrain.MOUNTAIN) map.terrain[i] = Terrain.ROCK;
        else if (t === Terrain.LIQUID || t === Terrain.FOREST) map.terrain[i] = Terrain.GROUND;
      }
    }
  }

  placeCrystalFields() {
    const map = this.map;
    const { w, h } = map;
    const pf = new Pathfinder(map);
    const labels = pf.labelComponents('track');
    const z0 = map.zones[0];
    const mainComp = labels[map.idx(z0.x, z0.y)];
    const richness = this.spec.fieldRichness ?? 1;
    const fields = [];
    const cx = w / 2;
    const cy = h / 2;
    // one guaranteed field per zone, facing the map centre
    for (const z of map.zones) {
      const base = Math.atan2(cy - z.y, cx - z.x);
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const ang = base + this.rng.range(-1.1, 1.1);
        const d = z.radius + this.rng.range(3.5, 6.5);
        const fx = Math.round(z.x + Math.cos(ang) * d);
        const fy = Math.round(z.y + Math.sin(ang) * d);
        if (!this.fieldSpotOk(fx, fy, labels, mainComp, 2)) continue;
        fields.push(this.paintField(fx, fy, this.rng.range(2.6, 3.4), 1.0 * richness));
        placed = true;
      }
      if (!placed) {
        const spot = this.findFieldSpotNear(z.x, z.y, z.radius + 2, labels, mainComp);
        if (spot) fields.push(this.paintField(spot.x, spot.y, 3, richness));
      }
    }
    // extra fields scattered over the map
    const extra = this.spec.extraFields ?? Math.round((w * h) / 650);
    for (let k = 0, tries = 0; k < extra && tries < 600; tries++) {
      const fx = this.rng.int(3, w - 4);
      const fy = this.rng.int(3, h - 4);
      if (map.zones.some((z) => Math.hypot(z.x - fx, z.y - fy) < z.radius + 5)) continue;
      if (fields.some((f) => Math.hypot(f.x - fx, f.y - fy) < 8)) continue;
      if (!this.fieldSpotOk(fx, fy, labels, mainComp, 3)) continue;
      const withSpring = this.rng.chance(0.45);
      fields.push(this.paintField(fx, fy, this.rng.range(2.5, 4.2), richness * (withSpring ? 1.15 : 1)));
      if (withSpring) map.springs.push({ x: fx, y: fy });
      k++;
    }
    this.fields = fields;
  }

  fieldSpotOk(x, y, labels, comp, minCapable) {
    const map = this.map;
    if (!map.inBounds(x, y)) return false;
    const i = map.idx(x, y);
    if (labels[i] !== comp || !map.canHoldResource(i)) return false;
    let capable = 0;
    for (let d = 0; d < 8; d++) {
      const nx = x + DIR_X[d];
      const ny = y + DIR_Y[d];
      if (map.inBounds(nx, ny) && map.canHoldResource(map.idx(nx, ny))) capable++;
    }
    if (capable < minCapable + 3) return false;
    return !map.zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.radius + 1.5);
  }

  findFieldSpotNear(x, y, minDist, labels, comp) {
    for (let r = Math.ceil(minDist); r < 20; r++) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const fx = Math.round(x + Math.cos(a) * r);
        const fy = Math.round(y + Math.sin(a) * r);
        if (this.fieldSpotOk(fx, fy, labels, comp, 1)) return { x: fx, y: fy };
      }
    }
    return null;
  }

  paintField(fx, fy, radius, richness) {
    const map = this.map;
    const R = Math.ceil(radius + 1);
    for (let y = fy - R; y <= fy + R; y++) {
      for (let x = fx - R; x <= fx + R; x++) {
        if (!map.inBounds(x, y)) continue;
        const i = map.idx(x, y);
        if (!map.canHoldResource(i)) continue;
        if (map.zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.radius + 0.8)) continue;
        const d = Math.hypot(x - fx, y - fy) + (this.noise3.value(x * 0.9, y * 0.9) - 0.5) * 1.6;
        if (d > radius) continue;
        const amount = RESOURCE_MAX * Math.min(1, (0.3 + 0.75 * (1 - d / radius)) * richness) * (0.75 + 0.25 * this.noise2.value(x * 1.3, y * 1.3));
        map.resource[i] = Math.max(map.resource[i], Math.max(120, Math.round(amount)));
      }
    }
    return { x: fx, y: fy, radius };
  }

  placeDecor() {
    const map = this.map;
    const { w, h } = map;
    const kinds = DECOR_KINDS[map.biome] || DECOR_KINDS.desert;
    const count = Math.round((w * h) / 45);
    for (let k = 0, tries = 0; k < count && tries < count * 10; tries++) {
      const x = this.rng.int(0, w - 1);
      const y = this.rng.int(0, h - 1);
      const i = map.idx(x, y);
      const t = map.terrain[i];
      if (t === Terrain.LIQUID || t === Terrain.MOUNTAIN || t === Terrain.FOREST) continue;
      if (map.resource[i] > 0) continue;
      if (map.zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.radius + 1)) continue;
      map.decor.push({ kind: this.rng.pick(kinds), x: x + this.rng.range(0.2, 0.8), y: y + this.rng.range(0.2, 0.8), variant: this.rng.int(0, 3) });
      k++;
    }
  }
}
