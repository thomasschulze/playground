// Renders the static terrain of a map once (per pixel): domain-warped tile borders,
// height field with top-left relief lighting and cast shadows, ordered dithering into
// the biome ramps, resource-stained ground, trees and decor doodads.

import { TILE } from '../../data/constants.js';
import { Terrain } from '../../data/terrain.js';
import { BIOMES } from '../../data/biomes.js';
import { createCanvas, context2d, packHex } from '../core/canvas.js';
import { NoiseTexture, BAYER4, worley, hash2 } from '../core/noise.js';
import { BIOME_PALETTES, stainRamp } from '../palette.js';
import { treeSprite, boulderSprite, craterSprite, bonesSprite, ruinSprite, wreckSprite } from './doodads.js';

const SHADOW_SLOPE = 0.075;

/** Tile-level distance (in tiles) from each tile of `type` to the nearest tile of another type. */
function distanceInside(terrain, w, h, type) {
  const dist = new Float32Array(w * h);
  const q = [];
  for (let i = 0; i < w * h; i++) {
    if (terrain[i] !== type) { dist[i] = 0; continue; }
    dist[i] = Infinity;
    const x = i % w, y = (i / w) | 0;
    const border = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && terrain[ny * w + nx] !== type;
    });
    if (border) { dist[i] = 1; q.push(i); }
  }
  for (let head = 0; head < q.length; head++) {
    const i = q[head];
    const x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  for (let i = 0; i < w * h; i++) if (dist[i] === Infinity) dist[i] = 6;
  return dist;
}

/** Precomputed cellular crack texture for rock plates. */
class CrackTexture {
  constructor(seed, size = 128, cell = 11) {
    this.size = size;
    this.edge = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const { f1, f2 } = worley(x / cell, y / cell, seed);
      this.edge[y * size + x] = f2 - f1;
    }
  }

  edgeAt(x, y) {
    return this.edge[((y | 0) & (this.size - 1)) * this.size + ((x | 0) & (this.size - 1))];
  }
}

