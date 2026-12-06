// Static terrain doodads baked into the terrain image: trees / fungi / ice spikes,
// boulders, craters, wrecks, bones and ruins.

import { PixelBuffer, Sprite, packHex, packRgba } from '../core/canvas.js';
import { bayer, makeRng, valueNoise } from '../core/noise.js';
import { RAMPS, OUTLINE } from '../palette.js';
import { renderVoxel } from '../sprites/voxel.js';
import { VEHICLE_MODELS } from '../sprites/vehicleModels.js';
import { wreckMaterials } from '../sprites/materials.js';

const clampIdx = (v, n) => Math.max(0, Math.min(n - 1, v));

/** Lumpy sphere-shaded blob (tree canopy, boulder). */
function shadedBlob(buf, cx, cy, r, ramp, seed, opts = {}) {
  const px = ramp.map((c) => packHex(c));
  const lump = opts.lump ?? 0.25;
  const squashY = opts.squashY ?? 1;
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
    for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / squashY;
      const n = valueNoise(x * 0.45, y * 0.45, seed) - 0.5;
      const d = Math.hypot(dx, dy) / r + n * lump;
      if (d > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      const lit = (-dx - dy) / (r * 1.41) * 0.65 + nz * 0.55 + n * (opts.texture ?? 0.6);
      const i = Math.round(lit * (px.length - 1) * 0.95 + (bayer(x, y) - 0.5) * 0.9);
      buf.set(x, y, px[clampIdx(i, px.length)]);
    }
  }
}

function shadowEllipse(buf, cx, cy, rx, ry, alpha = 85) {
  const p = packRgba(0, 0, 0, alpha);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    if (d <= 1 && (d < 0.7 || bayer(x, y) > 0.4)) {
      if ((buf.get(x, y) >>> 24) === 0) buf.set(x, y, p);
    }
  }
}

/** One tree-like doodad for a forest kind. */
export function treeSprite(kind, ramp, variant) {
  const S = 30;
  const buf = new PixelBuffer(S, S + 8);
  const rng = makeRng(variant * 31 + kind.length);
  const cx = S / 2, base = S - 4;
  if (kind === 'fungus') {
    const r = 6 + Math.floor(rng() * 4);
    shadowEllipse(buf, cx + 4, base, r * 0.9, r * 0.45);
    const stem = RAMPS.bone.map((c) => packHex(c));
    for (let y = base - r; y <= base; y++) for (let x = cx - 2; x <= cx + 1; x++) buf.set(x, y, stem[x < cx ? 4 : 2]);
    shadedBlob(buf, cx, base - r - 2, r, ramp, variant + 3, { squashY: 0.6, lump: 0.08, texture: 0.15 });
    const spot = packHex(ramp[ramp.length - 1]);
    for (let k = 0; k < 4; k++) buf.set(Math.round(cx - r / 2 + rng() * r), Math.round(base - r - 4 + rng() * 3), spot);
  } else if (kind === 'icespikes') {
    shadowEllipse(buf, cx + 4, base, 8, 3);
    const px = ramp.map((c) => packHex(c));
    const spikes = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < spikes; k++) {
      const bx = Math.round(cx - 6 + rng() * 12), by = base - Math.floor(rng() * 3);
      const h = 7 + Math.floor(rng() * 10), hw = 1 + (rng() < 0.4 ? 1 : 0);
      const lean = (rng() - 0.5) * 0.4;
      for (let t = 0; t <= h; t++) {
        const half = t > h - 3 ? Math.max(0, hw - (t - (h - 3))) : hw;
        const sh = Math.round(lean * t);
        for (let x = -half; x <= half; x++) buf.set(bx + x + sh, by - t, px[x < 0 ? 4 : x === 0 ? 5 : 2]);
      }
    }
  } else {
    const r = 5 + Math.floor(rng() * 4);
    shadowEllipse(buf, cx + 4, base - 1, r + 1, r * 0.55);
    const trunk = RAMPS.rust.map((c) => packHex(c));
    for (let y = base - 4; y <= base; y++) buf.set(cx, y, trunk[2]);
    shadedBlob(buf, cx, base - r - 2, r, ramp, variant + 11, { lump: 0.3 });
    if (rng() < 0.6) shadedBlob(buf, cx - r * 0.6, base - r * 0.7, r * 0.6, ramp, variant + 17, { lump: 0.3 });
  }
  buf.outline(packHex(OUTLINE), 255);
  return new Sprite(buf.toCanvas(), cx, base);
}

