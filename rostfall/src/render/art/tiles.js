// Prozedurale Kachelgrafik (32×32). Jede Kachelart hat mehrere Varianten; Wände zusätzlich Vorderseite/Oberseite.
import { PixelBuffer, Mask, makeRamp, hex, mix, shadeColor } from '../pixel.js';
import { hash2 } from '../../core/rng.js';
import { vnoise } from '../../core/noise.js';
import { T } from '../../data/tiles.js';

const S = 32;
const R = (x, y, s) => hash2(x, y, s);
const pick = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(t * arr.length)))];

/** Körnung: wählt pro Pixel Ton aus Rampe anhand von Mehrskalen-Rauschen. */
function grain(b, ramp, seed, { scale = 5, contrast = 0.35, speck = 0.05 } = {}) {
  // Gemalter Look: weiche Rauschfelder werden in wenige Tonstufen gebändert, danach
  // verschwinden Einzelpixel (Mehrheitsfilter) – übrig bleiben saubere Farbflächen.
  const L = ramp.length, idx = new Int8Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = vnoise(x + seed * 17, y + seed * 31, scale, seed) * 0.7 + vnoise(x + seed * 5 + 50, y + seed * 3, scale / 2.2, seed + 3) * 0.3;
    const t = 0.5 + (n - 0.5) * contrast * 3.4;
    idx[y * S + x] = Math.max(0, Math.min(L - 1, Math.floor(t * L)));
  }
  for (let pass = 0; pass < 2; pass++) {
    const src = idx.slice();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const c = new Map();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = src[((y + dy + S) % S) * S + ((x + dx + S) % S)]; c.set(v, (c.get(v) || 0) + 1); }
      let best = src[y * S + x], bc = c.get(best);
      for (const [v, n] of c) if (n > bc) { best = v; bc = n; }
      if (bc >= 5) idx[y * S + x] = best;
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let i = idx[y * S + x];
    const r = R(x, y, seed);
    if (r < speck * 0.18) i = Math.max(0, i - 1); else if (r > 1 - speck * 0.18) i = Math.min(L - 1, i + 1);
    b.set(x, y, ramp[i]);
  }
}
function crack(b, x, y, len, seed, dark, light, dir = null) {
  let cx = x, cy = y, ang = dir ?? R(x, y, seed) * Math.PI * 2;
  for (let i = 0; i < len; i++) {
    b.set(cx, cy, dark);
    if (light && R(cx, cy, seed + 4) < 0.6) b.set(cx + 1, cy + 1, light, 140);
    ang += (R(i, seed, 9) - 0.5) * 1.1;
    cx = Math.round(cx + Math.cos(ang) * 1.2); cy = Math.round(cy + Math.sin(ang) * 1.2);
    if (cx < 0 || cy < 0 || cx >= S || cy >= S) break;
  }
}
const stain = (b, cx, cy, r, c, a, seed) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) + (R(cx + x, cy + y, seed) - 0.5) * 2.2; if (d < r) b.set(cx + x, cy + y, c, a * (1 - d / r)); } };

