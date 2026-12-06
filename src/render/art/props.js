// Props: Dekoration & Interaktives. Rückgabe: { frames: [canvas...], glow: [canvas...]|null, w, h, ground: bool }.
// Anker: Unterkante Mitte der Kachel (x=16, y=32 der Kachel). Sprites dürfen darüber hinausragen.
import { PixelBuffer, Mask, makeRamp, shadeColor } from '../pixel.js';
import { hash2 } from '../../core/rng.js';

const rp = (c, n = 4) => makeRamp(c, n);
class P {
  constructor(w, h) { this.w = w; this.h = h; this.b = new PixelBuffer(w, h); this.g = new PixelBuffer(w, h); }
  glow(x, y, c, a = 255) { this.b.set(x, y, c, a); this.g.set(x, y, c, a); }
}
const glowC = (g, blur = 3) => { const c = g.toCanvas(); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.filter = `blur(${blur}px)`; x.drawImage(c, 0, 0); x.filter = 'blur(1px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.drawImage(c, 0, 0); return o; };
const R = hash2;

function baum(seed) {
  const p = new P(48, 64), b = p.b; const bark = rp('#4a3a30', 4), lf = [rp('#2f5a2a', 5), rp('#3a6a30', 5), rp('#2a4a2a', 5)];
  // Stamm (verwittert, verdreht)
  b.shade(Mask.poly(48, 64, [[21, 62], [27, 62], [26, 36], [22, 36]]), bark, { depth: 2 });
  b.line(24, 44, 14, 36, bark[2], 2); b.line(25, 40, 36, 32, bark[2], 2);
  // Kronen-Klumpen
  const blobs = [[24, 24, 13, 10], [14, 28, 9, 7], [34, 28, 9, 7], [24, 14, 9, 7], [17, 18, 7, 6], [31, 19, 7, 6]];
  blobs.forEach(([cx, cy, rx, ry], i) => b.shade(Mask.ellipse(48, 64, cx, cy, rx, ry), lf[(i + seed) % 3], { depth: 4, dither: true }));
  // abgestorbene Äste & Ranken
  b.line(24, 20, 20, 10, '#3a2a22', 1); b.line(30, 22, 36, 12, '#3a2a22', 1);
  for (let i = 0; i < 14; i++) { const x = 8 + R(i, seed, 1) * 32, y = 18 + R(i, seed, 2) * 22; b.set(x, y, '#9ad060'); }
  return b.outline({ strength: 0.28 }), p;
}
function busch(seed) {
  const p = new P(32, 24), b = p.b; const lf = rp('#3a6a2e', 5);
  for (let i = 0; i < 5; i++) b.shade(Mask.ellipse(32, 24, 7 + i * 4 - (i > 2 ? 2 : 0), 14 - (i % 2) * 2, 6, 5), rp(['#3a6a2e', '#4a7a36', '#2e5a2a'][i % 3], 5), { depth: 3, dither: true });
  for (let i = 0; i < 6; i++) { const x = 6 + R(i, seed, 3) * 20, y = 8 + R(i, seed, 4) * 10; b.set(x, y, R(i, seed, 5) < 0.4 ? '#e8d85a' : '#8ad060'); }
  b.line(10, 20, 12, 12, '#3a2a22', 1); b.line(20, 20, 18, 11, '#3a2a22', 1);
  return b.outline({ strength: 0.28 }), p;
}
function fels(seed) {
  const p = new P(32, 32), b = p.b; const c = rp('#6a6e7c', 5);
  b.shade(Mask.poly(32, 32, [[4, 28], [7, 14], [14, 7], [22, 9], [28, 17], [29, 28]]), c, { depth: 4, dither: true });
  b.line(14, 12, 12, 22, '#2a2c38', 1); b.line(20, 14, 22, 24, '#2a2c38', 1);
  for (let i = 0; i < 3; i++) b.line(8 + i * 8, 10 + i, 10 + i * 8, 4 + i, '#b4602a', 1); // Bewehrung
  b.rect(9, 20, 6, 2, '#3f6a34', 200);
  return b.outline({ strength: 0.3 }), p;
}
function fass(seed) {
  const p = new P(32, 32), b = p.b; const c = rp(['#8a4a30', '#3a5a7a', '#6a6a30'][seed % 3], 4);
  b.shade(Mask.poly(32, 32, [[9, 28], [8, 12], [10, 7], [22, 7], [24, 12], [23, 28]]), c, { depth: 3 });
  b.ellipse(16, 8, 6.5, 2.5, shadeColor(c[3], 1.1)); b.ellipse(16, 8, 5, 1.6, '#1a1a1e');
  for (const y of [13, 22]) { b.hline(8, y, 16, '#2a2a32'); b.hline(9, y + 1, 14, '#9a9aaa', 100); }
  if (seed % 3 === 0) { b.rect(13, 15, 6, 6, '#e8c020'); b.set(15, 17, '#1a1a1e'); b.set(16, 18, '#1a1a1e'); b.set(17, 17, '#1a1a1e'); }
  return b.outline({ strength: 0.28 }), p;
}
function kiste(seed) {
  const p = new P(32, 32), b = p.b; const c = rp('#7a5a38', 4);
  b.shadeRect(6, 12, 20, 16, c, { depth: 3 });
  b.hline(6, 12, 20, c[3]); b.rect(6, 12, 20, 1, c[3]);
  for (const x of [6, 24]) b.vline(x, 12, 16, '#2a1c10'); b.hline(6, 19, 20, '#2a1c10'); b.line(6, 12, 25, 27, '#3a2a18', 1); b.line(25, 12, 6, 27, '#3a2a18', 1);
  b.rect(14, 8, 4, 4, '#6a4a2a'); b.rect(13, 9, 6, 1, c[3]);
  return b.outline({ strength: 0.28 }), p;
}
function truhe(seed, open = false) {
  const p = new P(32, 32), b = p.b; const m = rp('#4a5a70', 4);
  b.shadeRect(5, 14, 22, 14, m, { depth: 3 });
  b.shade(Mask.poly(32, 32, [[5, 14], [8, 8], [24, 8], [27, 14]]), rp('#5a6a82', 4), { depth: 2 });
  if (!open) { b.rect(14, 15, 4, 5, '#1a1e28'); p.glow(15, 17, '#ffd24a'); p.glow(16, 17, '#ffd24a'); b.hline(5, 14, 22, '#1a1e28'); p.glow(7, 20, '#3fe0ff'); p.glow(24, 20, '#3fe0ff'); }
  else { b.rect(7, 9, 18, 4, '#0a0c12'); p.glow(11, 11, '#ffd24a', 120); p.glow(19, 11, '#ffd24a', 120); b.shadeRect(5, 4, 22, 4, m, { depth: 2 }); }
  b.hline(5, 21, 22, '#222a38'); for (const [x, y] of [[7, 17], [24, 17], [7, 25], [24, 25]]) b.set(x, y, '#c8d0dc');
  return b.outline({ strength: 0.28 }), p;
}
function wrack(seed) {
  const p = new P(48, 40), b = p.b; const col = rp(['#7a3a30', '#3a5a7a', '#6a6a58', '#4a4a50'][seed % 4], 5);
  b.shade(Mask.poly(48, 40, [[3, 32], [4, 22], [12, 18], [18, 10], [32, 10], [38, 18], [45, 22], [45, 32]]), col, { depth: 4 });
  b.shade(Mask.poly(48, 40, [[16, 21], [19, 12], [30, 12], [34, 21]]), rp('#3a4a5a', 4), { depth: 2 });
  b.line(25, 13, 25, 20, '#10141c', 1); b.line(19, 13, 17, 20, '#10141c', 1);
  for (const x of [11, 35]) { b.disc(x, 33, 5, '#14161c'); b.disc(x, 33, 2.4, '#8a8e98'); }
  for (let i = 0; i < 30; i++) { const x = 4 + R(i, seed, 11) * 40, y = 14 + R(i, seed, 12) * 18; b.set(x, y, '#8a4a22', 200); }
  b.rect(4, 26, 3, 3, '#3a2a22'); b.rect(41, 26, 4, 2, '#e8e0a0', 180);
  b.hline(3, 31, 42, '#10121a', 120);
  return b.outline({ strength: 0.26 }), p;
}
function laterne(seed) {
  const p = new P(24, 64), b = p.b; const m = rp('#4a5262', 4);
  b.shadeRect(10, 14, 3, 48, m, { depth: 1 }); b.shadeRect(7, 56, 9, 6, m, { depth: 2 });
  b.line(11, 14, 17, 8, m[2], 2); b.shadeRect(15, 6, 7, 4, m, { depth: 1 });
  p.glow(17, 11, '#ffe9a8'); p.glow(18, 11, '#ffe9a8'); p.glow(19, 11, '#ffe9a8'); p.glow(18, 10, '#fff4d0');
  return b.outline({ strength: 0.28 }), p;
}
function fire(frame, big = false) {
  const p = new P(32, 40), b = p.b;
  const flame = [['#ff4a1a', 9], ['#ff8a2a', 7], ['#ffc83a', 5], ['#fff2a0', 3]];
  const sway = [0, 1, 0, -1][frame % 4], h = [10, 12, 11, 13][frame % 4] + (big ? 4 : 0);
  flame.forEach(([c, w], i) => { const hh = h - i * 2; for (let y = 0; y < hh; y++) { const t = y / hh; const ww = Math.max(1, Math.round(w * (1 - t) * (0.85 + 0.15 * Math.sin(y + frame * 1.7)))); const x0 = 16 - (ww >> 1) + Math.round(sway * t * 2); for (let x = 0; x < ww; x++) p.glow(x0 + x, 24 - y - i, c); } });
  for (let i = 0; i < 4; i++) { const x = 12 + (hash2(i, frame, 3) * 8), y = 8 + hash2(i, frame, 4) * 6; p.glow(Math.round(x), Math.round(y), '#ffd070'); }
  return p;
}
function tonnenfeuer(frame) {
  const p = fire(frame), b = p.b;
  const c = rp('#6a4a38', 4);
  b.shade(Mask.poly(32, 40, [[9, 38], [8, 24], [10, 22], [22, 22], [24, 24], [23, 38]]), c, { depth: 3 });
  b.hline(8, 28, 16, '#2a2018'); b.hline(8, 34, 16, '#2a2018');
  for (const x of [11, 14, 17, 20]) b.set(x, 23, '#ff9a3a');
  b.rect(9, 22, 14, 1, '#1a1210');
  return b.outline({ strength: 0.28 }), p;
}
function lagerfeuer(frame) {
  const p = fire(frame, true), b = p.b;
  // Steinring & Holz
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.shadeEllipse(16 + Math.cos(a) * 9, 30 + Math.sin(a) * 4, 2.6, 2, rp('#6a6a74', 4)); }
  b.line(10, 29, 22, 33, '#4a3020', 2); b.line(22, 29, 10, 33, '#5a3a24', 2);
  return b.outline({ strength: 0.28 }), p;
}
function knochen(seed) {
  const p = new P(32, 20), b = p.b;
  b.line(6, 12, 14, 9, '#d8d4c4', 1); b.line(10, 15, 22, 13, '#c8c4b4', 1); b.shadeEllipse(21, 8, 3.2, 2.8, rp('#d8d4c4', 4)); b.rect(20, 8, 1, 1, '#1a1a1e'); b.rect(22, 8, 1, 1, '#1a1a1e');
  for (let i = 0; i < 4; i++) b.line(12 + i * 3, 11 + i, 14 + i * 3, 14, '#bcb8a8', 1);
  return b.outline({ strength: 0.3 }), p;
}
function schrott(seed) {
  const p = new P(32, 24), b = p.b;
  for (let i = 0; i < 6; i++) { const x = 4 + R(i, seed, 21) * 20, y = 8 + R(i, seed, 22) * 10; const c = rp(['#6a7080', '#8a5a3a', '#4a5262'][i % 3], 4); b.shade(Mask.poly(32, 24, [[x, y + 4], [x + 2, y], [x + 7, y + 1], [x + 8, y + 4]]), c, { depth: 2 }); }
  b.line(8, 14, 20, 10, '#2a2e3a', 1); b.set(14, 8, '#ff5a2a'); b.set(22, 16, '#3fe0ff');
  return b.outline({ strength: 0.28 }), p;
}
function trummer(seed) {
  const p = new P(32, 20), b = p.b;
  for (let i = 0; i < 9; i++) { const x = 3 + R(i, seed, 31) * 24, y = 4 + R(i, seed, 32) * 12; b.shade(Mask.poly(32, 20, [[x, y + 3], [x + 1, y], [x + 4, y], [x + 5, y + 3]]), rp(['#6e717c', '#8a6a5a'][i % 2], 3), { depth: 1 }); }
  return b.outline({ strength: 0.3 }), p;
}
function brunnen() {
  const p = new P(32, 48), b = p.b; const m = rp('#5a6678', 4);
  b.shadeRect(8, 20, 16, 24, m, { depth: 3 }); b.rect(6, 16, 20, 6, '#7a8aa0'); b.hline(6, 16, 20, '#c8d4e4');
  p.glow(13, 26, '#4fd8ff'); p.glow(18, 26, '#4fd8ff'); p.glow(15, 30, '#4fd8ff', 150); b.rect(14, 34, 4, 5, '#2fb8e0'); b.rect(12, 38, 8, 4, '#1a2a3a');
  b.line(16, 8, 16, 16, '#3a4252', 2); b.line(16, 8, 22, 8, '#3a4252', 2); b.rect(21, 8, 2, 4, '#4fd8ff');
  return b.outline({ strength: 0.28 }), p;
}
function tisch() { const p = new P(32, 28), b = p.b; b.shadeRect(4, 12, 24, 5, rp('#7a5a3a', 4), { depth: 2 }); for (const x of [6, 24]) b.shadeRect(x, 17, 3, 9, rp('#5a4028', 4), { depth: 1 }); b.rect(10, 8, 4, 4, '#d0d4de'); b.rect(18, 9, 3, 3, '#a02a2a'); return b.outline({ strength: 0.28 }), p; }
function bank() { const p = new P(32, 24), b = p.b; b.shadeRect(3, 12, 26, 4, rp('#6a5030', 4), { depth: 2 }); b.shadeRect(3, 6, 26, 4, rp('#6a5030', 4), { depth: 1 }); for (const x of [6, 24]) b.shadeRect(x, 16, 3, 7, rp('#4a3820', 4), { depth: 1 }); return b.outline({ strength: 0.28 }), p; }
function stand() {
  const p = new P(40, 52), b = p.b;
  for (let i = 0; i < 40; i += 4) b.shadeRect(i, 12, 4, 10, rp(i % 8 ? '#d8d4c4' : '#c83a2a', 4), { depth: 1 });
  b.line(3, 22, 3, 46, '#4a3a2a', 2); b.line(36, 22, 36, 46, '#4a3a2a', 2);
  b.shadeRect(4, 32, 32, 6, rp('#6a5030', 4), { depth: 2 });
  for (const [x, c] of [[8, '#8a94a4'], [15, '#d8a020'], [22, '#3a8ad0'], [29, '#c0623a']]) b.shadeRect(x, 27, 5, 5, rp(c, 4), { depth: 1 });
  p.glow(20, 18, '#ffe9a8'); p.glow(21, 18, '#ffe9a8');
  return b.outline({ strength: 0.28 }), p;
}
function zaun() { const p = new P(32, 28), b = p.b; for (let x = 2; x < 30; x += 4) { b.vline(x, 8, 18, '#6a7080'); b.vline(x + 1, 8, 18, '#2a2e3a'); } b.hline(0, 12, 32, '#8a94a4'); b.hline(0, 20, 32, '#8a94a4'); b.hline(0, 13, 32, '#2a2e3a'); for (let i = 0; i < 8; i++) b.line(2 + i * 4, 12, 4 + i * 4, 20, '#4a5262', 1); return b.outline({ strength: 0.28 }), p; }
function sandsack() { const p = new P(32, 26), b = p.b; const c = rp('#a0906a', 4); for (const [x, y] of [[2, 14], [12, 14], [22, 14], [7, 6], [17, 6]]) b.shadeEllipse(x + 5, y + 5, 6, 4.4, c, { depth: 2 }); b.line(5, 14, 9, 14, '#7a6a48', 1); return b.outline({ strength: 0.28 }), p; }
function terminal(frame = 0) {
  const p = new P(32, 40), b = p.b; const m = rp('#4a5262', 4);
  b.shadeRect(7, 28, 18, 10, m, { depth: 2 }); b.shadeRect(8, 8, 16, 20, m, { depth: 3 });
  b.rect(10, 10, 12, 14, '#041014');
  for (let y = 12; y < 22; y += 2) { const w = 3 + Math.floor(hash2(y, frame, 7) * 7); for (let x = 0; x < w; x++) p.glow(11 + x, y, '#4aff9a'); }
  p.glow(11, 22 - (frame % 2) * 0, frame % 2 ? '#4aff9a' : '#0a3a22');
  for (let x = 9; x < 23; x += 3) b.set(x, 32, '#9aa4b4');
  return b.outline({ strength: 0.28 }), p;
}
function schrein(frame = 0) {
  const p = new P(32, 48), b = p.b; const m = rp('#7a8494', 4);
  b.shadeRect(6, 36, 20, 10, rp('#3a4252', 4), { depth: 2 });
  b.shade(Mask.poly(32, 48, [[9, 36], [11, 10], [21, 10], [23, 36]]), m, { depth: 3 });
  b.rect(13, 16, 6, 14, '#06141a');
  for (let i = 0; i < 6; i++) p.glow(15 + (i % 2), 18 + i * 2, '#4fe8d0');
  for (let x = 12; x < 20; x++) p.glow(x, 14, (x + frame) % 3 ? '#4fe8d0' : '#fff');
  b.rect(14, 8, 4, 2, '#d83a3a'); b.rect(15, 6, 2, 6, '#d83a3a'); b.rect(13, 8, 6, 2, '#d83a3a');
  return b.outline({ strength: 0.28 }), p;
}
function konsole() { const p = new P(32, 32), b = p.b; b.shadeRect(5, 14, 22, 14, rp('#2a3446', 4), { depth: 3 }); b.shade(Mask.poly(32, 32, [[5, 14], [8, 8], [24, 8], [27, 14]]), rp('#3a4660', 4), { depth: 2 }); for (let x = 8; x < 25; x += 3) p.glow(x, 11, hash2(x, 1, 5) < 0.5 ? '#4aff8a' : '#ff5a3a'); b.rect(9, 17, 14, 7, '#06141a'); for (let i = 0; i < 4; i++) p.glow(10, 18 + i * 2 - 0, '#3fe0ff', 200), b.hline(11, 18 + i * 2, 4 + i * 2, '#2a8aa0'); return b.outline({ strength: 0.28 }), p; }
function foerderband(frame = 0) { const p = new P(32, 28), b = p.b; b.shadeRect(2, 12, 28, 12, rp('#3a4252', 4), { depth: 2 }); for (let x = 3 + frame * 2; x < 29; x += 6) b.rect(x, 14, 3, 6, '#1a1e28'); b.rect(2, 12, 28, 1, '#aab0bc'); for (const x of [4, 28]) b.disc(x, 18, 3, '#8a94a4'); b.rect(4, 8, 6, 4, '#d8a020'); return b.outline({ strength: 0.28 }), p; }
function rohr() { const p = new P(32, 40), b = p.b; for (const x of [8, 18]) { b.shade(Mask.rect(32, 40, x, 2, 5, 34), rp('#6a7280', 4), { depth: 2 }); b.rect(x - 1, 14, 7, 2, '#aab0bc'); b.rect(x - 1, 30, 7, 2, '#aab0bc'); } b.rect(26, 22, 3, 14, '#3a4252'); b.rect(0, 22, 26, 4, '#5a6270'); p.glow(27, 20, '#ff5a3a'); return b.outline({ strength: 0.28 }), p; }
function servertuerm() { const p = new P(32, 56), b = p.b; b.shadeRect(6, 8, 20, 46, rp('#1c2432', 4), { depth: 3 }); for (let y = 12; y < 50; y += 6) { b.shadeRect(8, y, 16, 4, rp('#2a3448', 4), { depth: 1 }); for (let x = 10; x < 22; x += 3) if (hash2(x, y, 7) < 0.6) p.glow(x, y + 1, hash2(x, y, 9) < 0.5 ? '#3fb0ff' : '#4aff8a'); } b.rect(6, 6, 20, 2, '#4a5870'); return b.outline({ strength: 0.28 }), p; }
function kabel(seed) { const p = new P(32, 20), b = p.b; for (let k = 0; k < 3; k++) { let x = 2, y = 8 + k * 3; for (let i = 0; i < 28; i++) { x++; y += Math.round(Math.sin(i / 3 + k + seed) * 0.6); b.set(x, y, ['#2a2e3a', '#a02a2a', '#d8a020'][k]); } } return p; }
function pfuetze(seed) { const p = new P(32, 20), b = p.b; b.ellipse(16, 10, 12, 5.5, '#10202e', 220); b.ellipse(15, 9, 9, 3.6, '#1c3a52', 200); b.hline(8, 8, 5, '#6a98c0', 150); b.hline(17, 11, 6, '#6a98c0', 100); return p; }
function schild() { const p = new P(24, 48), b = p.b; b.shadeRect(11, 16, 3, 30, rp('#4a5262', 4), { depth: 1 }); b.shadePoly([[3, 6], [12, 2], [21, 6], [21, 18], [3, 18]], rp('#d8b020', 4), { depth: 2 }); b.rect(10, 7, 3, 6, '#1a1a1e'); b.rect(10, 14, 3, 2, '#1a1a1e'); return b.outline({ strength: 0.28 }), p; }
function stuhl() { const p = new P(24, 24), b = p.b; b.shadeRect(7, 12, 10, 3, rp('#6a5030', 4), { depth: 1 }); b.shadeRect(7, 6, 10, 6, rp('#6a5030', 4), { depth: 1 }); b.vline(8, 15, 6, '#3a2a18'); b.vline(15, 15, 6, '#3a2a18'); return b.outline({ strength: 0.28 }), p; }
function antenne() { const p = new P(32, 96), b = p.b; b.line(16, 94, 16, 8, '#6a7080', 2); for (let y = 90; y > 12; y -= 12) { b.line(16, y, 8, y - 12, '#4a5262', 1); b.line(16, y, 24, y - 12, '#4a5262', 1); } b.shadeRect(8, 20, 16, 2, rp('#8a94a4', 4), { depth: 1 }); b.shadeRect(10, 36, 12, 2, rp('#8a94a4', 4), { depth: 1 }); p.glow(16, 6, '#ff2a2a'); p.glow(16, 7, '#ff2a2a'); p.glow(15, 7, '#ff8a8a'); return b.outline({ strength: 0.28 }), p; }
function graffiti() { const p = new P(32, 32), b = p.b; return p; }
function kern() { const p = new P(32, 32), b = p.b; return p; }
function toasterProp() { return knochen(1); }