export class TerrainRenderer {
  /** @returns {{canvas, liquidMask, liquidKind, minimap: Uint32Array, crystalKey}} */
  render(map) {
    const { w, h, terrain } = map;
    const biomeKey = BIOME_PALETTES[map.biome] ? map.biome : 'desert';
    const pal = BIOME_PALETTES[biomeKey];
    const bio = BIOMES[biomeKey];
    const seed = (map.seed | 0) || 1;
    const T = TILE;
    const W = w * T, H = h * T, N = W * H;
    const crystalKey = bio.resource;
    const pack = (r) => Uint32Array.from(r.map((c) => packHex(c)));
    const ramps = [];
    ramps[Terrain.GROUND] = pack(pal.ground);
    ramps[Terrain.ROUGH] = pack(pal.rough);
    ramps[Terrain.ROCK] = pack(pal.rock);
    ramps[Terrain.MOUNTAIN] = pack(pal.mountain);
    ramps[Terrain.LIQUID] = pack(pal.liquid);
    ramps[Terrain.FOREST] = pack(pal.ground);
    const stain = pack(stainRamp(biomeKey, crystalKey));
    const initRes = map.initialResource || map.resource;

    const nWarpA = new NoiseTexture(seed + 1, 256, 32, 3);
    const nWarpB = new NoiseTexture(seed + 2, 256, 32, 3);
    const nFine = new NoiseTexture(seed + 3, 128, 4, 2);
    const nMid = new NoiseTexture(seed + 4, 256, 16, 4);
    const cracks = new CrackTexture(seed + 5);
    const distM = distanceInside(terrain, w, h, Terrain.MOUNTAIN);
    const distL = distanceInside(terrain, w, h, Terrain.LIQUID);

    const sampleTile = (arr, fx, fy) => {
      const x = Math.max(0, Math.min(w - 1.001, fx - 0.5)), y = Math.max(0, Math.min(h - 1.001, fy - 0.5));
      const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
      const x1 = Math.min(w - 1, xi + 1), y1 = Math.min(h - 1, yi + 1);
      const a = arr[yi * w + xi], b = arr[yi * w + x1], c = arr[y1 * w + xi], d = arr[y1 * w + x1];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };

    // ---- pass 1: warped terrain id, height, stain
    const tid = new Uint8Array(N);
    const hgt = new Float32Array(N);
    const stained = new Uint8Array(N);
    const aux = new Float32Array(N);
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const i = py * W + px;
        const wx = (nWarpA.sample(px, py) - 0.5) * 16 + (nFine.at(px, py) - 0.5) * 3;
        const wy = (nWarpB.sample(px, py) - 0.5) * 16 + (nFine.at(px + 61, py + 17) - 0.5) * 3;
        const sx = px + wx, sy = py + wy;
        // Bilinear "vote" between the four nearest tile centres → rounded, organic borders.
        let fx = sx / T - 0.5, fy = sy / T - 0.5;
        if (fx < 0) fx = 0; else if (fx > w - 1) fx = w - 1;
        if (fy < 0) fy = 0; else if (fy > h - 1) fy = h - 1;
        const x0 = Math.min(w - 2, Math.floor(fx)), y0 = Math.min(h - 2, Math.floor(fy));
        const ax = fx - x0, ay = fy - y0;
        const i00 = y0 * w + x0, i10 = i00 + 1, i01 = i00 + w, i11 = i01 + 1;
        const t00 = terrain[i00], t10 = terrain[i10], t01 = terrain[i01], t11 = terrain[i11];
        const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
        let t = t00, best = -1;
        for (const cand of [t00, t10, t01, t11]) {
          const sc = (t00 === cand ? w00 : 0) + (t10 === cand ? w10 : 0) + (t01 === cand ? w01 : 0) + (t11 === cand ? w11 : 0);
          if (sc > best) { best = sc; t = cand; }
        }
        tid[i] = t;
        if (initRes && (t === Terrain.GROUND || t === Terrain.ROUGH)) {
          const st = (initRes[i00] > 0 ? w00 : 0) + (initRes[i10] > 0 ? w10 : 0) + (initRes[i01] > 0 ? w01 : 0) + (initRes[i11] > 0 ? w11 : 0);
          if (st + (nFine.at(px + 7, py + 3) - 0.5) * 0.3 > 0.42) stained[i] = 1;
        }
        let z;
        switch (t) {
          case Terrain.ROUGH: {
            const ph = (px * 0.5 + py * 0.3) / 5 + nMid.sample(px * 0.5, py * 0.5) * 12;
            const saw = ph - Math.floor(ph);
            const amp = Math.max(0, nWarpA.sample(px * 2.1, py * 2.1) - 0.3) * 0.35;
            z = 1.0 + (saw < 0.7 ? saw / 0.7 : (1 - saw) / 0.3) * amp + (nMid.sample(px * 1.5, py * 1.5) - 0.5) * 0.12;
            break;
          }
          case Terrain.ROCK: z = 1.45 + nMid.sample(px, py) * 0.06; break;
          case Terrain.MOUNTAIN: {
            const dm = sampleTile(distM, sx / T, sy / T);
            const rn = 1 - Math.abs(nMid.sample(px * 0.8, py * 0.8) * 2 - 1);
            const rn2 = 1 - Math.abs(nMid.sample(px * 1.9 + 40, py * 1.9) * 2 - 1);
            z = 1.6 + Math.min(dm, 3.5) * 0.55 + rn * 1.1 + rn2 * 0.35 + (nFine.at(px, py) - 0.5) * 0.08;
            aux[i] = dm;
            break;
          }
          case Terrain.LIQUID: {
            const dl = sampleTile(distL, sx / T, sy / T);
            aux[i] = dl;
            z = bio.liquid === 'chasm' ? 0.2 - Math.min(dl, 3) * 0.3 : 0.75;
            break;
          }
          default: z = 1.0 + (nMid.sample(px, py) - 0.5) * 0.05;
        }
        hgt[i] = z;
      }
    }

    // ---- pass 2: cast shadows from the top-left
    const shadowH = new Float32Array(N);
    const shadowed = new Uint8Array(N);
    for (let py = 1; py < H; py++) {
      for (let px = 1; px < W; px++) {
        const i = py * W + px, j = i - W - 1;
        const s = Math.max(hgt[j], shadowH[j]) - SHADOW_SLOPE;
        shadowH[i] = s;
        if (s > hgt[i] + 0.03) shadowed[i] = 1;
      }
    }

    // ---- pass 3: colour
    const data = new Uint32Array(N);
    const liquidKind = bio.liquid;
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const i = py * W + px;
        const t = tid[i];
        const xl = px > 0 ? i - 1 : i, xr = px < W - 1 ? i + 1 : i;
        const yu = py > 0 ? i - W : i, yd = py < H - 1 ? i + W : i;
        const relief = (hgt[xr] - hgt[xl]) + (hgt[yd] - hgt[yu]);
        const xl2 = px > 1 ? i - 2 : xl, xr2 = px < W - 2 ? i + 2 : xr, yu2 = py > 1 ? i - 2 * W : yu, yd2 = py < H - 2 ? i + 2 * W : yd;
        const reliefWide = (hgt[xr2] - hgt[xl2]) + (hgt[yd2] - hgt[yu2]);
        const fine = nFine.at(px, py) - 0.5;
        const mid = nMid.sample(px, py) - 0.5;
        let ramp = ramps[t];
        let v;
        let dither = 0.85;
        switch (t) {
          case Terrain.GROUND:
            v = 0.5 + mid * 0.42 + fine * 0.22 + relief * 0.9;
            break;
          case Terrain.ROUGH:
            v = 0.45 + reliefWide * 1.6 + mid * 0.25 + fine * 0.15;
            break;
          case Terrain.ROCK: {
            const e = cracks.edgeAt(px, py);
            v = 0.5 + mid * 0.3 + fine * 0.2 + relief * 0.75;
            if (e < 0.06) v -= 0.3;
            else if (e < 0.12) v += 0.08;
            break;
          }
          case Terrain.MOUNTAIN:
            v = 0.45 + reliefWide * 1.25 + relief * 0.5 + mid * 0.12 + fine * 0.12 + Math.sin(hgt[i] * 9) * 0.04;
            break;
          case Terrain.LIQUID: {
            const dl = aux[i];
            dither = 0.7;
            if (liquidKind === 'lava') v = 0.32 + Math.min(dl, 3) * 0.14 + mid * 0.5 + fine * 0.15;
            else if (liquidKind === 'chasm') v = 0.55 - Math.min(dl, 2.5) * 0.22 + fine * 0.08 + relief * 0.4;
            else v = 0.62 - Math.min(dl, 3) * 0.13 + mid * 0.25 + fine * 0.1;
            const shore = tid[xl] !== t || tid[xr] !== t || tid[yu] !== t || tid[yd] !== t;
            if (shore) v = liquidKind === 'lava' ? 0.05 : liquidKind === 'chasm' ? 0.75 : 0.93;
            break;
          }
          case Terrain.FOREST:
            v = 0.3 + mid * 0.35 + fine * 0.25;
            break;
          default:
            v = 0.5;
        }
        if ((t === Terrain.GROUND || t === Terrain.ROUGH) && !stained[i]) {
          // sparse pebbles: dark speck with a lit pixel to its upper-left
          const hq = nFine.at(px * 7 + 3, py * 5 + 1);
          if (hq > 0.93 && ((px * 31 + py * 17) & 7) === 0) v -= 0.3;
          else if (px < W - 1 && py < H - 1 && nFine.at((px + 1) * 7 + 3, (py + 1) * 5 + 1) > 0.93 && (((px + 1) * 31 + (py + 1) * 17) & 7) === 0) v += 0.18;
        }
        if (stained[i]) { ramp = stain; v += 0.04; }
        if (shadowed[i]) v -= t === Terrain.LIQUID ? 0.12 : 0.24;
        const n = ramp.length;
        const b = BAYER4[((py & 3) << 2) | (px & 3)] - 0.5;
        let idx = Math.floor(v * n + b * dither);
        if (idx < 0) idx = 0; else if (idx >= n) idx = n - 1;
        data[i] = ramp[idx];
      }
    }

    const canvas = createCanvas(W, H);
    const g = context2d(canvas);
    const img = g.createImageData(W, H);
    new Uint32Array(img.data.buffer).set(data);
    g.putImageData(img, 0, 0);

    this._drawDoodads(g, map, biomeKey, pal, bio, seed);

    const minimap = this._minimapColors(g, w, h);
    let liquidMask = null;
    if (liquidKind === 'water' || liquidKind === 'lava' || liquidKind === 'acid') {
      liquidMask = createCanvas(W, H);
      const mg = context2d(liquidMask);
      const mimg = mg.createImageData(W, H);
      const md = new Uint32Array(mimg.data.buffer);
      for (let i = 0; i < N; i++) if (tid[i] === Terrain.LIQUID) md[i] = 0xffffffff;
      mg.putImageData(mimg, 0, 0);
    }
    return { canvas, liquidMask, liquidKind, minimap, crystalKey, biomeKey };
  }

  _drawDoodads(g, map, biomeKey, pal, bio, seed) {
    const T = TILE;
    const items = [];
    const forestKind = bio.forest || 'jungle';
    const trees = [];
    const treeRamp = pal.forest;
    for (let v = 0; v < 6; v++) trees.push(treeSprite(forestKind, treeRamp, v + seed * 3));
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        if (map.terrain[ty * map.w + tx] !== Terrain.FOREST) continue;
        const count = 3;
        for (let k = 0; k < count; k++) {
          const hx = hash2(tx * 3 + k, ty, seed + 101), hy = hash2(tx, ty * 3 + k, seed + 202);
          const x = tx * T + 3 + hx * (T - 6), y = ty * T + 4 + hy * (T - 6);
          items.push({ y, draw: () => trees[Math.floor(hash2(tx, ty + k * 7, seed) * trees.length)].draw(g, x, y) });
        }
      }
    }
    const rockRamp = pal.rock.length ? pal.mountain.slice(1, 7) : pal.rock;
    const cache = new Map();
    const get = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
    for (const d of map.decor || []) {
      const x = d.x * T, y = d.y * T;
      const v = d.variant | 0;
      let spr;
      switch (d.kind) {
        case 'boulder': spr = get('b' + (v % 6), () => boulderSprite(rockRamp, v % 6)); break;
        case 'crater': spr = get('c' + (v % 6), () => craterSprite(pal.ground, v % 6)); break;
        case 'wreck': spr = get('w' + (v % 16), () => wreckSprite(v % 16)); break;
        case 'bones': spr = get('o' + (v % 3), () => bonesSprite(v % 3)); break;
        case 'ruin': spr = get('r' + (v % 4), () => ruinSprite(v % 4)); break;
        default: continue;
      }
      items.push({ y: d.kind === 'crater' ? -1e6 + y : y, draw: () => spr.draw(g, x, y) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
  }

  _minimapColors(g, w, h) {
    const T = TILE;
    const img = g.getImageData(0, 0, w * T, h * T);
    const d = img.data;
    const out = new Uint32Array(w * h);
    const W = w * T;
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let y = ty * T + 2; y < ty * T + T; y += 4) for (let x = tx * T + 2; x < tx * T + T; x += 4) {
        const k = (y * W + x) * 4;
        r += d[k]; gg += d[k + 1]; b += d[k + 2]; n++;
      }
      out[ty * w + tx] = ((255 << 24) | ((b / n) << 16) | ((gg / n) << 8) | (r / n)) >>> 0;
    }
    return out;
  }
}