// ---------------------------------------------------------------- Böden
export function asphalt(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#434a5a', 4);
  grain(b, ramp, v, { scale: 6, contrast: 0.2, speck: 0.05 });
  const r = R(v, 1, 5);
  if (r < 0.5) crack(b, Math.floor(R(v, 2, 5) * 28), Math.floor(R(v, 3, 5) * 6) + 2, 18 + Math.floor(R(v, 4, 5) * 12), v, [26, 28, 38], [110, 118, 134], Math.PI / 2 + (R(v, 6, 5) - 0.5));
  if (false) { // verblasste Markierung (entfernt: wirkte wie Schriftzeichen)
    const c = r > 0.86 ? '#b8a24a' : '#cfd3da';
    for (let y = 13; y < 19; y++) for (let x = 0; x < S; x++) if (R(x, y, v + 11) > 0.38 && x % 16 < 11) b.set(x, y, c, 150 + R(x, y, 3) * 60);
  }
  if (R(v, 9, 5) < 0.3) stain(b, 10 + Math.floor(R(v, 7, 5) * 12), 10 + Math.floor(R(v, 8, 5) * 12), 6, '#14161e', 150, v);
  if (R(v, 12, 5) < 0.35) for (let i = 0; i < 4; i++) { const x = Math.floor(R(v, i, 41) * 30), y = Math.floor(R(v, i, 42) * 30); b.set(x, y, '#4d6a3a'); b.set(x, y - 1, '#6b8a4a'); }
  return b;
}
export function beton(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#6a7080', 4);
  grain(b, ramp, v + 20, { scale: 7, contrast: 0.25, speck: 0.05 });
  b.hline(0, 0, S, [36, 40, 52], 110); b.vline(0, 0, S, [36, 40, 52], 110);
  b.hline(1, 1, S - 1, [150, 156, 170], 60); b.vline(1, 1, S - 1, [150, 156, 170], 70);
  if (R(v, 1, 21) < 0.5) crack(b, 4 + Math.floor(R(v, 2, 21) * 22), 4, 14, v + 2, [30, 33, 44], [150, 156, 170]);
  if (R(v, 5, 21) < 0.35) stain(b, 8 + Math.floor(R(v, 3, 21) * 18), 8 + Math.floor(R(v, 4, 21) * 18), 5, '#2a2c34', 120, v);
  if (R(v, 6, 21) < 0.25) for (let i = 0; i < 6; i++) { const x = 3 + Math.floor(R(v, i, 51) * 26), y = 3 + Math.floor(R(v, i, 52) * 26); b.set(x, y, '#3d5a35'); }
  return b;
}
export function gras(v) {
  const b = new PixelBuffer(S, S); const dirt = makeRamp('#3a3a2c', 4); const gr = makeRamp('#4f8a3a', 5);
  grain(b, dirt, v + 40, { scale: 5, contrast: 0.3, speck: 0.04 });
  const blades = 9;
  for (let i = 0; i < blades; i++) {
    const x = Math.floor(R(i, v, 61) * 32), y = 2 + Math.floor(R(i, v, 62) * 29), h = 2 + Math.floor(R(i, v, 63) * 3);
    const tone = R(i, v, 64);
    const col = gr[tone < 0.25 ? 0 : tone < 0.65 ? 1 : tone < 0.9 ? 2 : 3];
    const lean = R(i, v, 65) < 0.5 ? -1 : 1;
    for (let k = 0; k < h; k++) b.set(x + (k > 1 ? lean : 0), y - k, k === h - 1 ? gr[Math.min(4, 2 + (tone > 0.5 ? 1 : 0))] : col);
  }
  if (R(v, 3, 66) < 0.4) { const x = 4 + Math.floor(R(v, 4, 66) * 24), y = 6 + Math.floor(R(v, 5, 66) * 22); const fc = pick(['#e8d85a', '#e8e8f0', '#d86a8a', '#7aa8ff'], R(v, 7, 66)); b.set(x, y, fc); b.set(x, y + 1, '#3f7a30'); }
  if (R(v, 8, 66) < 0.3) stain(b, 16, 16, 7, '#7a6a3a', 90, v);
  return b;
}
export function erde(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#5a4636', 4);
  grain(b, ramp, v + 60, { scale: 4, contrast: 0.35, speck: 0.07 });
  for (let i = 0; i < 4; i++) { const x = 3 + Math.floor(R(v, i, 71) * 24), y = 3 + Math.floor(R(v, i, 72) * 24); const s = 1 + Math.floor(R(v, i, 73) * 2); b.shadeEllipse(x + 1, y + 1, s + 0.6, s, makeRamp('#8a8478', 4)); }
  if (R(v, 1, 74) < 0.4) for (let i = 0; i < 8; i++) b.set(Math.floor(R(v, i, 75) * 32), Math.floor(R(v, i, 76) * 32), '#6a8a3a');
  return b;
}
export function pflaster(v) {
  const b = new PixelBuffer(S, S); b.rect(0, 0, S, S, '#1e2028');
  const base = [['#7a7a86'], ['#827e7c'], ['#686c7c']];
  let y = 0, row = 0;
  while (y < S) {
    const h = 7 + Math.floor(R(row, v, 81) * 3); let x = -Math.floor(R(row, v, 82) * 8);
    while (x < S) {
      const w = 8 + Math.floor(R(x + 50, row, v + 83) * 5);
      const pal = base[Math.floor(R(x + 50, row, v + 84) * base.length)];
      const r = makeRamp(pal[0], 4);
      const x0 = Math.max(0, x + 1), x1 = Math.min(S, x + w);
      if (x1 > x0) b.shade(Mask.rect(S, S, x0, y + 1, x1 - x0, h - 1), r, { depth: 2 });
      x += w;
    }
    y += h; row++;
  }
  for (let i = 0; i < 30; i++) b.set(Math.floor(R(i, v, 91) * 32), Math.floor(R(i, v, 92) * 32), '#2a2c34', 160);
  if (R(v, 4, 93) < 0.35) for (let i = 0; i < 6; i++) b.set(Math.floor(R(i, v, 94) * 32), Math.floor(R(i, v, 95) * 32), '#4d7a3a');
  return b;
}
export function gitterrost(v) {
  const b = new PixelBuffer(S, S); b.rect(0, 0, S, S, '#0c0e14');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = vnoise(x, y, 5, v + 90); if (n > 0.62) b.set(x, y, '#2a1810', 200); }
  const m = makeRamp('#58627a', 4);
  for (let i = 0; i < S; i += 4) { b.hline(0, i, S, m[2]); b.hline(0, i + 1, S, m[0]); b.vline(i, 0, S, m[3]); b.vline(i + 1, 0, S, m[1]); }
  for (let i = 0; i < S; i += 4) for (let j = 0; j < S; j += 4) b.set(i, j, m[3]);
  b.rect(0, 0, S, 1, m[3]); b.rect(0, S - 1, S, 1, m[0]);
  if (R(v, 1, 96) < 0.3) stain(b, 16, 16, 8, '#5a2a10', 110, v);
  return b;
}
export function techboden(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#1b2438', 4);
  grain(b, ramp, v + 100, { scale: 8, contrast: 0.2, speck: 0.02 });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const g = 0.07 * (1 - y / S) * 255; b.set(x, y, [g * 0.6, g * 0.9, g * 1.4], 90); }
  b.hline(0, 0, S, [18, 26, 40]); b.vline(0, 0, S, [18, 26, 40]);
  b.hline(0, 15, S, [24, 36, 56], 200); b.vline(15, 0, S, [24, 36, 56], 200);
  const glow = R(v, 1, 101) < 0.5;
  const cy = [47, 208, 232];
  b.hline(1, 1, S - 1, cy, 190); b.vline(1, 1, S - 1, cy, 190);
  b.hline(1, 2, S - 1, cy, 60); b.vline(2, 1, S, cy, 60);
  if (glow) for (let i = 4; i < 28; i++) if (i % 4 < 2) b.set(i, 16, cy, 120);
  return b;
}
export function fliesen(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#5c687c', 4);
  grain(b, ramp, v + 110, { scale: 6, contrast: 0.18, speck: 0.04 });
  b.hline(0, 0, S, [52, 60, 72], 130); b.vline(0, 0, S, [52, 60, 72], 130);
  b.hline(0, 16, S, [70, 78, 92], 70); b.vline(16, 0, S, [70, 78, 92], 70);
  b.hline(1, 1, 15, [190, 200, 214], 160); b.vline(1, 1, 15, [190, 200, 214], 120);
  if (R(v, 2, 111) < 0.4) stain(b, 8 + Math.floor(R(v, 3, 111) * 16), 8 + Math.floor(R(v, 4, 111) * 16), 6, '#3a3a3a', 100, v);
  if (R(v, 5, 111) < 0.2) crack(b, 4 + Math.floor(R(v, 6, 111) * 20), 3, 14, v, [40, 44, 56], [190, 200, 214]);
  return b;
}

