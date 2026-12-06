// Per-pixel shaded pixel-art planets (rotating) and starfield backgrounds.

import { createCanvas, packHex, packRgba, hexToRgb } from './core/canvas.js';
import { fbm3, bayer, makeRng } from './core/noise.js';
import { BIOME_PALETTES, CRYSTAL_RAMPS } from './palette.js';
import { BIOMES } from '../data/biomes.js';

const LIGHT = (() => { const v = [-0.62, -0.42, 0.66]; const n = Math.hypot(...v); return v.map((c) => c / n); })();

const BIOME_SEED = { desert: 11, ice: 23, jungle: 37, moon: 41, lava: 53, toxic: 67, ashen: 79 };

/**
 * Render a planet disc. size = diameter in px, rotation = radians (longitude offset).
 * opts: { clouds: bool (default by biome), atmosphere: bool, seed }
 */
export function renderPlanet(biome, size, rotation = 0, opts = {}) {
  const key = BIOME_PALETTES[biome] ? biome : 'desert';
  const pal = BIOME_PALETTES[key];
  const bio = BIOMES[key];
  const seed = opts.seed ?? BIOME_SEED[key];
  const R = size / 2;
  const pad = Math.ceil(size * 0.08) + 2;
  const S = size + pad * 2;
  const canvas = createCanvas(S, S);
  const g = canvas.getContext('2d');
  const img = g.createImageData(S, S);
  const px = new Uint32Array(img.data.buffer);
  const pack = (r) => r.map((c) => packHex(c));
  const ramps = { ground: pack(pal.ground), rough: pack(pal.rough), rock: pack(pal.rock), mountain: pack(pal.mountain), liquid: pack(pal.liquid) };
  const glowLiquid = bio.liquid === 'lava' || bio.liquid === 'acid';
  const crystal = pack(CRYSTAL_RAMPS[bio.resource]);
  const clouds = opts.clouds ?? (key === 'jungle' || key === 'ice' || key === 'toxic');
  const sky = hexToRgb(pal.sky || '#a0c0ff');
  const cr = Math.cos(rotation), sr = Math.sin(rotation);
  const c0 = S / 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - c0) / R, dy = (y + 0.5 - c0) / R;
      const d2 = dx * dx + dy * dy;
      const i = y * S + x;
      if (d2 > 1) {
        if (opts.atmosphere !== false && d2 < 1.16) {
          const lit = Math.max(0, -(dx * LIGHT[0] + dy * LIGHT[1]) / Math.sqrt(d2));
          const a = (1 - (Math.sqrt(d2) - 1) / 0.077) * (0.25 + lit * 0.75);
          if (a > 0.08 && a + (bayer(x, y) - 0.5) * 0.3 > 0.25) px[i] = packRgba(sky[0], sky[1], sky[2], Math.min(220, Math.round(a * 230)));
        }
        continue;
      }
      const nz = Math.sqrt(1 - d2);
      const X = dx * cr + nz * sr, Z = -dx * sr + nz * cr, Y = dy;
      const e = fbm3(X * 1.7 + seed, Y * 1.7, Z * 1.7, seed, 5);
      const det = fbm3(X * 6, Y * 6 + seed, Z * 6, seed + 3, 2);
      let ramp, base;
      const lat = Math.abs(Y);
      if (e < 0.4) { ramp = ramps.liquid; base = glowLiquid ? 0.55 + (0.4 - e) * 2 : 0.35 + e; }
      else if (e < 0.5) { ramp = ramps.ground; base = 0.45 + det * 0.3; }
      else if (e < 0.57) { ramp = ramps.rough; base = 0.4 + det * 0.4; }
      else if (e < 0.64) { ramp = ramps.rock; base = 0.45 + det * 0.3; }
      else { ramp = ramps.mountain; base = 0.4 + (e - 0.64) * 2 + det * 0.25; }
      if (key === 'ice' && lat > 0.72) { ramp = ramps.mountain; base = 0.85; }
      if (key === 'moon' && det > 0.66) base -= 0.25;
      let sparkle = false;
      if (e > 0.5 && e < 0.53 && det > 0.62) sparkle = true;
      const diff = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
      const light = 0.12 + diff * 1.05;
      let v = base * light + (bayer(x, y) - 0.5) * 0.12;
      if (clouds) {
        const cl = fbm3(X * 2.6 + rotation * 0.4, Y * 4.2, Z * 2.6, seed + 9, 4);
        if (cl > 0.58) {
          const c = Math.max(0, Math.min(255, Math.round((0.35 + diff * 0.75) * 255)));
          if (cl > 0.62 || bayer(x, y) > 0.5) { px[i] = packRgba(c, c, Math.min(255, c + 10)); continue; }
        }
      }
      let idx = Math.floor(v * ramp.length);
      if (glowLiquid && ramp === ramps.liquid && diff < 0.25) idx = Math.max(idx, Math.floor(ramp.length * 0.55));
      px[i] = sparkle && diff > 0.2 ? crystal[4] : ramp[Math.max(0, Math.min(ramp.length - 1, idx))];
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

/** Starfield with a faint nebula. */
export function renderStarfield(w, h, seed = 1, tint = '#3a1c5a') {
  const canvas = createCanvas(w, h);
  const g = canvas.getContext('2d');
  const img = g.createImageData(w, h);
  const px = new Uint32Array(img.data.buffer);
  const [tr, tg, tb] = hexToRgb(tint);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = fbm3(x / 90, y / 90, seed, seed, 4);
    const v = Math.max(0, n - 0.48) * 2.4 + (bayer(x, y) - 0.5) * 0.08;
    const q = Math.max(0, Math.min(1, Math.round(v * 5) / 5));
    px[y * w + x] = packRgba(4 + Math.round(tr * q * 0.6), 5 + Math.round(tg * q * 0.6), 10 + Math.round(tb * q * 0.6));
  }
  const rng = makeRng(seed * 77 + 5);
  const count = Math.floor((w * h) / 380);
  for (let k = 0; k < count; k++) {
    const x = Math.floor(rng() * w), y = Math.floor(rng() * h);
    const b = rng();
    const col = b > 0.97 ? [255, 210, 160] : b > 0.94 ? [170, 200, 255] : [200, 205, 220];
    const lv = 0.35 + rng() * 0.65;
    px[y * w + x] = packRgba(col[0] * lv, col[1] * lv, col[2] * lv);
    if (b > 0.985 && x > 1 && y > 1 && x < w - 2 && y < h - 2) {
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px[(y + oy) * w + x + ox] = packRgba(col[0] * 0.5, col[1] * 0.5, col[2] * 0.6);
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
