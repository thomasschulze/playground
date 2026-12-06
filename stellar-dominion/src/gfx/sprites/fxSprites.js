// Procedural pixel sprites for crystals, springs, projectiles, explosions, smoke and the planet beast.

import { PixelBuffer, Sprite, packHex, packRgba } from '../core/canvas.js';
import { makeRng, bayer, valueNoise, hash2 } from '../core/noise.js';
import { CRYSTAL_RAMPS, RAMPS, OUTLINE } from '../palette.js';

// ---------------------------------------------------------------- crystals

function drawShard(buf, ramp, bx, by, h, hw, lean, tips) {
  const tipH = hw + 2;
  const px = ramp.map((c) => packHex(c));
  const outline = px[0];
  for (let y = by - h; y <= by; y++) {
    const t = by - y;
    const sh = Math.round(lean * t);
    let half = hw;
    if (t > h - tipH) half = Math.max(0, Math.round(hw * (h - t) / tipH));
    for (let x = -half; x <= half; x++) {
      let i;
      if (x < 0) i = x === -half ? 4 : 5;
      else if (x === 0) i = half === 0 ? 6 : 4;
      else i = x === half ? 1 : 2;
      if (t === 0) i = Math.max(1, i - 2);
      if (t >= h - 1) i = 6;
      buf.set(bx + x + sh, y, px[i]);
    }
    buf.set(bx - half - 1 + sh, y, outline);
    buf.set(bx + half + 1 + sh, y, outline);
  }
  buf.set(bx + Math.round(lean * h), by - h - 1, outline);
  tips.push([bx + Math.round(lean * h), by - h]);
}

/** Crystal cluster sprite for a tile: level 1..3 density, variant 0..3. Anchor = tile top-left. */
export function crystalSprite(crystalKey, level, variant) {
  const ramp = CRYSTAL_RAMPS[crystalKey] || CRYSTAL_RAMPS.cyan;
  const W = 28, H = 36, ox = 2, oy = 12;
  const buf = new PixelBuffer(W, H);
  const rng = makeRng(1000 + variant * 97 + level * 13 + crystalKey.length * 7);
  const count = level === 1 ? 4 : level === 2 ? 7 : 11;
  const shards = [];
  for (let i = 0; i < count; i++) {
    const big = (level === 3 && i < 3) || (level === 2 && i < 1);
    shards.push({
      x: ox + 2 + Math.floor(rng() * 20),
      y: oy + 5 + Math.floor(rng() * 18),
      h: (big ? 8 : 3) + Math.floor(rng() * (level * 2 + 2)),
      hw: big ? 2 : rng() < 0.5 ? 1 : 2,
      lean: (rng() - 0.5) * 0.5,
    });
  }
  shards.sort((a, b) => a.y - b.y);
  // ground glints + shadows
  const shadow = packRgba(0, 0, 0, 80);
  for (const s of shards) for (let dx = 0; dx < s.hw * 2 + 3; dx++) buf.set(s.x - s.hw + dx + 1, s.y + 1, shadow);
  const tips = [];
  for (const s of shards) drawShard(buf, ramp, s.x, s.y, s.h, s.hw, s.lean, tips);
  for (let i = 0; i < level * 3; i++) buf.set(ox + Math.floor(rng() * 22) + 1, oy + Math.floor(rng() * 22) + 1, packHex(ramp[3 + (i % 2)]));
  return new Sprite(buf.toCanvas(), ox, oy, { tips });
}

/** Glowing crystal spring (geode) occupying one tile. */
export function springSprite(crystalKey) {
  const ramp = CRYSTAL_RAMPS[crystalKey] || CRYSTAL_RAMPS.cyan;
  const W = 32, H = 36, ox = 4, oy = 10;
  const buf = new PixelBuffer(W, H);
  const rock = RAMPS.metal.map((c) => packHex(c));
  const cx = ox + 12, cy = oy + 13;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.25;
    const d = Math.hypot(dx, dy);
    if (d < 11) {
      const ang = Math.atan2(dy, dx);
      const lit = -Math.cos(ang + Math.PI / 4);
      if (d > 7.5) buf.set(x, y, rock[Math.max(1, Math.min(6, Math.round(3 + lit * 2 + (bayer(x, y) - 0.5))))]);
      else buf.set(x, y, packHex(ramp[d < 3 ? 6 : d < 5 ? 5 : 3]));
    }
  }
  const tips = [];
  drawShard(buf, ramp, cx - 3, cy + 1, 9, 1, -0.15, tips);
  drawShard(buf, ramp, cx + 3, cy + 2, 7, 1, 0.2, tips);
  drawShard(buf, ramp, cx, cy + 3, 12, 2, 0, tips);
  buf.outline(packHex(OUTLINE));
  return new Sprite(buf.toCanvas(), ox, oy, { tips });
}