// ---------------------------------------------------------------- Wände (Vorderseite = 32 hoch, Oberseite = Draufsicht)
const capLine = (b, light, dark) => { b.rect(0, 0, S, 3, light); b.rect(0, 3, S, 1, dark); b.hline(0, 1, S, [255, 255, 255], 40); };
export function ziegelFront(v) {
  const b = new PixelBuffer(S, S); const rampSet = [makeRamp('#8c4a3a', 4), makeRamp('#7a3e34', 4), makeRamp('#9a5a44', 4), makeRamp('#6e4a46', 4)];
  b.rect(0, 0, S, S, '#2c2226');
  const bh = 5;
  for (let row = 0, y = 4; y < S; row++, y += bh) {
    const off = (row % 2) * 4;
    for (let x = -off; x < S; x += 8) {
      const rp = rampSet[Math.floor(R(x + 40, row, v + 120) * rampSet.length)];
      const x0 = Math.max(0, x + 1), x1 = Math.min(S, x + 8);
      if (x1 > x0) b.shade(Mask.rect(S, S, x0, y + 1, x1 - x0, bh - 1), rp, { depth: 2 });
    }
  }
  const dmg = R(v, 1, 121);
  if (dmg < 0.4) { const x0 = 3 + Math.floor(R(v, 2, 121) * 16), y0 = 8 + Math.floor(R(v, 3, 121) * 12); for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) if (R(x, y, v + 122) > 0.35 + (Math.abs(x - 5) + Math.abs(y - 4)) * 0.05) b.set(x0 + x, y0 + y, pick(makeRamp('#5a5c68', 3), R(x, y, v + 123))); }
  if (dmg > 0.75) { const x0 = 6 + Math.floor(R(v, 4, 121) * 14); b.rect(x0, 10, 7, 9, '#10121a'); b.rect(x0, 10, 7, 1, '#555a68'); b.rect(x0, 19, 7, 1, '#555a68'); b.vline(x0, 10, 9, '#555a68'); b.vline(x0 + 6, 10, 9, '#555a68'); b.vline(x0 + 3, 10, 9, '#3a3e4c'); if (R(v, 5, 121) < 0.5) b.rect(x0 + 1, 11, 2, 4, '#2a3a52'); }
  if (R(v, 6, 121) < 0.5) for (let x = 0; x < S; x++) { const h = Math.floor(vnoise(x + v, 3, 3, v) * 6); for (let k = 0; k < h; k++) if (R(x, k, v + 124) > 0.3) b.set(x, S - 1 - k, pick(makeRamp('#3f6a34', 3), R(x, k, v + 125)), 220); }
  for (let k = 0; k < 2; k++) { const x = Math.floor(R(v, k, 126) * 30); for (let y = 4; y < 4 + 14 + Math.floor(R(v, k, 127) * 10); y++) b.set(x, y, [18, 14, 18], 70); }
  capLine(b, [178, 168, 160], [58, 50, 54]);
  b.rect(0, S - 2, S, 2, [20, 16, 22], 120);
  return b;
}
export function schuttFront(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#6e717c', 4);
  grain(b, ramp, v + 130, { scale: 6, contrast: 0.4, speck: 0.07 });
  b.hline(0, 16 + Math.floor(R(v, 1, 131) * 4), S, [30, 32, 42]);
  b.vline(10 + Math.floor(R(v, 2, 131) * 12), 4, 14, [30, 32, 42]);
  crack(b, 6 + Math.floor(R(v, 3, 131) * 18), 6, 16, v + 5, [26, 28, 38], [140, 146, 160]);
  for (let i = 0; i < 3; i++) if (R(v, i, 132) < 0.7) { const x = 3 + Math.floor(R(v, i, 133) * 26); b.vline(x, 2, 3 + Math.floor(R(v, i, 134) * 3), '#b4602a'); b.set(x, 2, '#e8903a'); }
  b.rect(0, 0, S, 4, '#a2a6b2'); b.rect(0, 0, S, 1, '#d8dce6'); b.rect(0, 4, S, 1, '#34364a');
  for (let x = 0; x < S; x++) { const cut = Math.floor(R(x, v, 135) * 3); for (let y = 0; y < cut; y++) b.set(x, y, [0, 0, 0], 0); }
  b.rect(0, S - 2, S, 2, [16, 14, 22], 130);
  return b;
}
export function metallFront(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp('#4f5a6a', 4);
  grain(b, ramp, v + 140, { scale: 8, contrast: 0.15, speck: 0.03 });
  b.rect(0, 4, S, 1, '#222a38');
  for (const x of [0, 16]) { b.vline(x, 4, S - 4, '#1c2230'); b.vline(x + 1, 4, S - 4, '#7c8aa0', 140); }
  b.hline(0, 20, S, '#1c2230'); b.hline(0, 21, S, '#7c8aa0', 110);
  for (const [x, y] of [[3, 7], [12, 7], [19, 7], [28, 7], [3, 17], [12, 17], [19, 17], [28, 17]]) { b.set(x, y, '#aab6c8'); b.set(x + 1, y + 1, '#1a202c'); }
  if (R(v, 1, 141) < 0.55) for (let y = 24; y < 29; y++) for (let x = 0; x < S; x++) b.set(x, y, ((x + y) >> 2) % 2 ? '#d8b020' : '#1e1e24');
  if (R(v, 2, 141) < 0.3) { b.rect(8, 8, 12, 8, '#161c28'); for (let i = 0; i < 4; i++) b.hline(9, 9 + i * 2, 10, '#3a4458'); }
  if (R(v, 3, 141) < 0.25) { b.rect(24, 7, 4, 5, '#161c28'); b.set(25, 8, R(v, 4, 141) < 0.5 ? '#ff4a3a' : '#4aff8a'); }
  for (let k = 0; k < 3; k++) { const x = Math.floor(R(v, k, 142) * 30); for (let y = 6; y < 6 + Math.floor(R(v, k, 143) * 18); y++) b.set(x, y, '#7a3a1e', 90); }
  capLine(b, [140, 154, 176], [34, 42, 58]);
  b.rect(0, S - 2, S, 2, [10, 12, 20], 140);
  return b;
}
export function serverFront(v) {
  const b = new PixelBuffer(S, S); b.rect(0, 0, S, S, '#0f1520');
  const ramp = makeRamp('#242e40', 4);
  for (let y = 4; y < S; y += 6) { b.shade(Mask.rect(S, S, 1, y, 30, 5), ramp, { depth: 2 }); for (let x = 3; x < 29; x += 3) if (R(x, y, v + 150) < 0.7) b.set(x, y + 2, '#0a0e16'); }
  b.vline(0, 4, S - 4, '#06080e'); b.vline(31, 4, S - 4, '#06080e');
  capLine(b, [64, 82, 112], [14, 20, 30]);
  b.rect(0, S - 2, S, 2, [6, 8, 14], 160);
  return b;
}
/** Statische LED-Positionen einer Serverwand (für animiertes Blinken). */
export function serverLeds(vari) {
  const out = [];
  for (let y = 4; y < S; y += 6) for (let x = 3; x < 29; x += 3) if (hash2(x, y, vari + 150) < 0.7) out.push([x, y + 2, hash2(x, y, vari + 160)]);
  return out;
}
const CONTAINER_COLORS = ['#a0422e', '#2f5f8a', '#3f7a4a', '#b08a2e', '#7a5a8a', '#8a8a8e'];
export function containerFront(v) {
  const b = new PixelBuffer(S, S); const ramp = makeRamp(CONTAINER_COLORS[v % CONTAINER_COLORS.length], 4);
  for (let x = 0; x < S; x++) { const rib = x % 4; const col = rib === 0 ? ramp[3] : rib === 1 ? ramp[2] : rib === 2 ? ramp[1] : ramp[0]; for (let y = 4; y < S; y++) b.set(x, y, col); }
  for (let y = 4; y < S; y++) for (let x = 0; x < S; x++) { const n = vnoise(x + v * 7, y, 5, v + 170); if (n > 0.62) b.set(x, y, '#7a3a1e', Math.min(255, 150 * (n - 0.6) * 5)); if (R(x, y, v + 171) < 0.02) b.set(x, y, '#2a1810'); }
  b.rect(0, 4, S, 2, shadeColor(ramp[3], 1.1)); b.rect(0, 6, S, 1, '#1a1216');
  b.rect(0, S - 4, S, 4, shadeColor(ramp[0], 0.8));
  if (R(v, 1, 172) < 0.6) { for (const x of [8, 22]) { b.vline(x, 8, 18, '#b4b8c4'); b.vline(x + 1, 8, 18, '#505564'); b.rect(x - 1, 14, 3, 2, '#d0d4de'); } }
  if (R(v, 2, 172) < 0.4) { const x0 = 4 + Math.floor(R(v, 3, 172) * 16); b.rect(x0, 10, 9, 3, '#e8e8f0', 200); b.hline(x0, 10, 9, '#ffffff'); }
  capLine(b, shadeColor(ramp[3], 1.25), shadeColor(ramp[0], 0.45));
  b.rect(0, S - 2, S, 2, [10, 8, 14], 130);
  return b;
}
export function ladenTuer(v) {
  const b = containerFront(v + 2);
  b.rect(6, 8, 20, 22, '#08060a');
  for (let y = 9; y < 29; y++) for (let x = 7; x < 25; x++) { const t = 1 - (y - 9) / 20; b.set(x, y, [60 + 130 * t, 36 + 70 * t, 22 + 30 * t], 255); }
  for (let x = 7; x < 25; x++) if (x % 3 === 0) b.vline(x, 9, 20, '#1a1014', 120);
  b.rect(4, 6, 24, 2, '#c8ccd8'); b.rect(4, 8, 2, 22, '#c8ccd8'); b.rect(26, 8, 2, 22, '#c8ccd8');
  b.rect(4, 6, 24, 1, '#ffffff', 120);
  b.rect(5, 29, 22, 3, '#3a3a44');
  b.rect(2, 4, 28, 3, '#2a2e3a'); b.rect(2, 4, 28, 1, '#6a7488');
  return b;
}
export function wellblechTop(v) {
  const b = new PixelBuffer(S, S); const base = ['#6a7480', '#80623e', '#5a7060', '#7a5a50'][v % 4]; const ramp = makeRamp(base, 4);
  for (let y = 0; y < S; y++) { const rib = y % 4; const col = rib === 0 ? ramp[3] : rib === 1 ? ramp[2] : rib === 2 ? ramp[1] : ramp[0]; for (let x = 0; x < S; x++) b.set(x, y, col); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = vnoise(x + v * 3, y, 4, v + 180); if (n > 0.6) b.set(x, y, '#7a3a1e', Math.min(255, 170 * (n - 0.58) * 4)); }
  for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) { b.set(x, y, '#c8ccd4'); b.set(x + 1, y + 1, '#202430'); }
  if (R(v, 1, 181) < 0.4) { b.shade(Mask.rect(S, S, 6, 8, 18, 14), makeRamp(['#2f4a6a', '#5a3a2a', '#3a5a3a'][v % 3], 4), { depth: 2 }); b.rect(6, 8, 18, 1, '#000000', 80); }
  b.rect(0, 0, S, 1, [200, 210, 224], 100);
  return b;
}
export function wallTop(kind, v) {
  const b = new PixelBuffer(S, S);
  const base = { ziegel: '#4a3a40', schutt: '#4c4e5a', metall: '#2c3442', server: '#161e2c', container: '#3a3640', laden: '#3a3640' }[kind] || '#3a3a46';
  const ramp = makeRamp(base, 4);
  grain(b, ramp, v + 190, { scale: 5, contrast: 0.3, speck: 0.06 });
  if (kind === 'metall') { b.hline(0, 15, S, [18, 22, 32]); b.vline(15, 0, S, [18, 22, 32]); for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) b.set(x, y, [120, 130, 150]); }
  if (kind === 'server') for (let i = 0; i < 6; i++) b.set(4 + Math.floor(R(v, i, 191) * 24), 4 + Math.floor(R(v, i, 192) * 24), '#2f8ad0');
  if (kind === 'ziegel') for (let i = 0; i < 40; i++) b.set(Math.floor(R(v, i, 193) * 32), Math.floor(R(v, i, 194) * 32), '#6a4a4a');
  if (kind === 'schutt' && R(v, 7, 195) < 0.5) for (let i = 0; i < 3; i++) { const x = 4 + Math.floor(R(v, i, 196) * 24), y = 4 + Math.floor(R(v, i, 197) * 24); b.line(x, y, x + 2 + (i % 2), y - 2, '#b4602a'); }
  b.rect(0, 0, S, 1, [255, 255, 255], 26);
  return b;
}