const BUILD = {
  baum: (s) => [baum(s)], busch: (s) => [busch(s)], fels: (s) => [fels(s)], fass: (s) => [fass(s)], kiste: (s) => [kiste(s)],
  truhe: (s) => [truhe(s, false)], truhe_open: (s) => [truhe(s, true)], wrack: (s) => [wrack(s)], laterne: (s) => [laterne(s)],
  tonnenfeuer: () => [0, 1, 2, 3].map((f) => tonnenfeuer(f)), lagerfeuer: () => [0, 1, 2, 3].map((f) => lagerfeuer(f)),
  knochen: (s) => [knochen(s)], schrott: (s) => [schrott(s)], trummer: (s) => [trummer(s)], brunnen: () => [brunnen()],
  tisch: () => [tisch()], bank: () => [bank()], stand: () => [stand()], zaun: () => [zaun()], sandsack: () => [sandsack()],
  terminal: () => [0, 1, 2].map((f) => terminal(f)), schrein: () => [0, 1, 2].map((f) => schrein(f)), konsole: () => [konsole()],
  foerderband: () => [0, 1, 2].map((f) => foerderband(f)), rohr: () => [rohr()], servertuerm: () => [servertuerm()],
  kabel: (s) => [kabel(s)], pfuetze: (s) => [pfuetze(s)], schild: () => [schild()], stuhl: () => [stuhl()], antenne: () => [antenne()],
  graffiti: () => [graffiti()], kern: () => [kern()], toaster: () => [toasterProp()],
};
const GROUND = new Set(['knochen', 'schrott', 'trummer', 'kabel', 'pfuetze', 'graffiti']);
export const ANIM_FPS = { tonnenfeuer: 9, lagerfeuer: 9, terminal: 2, schrein: 3, foerderband: 6 };

export class PropAtlas {
  constructor() { this.cache = new Map(); }
  get(type, seed = 0) {
    const sv = ['baum', 'busch', 'fass', 'wrack', 'schrott', 'trummer', 'knochen', 'kabel', 'fels'].includes(type) ? seed % 4 : 0;
    const key = `${type}:${sv}`;
    if (!this.cache.has(key)) {
      const fn = BUILD[type] || BUILD.fels;
      const parts = fn(sv);
      this.cache.set(key, { frames: parts.map((p) => p.b.toCanvas()), glow: parts.map((p) => glowC(p.g)), w: parts[0].w, h: parts[0].h, ground: GROUND.has(type), fps: ANIM_FPS[type] || 0 });
    }
    return this.cache.get(key);
  }
}