// ---------------------------------------------------------------- projectiles

export function projectileSprite(type, facing16) {
  const a = (facing16 / 16) * Math.PI * 2;
  const c = Math.cos(a), s = Math.sin(a);
  const size = type === 'missile' ? 13 : 11;
  const buf = new PixelBuffer(size, size);
  const mid = (size - 1) / 2;
  const put = (along, across, col) => buf.set(Math.round(mid + c * along - s * across), Math.round(mid + s * along + c * across), packHex(col));
  if (type === 'shell') {
    put(0, 0, '#fff6c0'); put(1, 0, '#ffffff'); put(-1, 0, '#ffd060'); put(-2, 0, '#c07020');
  } else if (type === 'plasma') {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - mid, y - mid);
      if (d < 1.5) buf.set(x, y, packHex('#ffffff'));
      else if (d < 2.6) buf.set(x, y, packHex('#ff9ee0'));
      else if (d < 3.6) buf.set(x, y, packRgba(220, 50, 160, 170));
    }
  } else {
    const len = type === 'missile' ? 4 : 3;
    for (let i = -len; i <= len; i++) put(i, 0, i === len ? '#e8e8e8' : i > 0 ? '#9aa0a8' : '#6a7078');
    if (type === 'missile') { put(-len, -1, '#4a5058'); put(-len, 1, '#4a5058'); put(len - 1, 0, '#e04030'); }
    put(-len - 1, 0, '#ffe080'); put(-len - 2, 0, '#ff9020');
  }
  return new Sprite(buf.toCanvas(), mid, mid);
}

// ---------------------------------------------------------------- explosions

const EXPLOSION_SPECS = { 1: { r: 7, frames: 7 }, 2: { r: 12, frames: 9 }, 3: { r: 19, frames: 11 }, 4: { r: 28, frames: 13 } };

export function explosionFrames(size) {
  const spec = EXPLOSION_SPECS[size] || EXPLOSION_SPECS[2];
  const R = spec.r;
  const S = R * 2 + 8;
  const fire = RAMPS.fire.map((c) => packHex(c));
  const smoke = RAMPS.smoke.map((c) => packHex(c));
  const frames = [];
  for (let f = 0; f < spec.frames; f++) {
    const t = f / (spec.frames - 1);
    const buf = new PixelBuffer(S, S);
    const rad = R * (0.3 + 0.7 * Math.sqrt(t));
    const heat = Math.max(0, 1.25 - t * 1.5);
    const cx = S / 2, cy = S / 2 + t * R * 0.15;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - (cy - t * R * 0.25);
      const n = valueNoise(x * 0.35 + size * 11, y * 0.35 - f * 0.6, 77) - 0.5;
      const d = Math.hypot(dx, dy) / rad + n * 0.55;
      if (d > 1) continue;
      const core = (1 - d) * heat * 1.6 + n * 0.3;
      const dither = bayer(x, y) - 0.5;
      if (t > 0.55 && core < 0.35) {
        if (t > 0.8 && (1 - d) + dither * 0.6 < (t - 0.8) * 4) continue;
        const si = Math.round(2 + (1 - d) * 2 + dither - (dx + dy) * 0.04);
        buf.set(x, y, smoke[Math.max(0, Math.min(smoke.length - 1, si))]);
      } else {
        const fi = Math.round(core * 6 + 1 + dither);
        buf.set(x, y, fire[Math.max(1, Math.min(fire.length - 1, fi))]);
      }
    }
    if (f < 3 && size >= 2) {
      const rng = makeRng(size * 100 + f);
      for (let k = 0; k < 6 + size * 3; k++) {
        const a = rng() * Math.PI * 2, rr = rad * (1.05 + rng() * 0.5);
        buf.set(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), fire[6]);
      }
    }
    frames.push(new Sprite(buf.toCanvas(), S / 2, S / 2));
  }
  return frames;
}