// ---------------------------------------------------------------- Treppen & Tore
export function treppeAb(v) {
  const b = asphalt(v + 300);
  b.rect(3, 4, 26, 26, '#0a0a10');
  for (let i = 0; i < 5; i++) { const y = 6 + i * 4; const w = 24 - i * 3; const x = 4 + Math.round(i * 1.5); b.rect(x, y, w, 3, shadeColor('#5a6272', 1 - i * 0.16)); b.rect(x, y, w, 1, shadeColor('#8a94a8', 1 - i * 0.14)); }
  b.rect(3, 4, 26, 1, '#9aa4b8'); b.vline(3, 4, 26, '#2a2e3a'); b.vline(28, 4, 26, '#2a2e3a');
  for (let x = 4; x < 28; x++) b.set(x, 28, [255, 150, 60], 70);
  return b;
}
export function treppeAuf(v) {
  const b = asphalt(v + 310);
  for (let i = 0; i < 5; i++) { const y = 24 - i * 4; b.rect(3, y, 26, 3, shadeColor('#8a94a8', 0.7 + i * 0.07)); b.rect(3, y, 26, 1, shadeColor('#c8d0e0', 0.8 + i * 0.05)); b.rect(3, y + 3, 26, 1, '#1a1e28'); }
  b.rect(3, 2, 26, 3, '#0a0a10');
  b.vline(3, 2, 26, '#d8b020'); b.vline(28, 2, 26, '#d8b020'); b.vline(4, 2, 26, '#1e1e24', 180);
  for (let i = 0; i < 4; i++) { b.set(3, 4 + i * 6, '#fff3a0'); b.set(28, 4 + i * 6, '#fff3a0'); }
  return b;
}
export function ausgang(v) {
  const b = asphalt(v + 320);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const edge = Math.abs(x - 15.5); if (edge < 11) b.set(x, y, [10, 12, 16], 150 + 90 * (y / S)); }
  for (let i = 0; i < 3; i++) { const y = 7 + i * 8; for (let k = 0; k < 8; k++) { b.set(15 - k, y + (k >> 1), '#ffd24a'); b.set(16 + k, y + (k >> 1), '#ffd24a'); b.set(15 - k, y + (k >> 1) + 1, '#a87a10'); b.set(16 + k, y + (k >> 1) + 1, '#a87a10'); } }
  for (let y = 0; y < S; y++) { const c = ((y >> 2) % 2) ? '#d8b020' : '#1e1e24'; b.set(2, y, c); b.set(3, y, c); b.set(28, y, c); b.set(29, y, c); }
  return b;
}