export function boulderSprite(rockRamp, variant) {
  const buf = new PixelBuffer(24, 22);
  const rng = makeRng(variant * 7 + 3);
  const r = 4 + Math.floor(rng() * 4);
  shadowEllipse(buf, 13, 15, r + 2, r * 0.6);
  shadedBlob(buf, 11, 13 - r * 0.3, r, rockRamp, variant + 5, { squashY: 0.8, lump: 0.35, texture: 0.4 });
  if (rng() < 0.6) shadedBlob(buf, 16, 15, r * 0.5, rockRamp, variant + 9, { lump: 0.3 });
  buf.outline(packHex(OUTLINE), 255);
  return new Sprite(buf.toCanvas(), 12, 14);
}

export function craterSprite(groundRamp, variant) {
  const R = 8 + (variant % 3) * 3;
  const S = R * 2 + 6;
  const buf = new PixelBuffer(S, S);
  const px = groundRamp.map((c) => packHex(c));
  const c = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = (y + 0.5 - c) * 1.15;
    const d = Math.hypot(dx, dy) / R + (valueNoise(x * 0.4, y * 0.4, variant) - 0.5) * 0.15;
    if (d > 1.15) continue;
    const dir = (-dx - dy) / (Math.hypot(dx, dy) + 0.01);
    let i;
    if (d > 0.85) i = 3 + Math.round(dir * 1.5);
    else i = 2 - Math.round(dir * 1.5 * (1 - d));
    i += Math.round(bayer(x, y) - 0.5);
    buf.set(x, y, px[clampIdx(i, px.length)]);
  }
  return new Sprite(buf.toCanvas(), c, c);
}

export function bonesSprite(variant) {
  const buf = new PixelBuffer(40, 28);
  const bone = RAMPS.bone.map((c) => packHex(c));
  const rng = makeRng(variant + 41);
  const ribs = 5 + Math.floor(rng() * 3);
  for (let k = 0; k < ribs; k++) {
    const x0 = 6 + k * 5;
    for (let t = 0; t < 14; t++) {
      const y = 22 - Math.round(Math.sin((t / 13) * Math.PI) * 10);
      const x = x0 + Math.round(t * 0.35);
      buf.set(x, y, bone[t < 7 ? 4 : 2]);
      buf.set(x + 1, y, bone[1]);
    }
  }
  for (let x = 4; x < 36; x++) buf.set(x, 23, bone[3]);
  buf.outline(packHex(OUTLINE), 255);
  return new Sprite(buf.toCanvas(), 20, 20);
}

export function ruinSprite(variant) {
  const buf = new PixelBuffer(36, 30);
  const conc = RAMPS.concrete.map((c) => packHex(c));
  const rng = makeRng(variant + 77);
  const pieces = 3 + Math.floor(rng() * 3);
  shadowEllipse(buf, 20, 22, 14, 5, 60);
  for (let k = 0; k < pieces; k++) {
    const x = 4 + Math.floor(rng() * 22), w = 3 + Math.floor(rng() * 7), h = 3 + Math.floor(rng() * 9), y = 24 - Math.floor(rng() * 4);
    for (let yy = y - h; yy < y; yy++) for (let xx = x; xx < x + w; xx++) {
      const broken = yy < y - h + 2 && valueNoise(xx * 0.9, yy, variant) > 0.5;
      if (broken) continue;
      buf.set(xx, yy, conc[yy < y - h + 2 ? 5 : xx === x ? 4 : 2]);
    }
  }
  buf.outline(packHex(OUTLINE), 255);
  return new Sprite(buf.toCanvas(), 18, 22);
}

export function wreckSprite(variant) {
  const angle = (variant % 16) / 16 * Math.PI * 2;
  return renderVoxel(VEHICLE_MODELS.wreck.hull(variant + 1), angle, wreckMaterials(), { k: 0.6 });
}