/** Soft dithered smoke puff of radius r. */
export function smokeSprite(r, rampHex = RAMPS.smoke) {
  const S = r * 2 + 2;
  const ramp = rampHex.map((c) => packHex(c));
  const buf = new PixelBuffer(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - S / 2, dy = y + 0.5 - S / 2;
    const d = Math.hypot(dx, dy) / r;
    if (d > 1 || (d > 0.75 && bayer(x, y) < (d - 0.75) * 4)) continue;
    const lit = -(dx + dy) / (r * 1.4);
    const i = Math.round(2.5 + lit * 2 + (bayer(x, y) - 0.5));
    buf.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, i))]);
  }
  return new Sprite(buf.toCanvas(), S / 2, S / 2);
}

/** Scorch decal (dark burnt blob) of radius r. */
export function scorchSprite(r, seed) {
  const S = r * 2 + 2;
  const buf = new PixelBuffer(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - S / 2, dy = (y + 0.5 - S / 2) * 1.2;
    const d = Math.hypot(dx, dy) / r + (hash2(x, y, seed) - 0.5) * 0.35;
    if (d > 1) continue;
    const a = d < 0.5 ? 150 : d < 0.8 ? 100 : bayer(x, y) > 0.5 ? 70 : 0;
    if (a) buf.set(x, y, packRgba(12, 8, 6, a));
  }
  return new Sprite(buf.toCanvas(), S / 2, S / 2);
}

// ---------------------------------------------------------------- beast

/** Surfaced worm head seen from above: ringed maw with teeth. frame 0..3 = mouth opening. */
export function beastHeadSprite(frame) {
  const R = 11;
  const S = R * 2 + 6;
  const buf = new PixelBuffer(S, S);
  const skin = RAMPS.rust.map((c) => packHex(c));
  const bone = RAMPS.bone.map((c) => packHex(c));
  const dark = packHex('#120806');
  const gape = 3 + frame * 1.4;
  const c = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy);
    if (d > R) continue;
    const ang = Math.atan2(dy, dx);
    if (d < gape) {
      const tooth = Math.cos(ang * 9) > 0.3 && d > gape - 2.2;
      buf.set(x, y, tooth ? bone[d > gape - 1 ? 4 : 5] : d < gape * 0.5 ? dark : packHex('#3a0e0a'));
      continue;
    }
    const nz = Math.sqrt(Math.max(0, 1 - (d / R) ** 2));
    const lit = (-dx - dy) / (R * 1.41) * 0.7 + nz * 0.6;
    const ring = Math.sin(d * 1.3) * 0.35;
    const i = Math.round(1 + lit * 3.2 + ring + (bayer(x, y) - 0.5) * 0.8);
    buf.set(x, y, skin[Math.max(0, Math.min(skin.length - 1, i))]);
  }
  buf.outline(packHex(OUTLINE));
  return new Sprite(buf.toCanvas(), c, c);
}

export function beastSegmentSprite(radius) {
  const S = Math.ceil(radius * 2 + 4);
  const buf = new PixelBuffer(S, S);
  const skin = RAMPS.rust.map((c) => packHex(c));
  const c = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    const nz = Math.sqrt(Math.max(0, 1 - (d / radius) ** 2));
    const lit = (-dx - dy) / (radius * 1.41) * 0.7 + nz * 0.7;
    const i = Math.round(0.6 + lit * 3.4 + (bayer(x, y) - 0.5) * 0.8);
    buf.set(x, y, skin[Math.max(0, Math.min(skin.length - 1, i))]);
  }
  buf.outline(packHex(OUTLINE));
  return new Sprite(buf.toCanvas(), c, c);
}

/** Moving sand mound above a submerged beast. frame 0..3. */
export function beastMoundSprite(frame) {
  const S = 30;
  const buf = new PixelBuffer(S, S);
  const c = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy);
    const wave = Math.sin(d * 0.9 - frame * 1.57);
    if (d > 13) continue;
    if (wave > 0.55 && bayer(x, y) < 1 - d / 14) buf.set(x, y, packRgba(255, 236, 200, 70));
    else if (wave < -0.6 && bayer(x, y) < 1 - d / 13) buf.set(x, y, packRgba(20, 10, 4, 90));
  }
  return new Sprite(buf.toCanvas(), c, c);
}