// ---------------------------------------------------------------- Atlas
const FLOOR_FN = { [T.ASPHALT]: asphalt, [T.BETON]: beton, [T.GRAS]: gras, [T.ERDE]: erde, [T.PFLASTER]: pflaster, [T.GITTERROST]: gitterrost, [T.TECHBODEN]: techboden, [T.FLIESEN]: fliesen, [T.TREPPE_AB]: treppeAb, [T.TREPPE_AUF]: treppeAuf, [T.AUSGANG]: ausgang, [T.TUER]: asphalt, [T.KANALBODEN]: asphalt };
const WALL_KIND = { [T.ZIEGELWAND]: 'ziegel', [T.SCHUTTWAND]: 'schutt', [T.METALLWAND]: 'metall', [T.SERVERWAND]: 'server', [T.CONTAINER]: 'container', [T.LADENTUER]: 'laden', [T.WELLBLECH]: 'wellblech', [T.VOID]: 'schutt', [T.KANALWAND]: 'metall' };
const WALL_FRONT = { ziegel: ziegelFront, schutt: schuttFront, metall: metallFront, server: serverFront, container: containerFront, laden: ladenTuer };
export const wallKind = (t) => WALL_KIND[t];

export class TileAtlas {
  constructor() { this.floor = new Map(); this.front = new Map(); this.top = new Map(); this.V = 6; }
  floorCanvas(tile, variant) {
    const fn = FLOOR_FN[tile] || asphalt;
    const key = `${tile}:${variant % this.V}`;
    if (!this.floor.has(key)) this.floor.set(key, fn(variant % this.V).toCanvas());
    return this.floor.get(key);
  }
  frontCanvas(tile, variant) {
    const kind = WALL_KIND[tile] || 'schutt';
    const key = `${kind}:${variant % this.V}`;
    if (!this.front.has(key)) this.front.set(key, (kind === 'wellblech' ? wellblechTop : WALL_FRONT[kind])(variant % this.V).toCanvas());
    return this.front.get(key);
  }
  topCanvas(tile, variant) {
    const kind = WALL_KIND[tile] || 'schutt';
    const key = `${kind}:${variant % 4}`;
    if (!this.top.has(key)) this.top.set(key, (kind === 'wellblech' ? wellblechTop(variant % 4) : wallTop(kind, variant % 4)).toCanvas());
    return this.top.get(key);
  }
}
