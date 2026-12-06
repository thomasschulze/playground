// 24×24 Symbole für Gegenstände, Fertigkeiten und Statuseffekte (prozedural, mit Outline).
import { PixelBuffer, Mask, makeRamp, shadeColor } from '../pixel.js';

const rp = (c, n = 4) => makeRamp(c, n);
const N = 24;
const steel = rp('#9aa4b4', 4), dark = rp('#3a4252', 4), wood = rp('#8a5a30', 4), gold = rp('#e0b030', 4);
const mk = () => new PixelBuffer(N, N);
const fin = (b, s = 0.3) => b.outline({ strength: s });

const ITEM = {
  crowbar: () => { const b = mk(); b.line(5, 19, 17, 5, steel[2], 3); b.line(5, 19, 17, 5, steel[3], 1); b.line(17, 5, 20, 7, '#c8602a', 2); b.line(4, 20, 6, 18, '#c8602a', 2); return b; },
  knife: () => { const b = mk(); b.line(8, 15, 18, 5, '#d8e0ec', 2); b.line(9, 16, 19, 6, '#8a94a4', 1); b.line(6, 18, 9, 15, '#3a2a22', 3); b.line(8, 13, 11, 16, gold[2], 1); return b; },
  machete: () => { const b2 = mk(); b2.shade(Mask.poly(N, N, [[9, 16], [17, 4], [20, 5], [14, 18]]), steel, { depth: 2 }); b2.line(7, 20, 11, 16, '#3a2a22', 3); b2.line(9, 14, 13, 18, gold[2], 1); return b2; },
  axe: () => { const b = mk(); b.line(5, 20, 16, 6, wood[2], 2); b.shade(Mask.poly(N, N, [[12, 3], [20, 6], [19, 14], [13, 11]]), steel, { depth: 3 }); b.line(13, 4, 19, 12, '#e8eef6', 1); return b; },
  spear: () => { const b = mk(); b.line(4, 21, 18, 7, wood[2], 2); b.poly([[22, 2], [19, 11], [13, 5]], '#d8e0ec'); b.line(22, 2, 16, 8, '#8a94a4', 1); return b; },
  shockblade: () => { const b = mk(); b.line(7, 17, 19, 5, '#9ae8ff', 3); b.line(7, 17, 19, 5, '#e8ffff', 1); b.line(5, 20, 8, 17, '#2a2a32', 3); b.line(7, 13, 11, 17, '#3fe0ff', 1); for (const [x, y] of [[12, 9], [15, 7], [10, 12]]) b.set(x + 2, y + 2, '#3fe0ff'); return b; },
  pistol: () => { const b = mk(); b.shadeRect(4, 8, 15, 5, rp('#4a4e58', 4), { depth: 2 }); b.shadeRect(6, 12, 4, 7, rp('#6a4a2a', 4), { depth: 1 }); b.rect(13, 13, 3, 2, '#2a2e36'); b.rect(17, 7, 3, 1, '#9aa4b4'); return b; },
  crossbow: () => { const b = mk(); b.line(4, 12, 20, 12, wood[2], 3); b.line(8, 5, 8, 19, steel[2], 1); b.line(8, 5, 18, 11, '#d0c8b0', 1); b.line(8, 19, 18, 13, '#d0c8b0', 1); b.line(12, 12, 22, 12, '#d8e0ec', 1); return b; },
  rifle: () => { const b = mk(); b.shadeRect(2, 10, 20, 4, rp('#4a4e58', 4), { depth: 2 }); b.shadeRect(2, 11, 6, 5, rp('#6a4a2a', 4), { depth: 1 }); b.rect(12, 7, 5, 3, '#2a2e36'); b.rect(14, 14, 2, 4, '#2a2e36'); return b; },
  railgun: () => { const b = mk(); b.shadeRect(2, 9, 21, 6, rp('#3a4458', 4), { depth: 2 }); for (const x of [6, 10, 14, 18]) { b.rect(x, 10, 2, 4, '#3fe0ff'); } b.rect(3, 15, 4, 4, '#2a2e3a'); return b; },
  terminal: () => { const b = mk(); b.shadeRect(5, 4, 14, 17, rp('#3a4458', 4), { depth: 2 }); b.rect(7, 6, 10, 8, '#041014'); for (let i = 0; i < 4; i++) b.hline(8, 7 + i * 2, 3 + (i * 2) % 6, '#4aff9a'); for (let i = 0; i < 3; i++) b.set(8 + i * 3, 17, '#9aa4b4'); return b; },
  glove: () => { const b = mk(); b.shade(Mask.poly(N, N, [[6, 20], [5, 10], [8, 8], [9, 4], [11, 8], [13, 3], [15, 8], [17, 5], [18, 11], [19, 20]]), rp('#2a3040', 4), { depth: 3 }); for (const [x, y] of [[9, 12], [13, 11], [16, 13], [12, 17]]) b.set(x, y, '#3fe0ff'); return b; },
  staff: () => { const b = mk(); b.line(6, 21, 17, 7, '#5a5a66', 2); b.disc(18, 6, 3.5, '#1a2a3a'); b.disc(18, 6, 2, '#3fe0ff'); b.set(17, 5, '#e8ffff'); return b; },
  shield: () => { const b = mk(); b.shade(Mask.poly(N, N, [[4, 4], [20, 4], [20, 14], [12, 21], [4, 14]]), rp('#8a6a50', 4), { depth: 3 }); b.rect(11, 5, 2, 15, '#2a2e3a', 180); b.hline(5, 11, 14, '#2a2e3a'); b.rect(7, 6, 3, 3, '#e8e8f0'); return b; },
  stopsign: () => { const b = mk(); b.shade(Mask.poly(N, N, [[8, 2], [16, 2], [22, 8], [22, 16], [16, 22], [8, 22], [2, 16], [2, 8]]), rp('#c02a2a', 4), { depth: 3 }); b.rect(5, 10, 14, 4, '#f4f4f4'); for (const x of [6, 9, 12, 15]) b.rect(x, 11, 2, 2, '#c02a2a'); return b; },
  riot: () => { const b = mk(); b.shade(Mask.poly(N, N, [[6, 2], [18, 2], [19, 20], [5, 20]]), rp('#3a4a6a', 4), { depth: 3 }); b.rect(8, 7, 8, 4, '#8ab0e0'); b.hline(6, 16, 12, '#e8e8f0'); return b; },
  capacitor: () => { const b = mk(); b.shadeRect(6, 6, 12, 14, rp('#2a4a6a', 4), { depth: 2 }); b.rect(6, 6, 12, 2, '#8a94a4'); b.line(10, 2, 10, 6, '#aab0bc', 1); b.line(14, 2, 14, 6, '#aab0bc', 1); b.rect(9, 10, 6, 6, '#3fe0ff'); b.set(11, 12, '#e8ffff'); return b; },
  cap: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 11, 12, 8, 6).subtract(Mask.rect(N, N, 0, 14, 24, 10)), rp('#8a3a30', 4), { depth: 3 }); b.shadeRect(10, 14, 12, 3, rp('#6a2a22', 4), { depth: 1 }); b.set(10, 9, '#e8e8e8'); return b; },
  hardhat: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 13, 9, 8).subtract(Mask.rect(N, N, 0, 15, 24, 10)), rp('#e8c030', 4), { depth: 3 }); b.rect(2, 15, 20, 3, '#b8901a'); b.rect(11, 5, 2, 7, '#fff0a0'); return b; },
  moto: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 12, 9, 9), rp('#4a5060', 4), { depth: 3 }); b.rect(4, 10, 16, 6, '#0a0e16'); b.hline(4, 10, 16, '#7a8aa0'); b.rect(6, 12, 4, 1, '#9fc8ff'); return b; },
  combathelm: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 12, 9, 8).subtract(Mask.rect(N, N, 0, 16, 24, 10)), rp('#4a5a40', 4), { depth: 3 }); b.rect(3, 16, 18, 2, '#2a3226'); for (const [x, y] of [[8, 9], [14, 8], [11, 12]]) b.set(x, y, '#6a7a5a'); return b; },
  goggles: () => { const b = mk(); b.rect(3, 9, 18, 7, '#2a2216'); b.disc(8, 12.5, 4, '#10161e'); b.disc(16, 12.5, 4, '#10161e'); b.disc(8, 12.5, 2.5, '#7fff6a'); b.disc(16, 12.5, 2.5, '#7fff6a'); b.set(7, 11, '#e8ffe0'); b.set(15, 11, '#e8ffe0'); return b; },
  jacket: () => { const b = mk(); b.shade(Mask.poly(N, N, [[6, 3], [18, 3], [22, 9], [20, 20], [4, 20], [2, 9]]), rp('#6a4a30', 4), { depth: 3 }); b.vline(12, 4, 16, '#2a1c10'); b.rect(8, 4, 2, 4, '#8a6040'); b.rect(14, 4, 2, 4, '#8a6040'); return b; },
  vest: () => { const b = mk(); b.shade(Mask.poly(N, N, [[7, 3], [17, 3], [20, 10], [18, 21], [6, 21], [4, 10]]), rp('#3a4048', 4), { depth: 3 }); b.rect(6, 14, 12, 2, '#c8a020'); b.rect(6, 17, 12, 1, '#c8a020'); b.vline(12, 3, 18, '#1a1e24'); return b; },
  coat: () => { const b = mk(); b.shade(Mask.poly(N, N, [[7, 2], [17, 2], [22, 10], [21, 23], [3, 23], [2, 10]]), rp('#2a3038', 4), { depth: 3 }); b.vline(12, 3, 20, '#10141a'); for (const y of [8, 12, 16]) b.set(10, y, '#8a94a4'); return b; },
  exo: () => { const b = mk(); b.shade(Mask.poly(N, N, [[7, 3], [17, 3], [21, 9], [18, 21], [6, 21], [3, 9]]), rp('#c8d0dc', 4), { depth: 3 }); b.rect(9, 8, 6, 6, '#1a2a3a'); b.rect(10, 9, 4, 4, '#3fe0ff'); b.hline(5, 17, 14, '#3fb0d8'); return b; },
  sneakers: () => { const b = mk(); b.shade(Mask.poly(N, N, [[3, 18], [3, 11], [9, 9], [13, 14], [21, 15], [21, 18]]), rp('#c8c8d0', 4), { depth: 2 }); b.rect(3, 17, 18, 2, '#e04a4a'); b.hline(5, 12, 5, '#4a4a54'); return b; },
  boots: () => { const b = mk(); b.shade(Mask.poly(N, N, [[5, 20], [5, 4], [12, 4], [12, 13], [21, 15], [21, 20]]), rp('#6a4a2a', 4), { depth: 3 }); b.rect(5, 19, 16, 2, '#1a1410'); b.hline(5, 6, 7, '#2a1c10'); return b; },
  combatboots: () => { const b = mk(); b.shade(Mask.poly(N, N, [[4, 20], [4, 3], [12, 3], [12, 13], [21, 15], [21, 20]]), rp('#3a3a30', 4), { depth: 3 }); for (const y of [6, 9, 12]) b.hline(5, y, 6, '#8a8a7a'); b.rect(4, 19, 17, 2, '#10100c'); return b; },
  ring: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 13, 7, 7).subtract(Mask.ellipse(N, N, 12, 13, 4, 4)), rp('#b87333', 4), { depth: 2 }); b.disc(12, 5, 2, '#3fe0ff'); return b; },
  chipring: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 13, 7, 7).subtract(Mask.ellipse(N, N, 12, 13, 4, 4)), rp('#8a94a4', 4), { depth: 2 }); b.shadeRect(9, 2, 6, 5, rp('#1a3a2a', 4), { depth: 1 }); b.set(10, 4, '#d8a020'); b.set(13, 4, '#d8a020'); return b; },
  dogtag: () => { const b = mk(); b.line(6, 2, 12, 12, '#6a7080', 1); b.line(18, 2, 12, 12, '#6a7080', 1); b.shade(Mask.poly(N, N, [[8, 11], [16, 11], [17, 21], [7, 21]]), rp('#aab0bc', 4), { depth: 2 }); for (const y of [14, 16, 18]) b.hline(9, y, 6, '#4a5060'); return b; },
  crystal: () => { const b = mk(); b.shade(Mask.poly(N, N, [[12, 2], [19, 9], [16, 21], [8, 21], [5, 9]]), rp('#3fb0e0', 5), { depth: 3 }); b.line(12, 3, 12, 20, '#e8ffff', 1); b.set(9, 8, '#ffffff'); return b; },
  gel: () => { const b = mk(); b.shade(Mask.poly(N, N, [[8, 8], [16, 8], [18, 20], [6, 20]]), rp('#2fb8e0', 4), { depth: 3 }); b.rect(9, 3, 6, 5, '#8a94a4'); b.rect(8, 8, 8, 2, '#d8dce6'); b.rect(9, 13, 6, 3, '#e8ffff', 160); return b; },
  bandage: () => { const b = mk(); b.shade(Mask.poly(N, N, [[3, 9], [21, 9], [21, 16], [3, 16]]), rp('#e8c8a0', 4), { depth: 2 }); b.rect(9, 9, 6, 7, '#f4ecd8'); b.set(11, 12, '#c04a4a'); b.set(12, 12, '#c04a4a'); b.set(13, 12, '#c04a4a'); return b; },
  can: () => { const b = mk(); b.shade(Mask.rect(N, N, 6, 6, 12, 15), rp('#8a8a94', 4), { depth: 3 }); b.rect(6, 10, 12, 6, '#c8602a'); b.rect(8, 12, 8, 2, '#f0e0a0'); b.ellipse(12, 6, 6, 1.6, '#c8ccd8'); return b; },
  syringe: () => { const b = mk(); b.line(5, 19, 17, 7, '#e8eef6', 3); b.line(6, 18, 14, 10, '#4aff9a', 1); b.line(17, 7, 21, 3, '#9aa4b4', 1); b.line(3, 21, 6, 18, '#8a94a4', 2); b.line(17, 9, 19, 7, '#3a4252', 3); return b; },
  adrenaline: () => { const b = mk(); b.line(5, 19, 17, 7, '#e8eef6', 3); b.line(6, 18, 14, 10, '#ff4a4a', 1); b.line(17, 7, 21, 3, '#9aa4b4', 1); b.line(17, 9, 19, 7, '#3a4252', 3); for (const [x, y] of [[8, 6], [4, 10]]) { b.set(x, y, '#ffd24a'); b.set(x + 1, y + 1, '#ffd24a'); } return b; },
  emp: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 13, 7, 7), rp('#4a5a40', 4), { depth: 3 }); b.rect(9, 3, 6, 4, '#8a94a4'); b.rect(10, 1, 4, 2, '#c8ccd8'); b.line(10, 10, 14, 13, '#3fe0ff', 1); b.line(14, 13, 10, 16, '#3fe0ff', 1); b.line(11, 10, 11, 17, '#3fe0ff', 1); return b; },
  molotov: () => { const b = mk(); b.shade(Mask.poly(N, N, [[8, 9], [16, 9], [18, 21], [6, 21]]), rp('#4a8a3a', 4), { depth: 3 }); b.rect(10, 4, 4, 5, '#4a8a3a'); b.rect(11, 3, 2, 2, '#d8d4c4'); for (const [x, y, c] of [[12, 0, '#ffd24a'], [11, 1, '#ff8a2a'], [13, 1, '#ff8a2a'], [12, 2, '#ff4a1a']]) b.set(x, y, c); b.rect(8, 14, 8, 3, '#c8c0a0'); return b; },
  scrap: () => { const b = mk(); for (const [x, y, c] of [[3, 12, '#6a7080'], [10, 8, '#8a5a3a'], [8, 15, '#4a5262'], [14, 13, '#9aa4b4']]) b.shade(Mask.poly(N, N, [[x, y + 5], [x + 3, y], [x + 8, y + 1], [x + 9, y + 6]]), rp(c, 4), { depth: 2 }); return b; },
  board: () => { const b = mk(); b.shadeRect(3, 5, 18, 14, rp('#2a8a4a', 4), { depth: 3 }); for (const [x, y] of [[6, 8], [11, 12], [16, 8]]) { b.rect(x, y, 3, 3, '#1a2a1a'); } b.line(5, 16, 18, 16, '#d8b030', 1); b.line(8, 7, 8, 17, '#d8b030', 1); return b; },
  cpu: () => { const b = mk(); b.shadeRect(5, 5, 14, 14, rp('#2a2e36', 4), { depth: 3 }); b.rect(8, 8, 8, 8, '#8a94a4'); b.rect(10, 10, 4, 4, '#3fb0e0'); for (let i = 0; i < 4; i++) { b.rect(7 + i * 3, 2, 1, 3, '#d8b030'); b.rect(7 + i * 3, 19, 1, 3, '#d8b030'); b.rect(2, 7 + i * 3, 3, 1, '#d8b030'); b.rect(19, 7 + i * 3, 3, 1, '#d8b030'); } return b; },
  bread: () => { const b = mk(); b.shade(Mask.poly(N, N, [[4, 18], [3, 10], [7, 6], [17, 6], [21, 10], [20, 18]]), rp('#6a4a2a', 4), { depth: 3 }); for (const [x, y] of [[9, 9], [14, 11], [7, 13]]) b.set(x, y, '#4a8a3a'); b.hline(7, 8, 8, '#8a6a3a'); return b; },
  keycard: () => { const b = mk(); b.shadeRect(3, 6, 18, 12, rp('#c02a2a', 4), { depth: 2 }); b.rect(5, 8, 5, 5, '#d8b030'); b.rect(12, 14, 7, 2, '#e8e8f0'); b.rect(3, 9, 18, 1, '#1a1a1e'); return b; },
  gold: () => { const b = mk(); b.shade(Mask.ellipse(N, N, 12, 12, 7, 7), rp('#c8c8d0', 4), { depth: 3 }); b.shade(Mask.ellipse(N, N, 12, 12, 3, 3).subtract(Mask.ellipse(N, N, 12, 12, 1, 1)), rp('#8a8a94', 4)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.set(12 + Math.cos(a) * 5.5, 12 + Math.sin(a) * 5.5, '#6a6a74'); } return b; },
};


// ---- Fertigkeiten & Status: farbiger Hintergrund + Glyphe
const SK = {
  smash: ['#d98a3d', (b) => { b.line(5, 19, 15, 7, '#e8e8f0', 3); b.shadeRect(12, 4, 8, 6, rp('#9aa4b4', 4), { depth: 2 }); for (const [x, y] of [[4, 6], [7, 3], [2, 10]]) b.set(x, y, '#ffe36b'); }],
  bash: ['#d98a3d', (b) => { b.shade(Mask.poly(N, N, [[6, 4], [18, 4], [18, 16], [12, 21], [6, 16]]), rp('#aab4c4', 4), { depth: 3 }); b.line(2, 8, 5, 10, '#ffe36b', 1); b.line(2, 14, 5, 13, '#ffe36b', 1); }],
  adren: ['#c85050', (b) => { b.line(5, 19, 17, 7, '#e8eef6', 3); b.line(6, 18, 14, 10, '#ff4a4a', 1); b.line(17, 9, 19, 7, '#3a4252', 3); b.set(4, 8, '#ffd24a'); b.set(8, 4, '#ffd24a'); }],
  whirl: ['#d98a3d', (b) => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; b.set(12 + Math.cos(a) * 8, 12 + Math.sin(a) * 8, '#e8eef6'); b.set(12 + Math.cos(a) * 7, 12 + Math.sin(a) * 7, '#9aa4b4'); } b.line(12, 12, 19, 7, '#e8eef6', 2); b.line(12, 12, 5, 17, '#e8eef6', 2); }],
  charge: ['#d98a3d', (b) => { b.poly([[20, 12], [11, 5], [11, 10], [3, 10], [3, 14], [11, 14], [11, 19]], '#e8eef6'); b.hline(1, 7, 5, '#ffe36b'); b.hline(1, 17, 5, '#ffe36b'); }],
  avalanche: ['#d98a3d', (b) => { for (const [x, y, s] of [[4, 4, 5], [11, 6, 6], [6, 12, 6], [14, 14, 5]]) b.shade(Mask.poly(N, N, [[x, y + s], [x + 1, y], [x + s, y + 1], [x + s + 1, y + s]]), rp('#9aa4b4', 4), { depth: 2 }); b.hline(2, 20, 20, '#e8eef6'); }],
  aim: ['#7fb04a', (b) => { b.disc(12, 12, 8, '#e8eef6'); b.disc(12, 12, 6.5, '#2a3a1e'); b.hline(2, 12, 20, '#e8eef6'); b.vline(12, 2, 20, '#e8eef6'); b.disc(12, 12, 1.6, '#ff3a3a'); }],
  retreat: ['#7fb04a', (b) => { b.poly([[3, 12], [12, 4], [12, 9], [20, 9], [20, 15], [12, 15], [12, 20]], '#e8eef6'); }],
  stunshot: ['#7fb04a', (b) => { b.line(3, 12, 16, 12, '#e8eef6', 2); b.disc(18, 12, 3, '#ffe36b'); for (const [x, y] of [[20, 5], [22, 9], [21, 17], [19, 20]]) b.set(x, y, '#ffe36b'); }],
  barrage: ['#7fb04a', (b) => { for (const [x, y] of [[4, 6], [10, 4], [16, 8], [6, 13], [13, 14], [18, 17]]) { b.line(x, y, x + 3, y + 2, '#e8eef6', 1); b.set(x + 3, y + 2, '#ffd070'); } }],
  fireshot: ['#d86a2a', (b) => { b.line(2, 17, 14, 17, '#e8eef6', 2); b.shade(Mask.poly(N, N, [[16, 18], [14, 12], [17, 5], [19, 10], [22, 13], [20, 19]]), rp('#ff8a2a', 4), { depth: 2 }); b.set(18, 14, '#fff2a0'); }],
  snipe: ['#7fb04a', (b) => { b.disc(12, 12, 9, '#e8eef6'); b.disc(12, 12, 7.5, '#1a2a14'); b.disc(12, 12, 3.5, '#ff3a3a'); b.set(12, 12, '#ffffff'); b.hline(0, 12, 6, '#e8eef6'); b.hline(18, 12, 6, '#e8eef6'); b.vline(12, 0, 6, '#e8eef6'); b.vline(12, 18, 6, '#e8eef6'); }],
  zap: ['#3fb0d8', (b) => { b.poly([[14, 2], [6, 13], [11, 13], [9, 22], [18, 9], [12, 9]], '#ffe36b'); b.poly([[14, 5], [9, 12], [13, 12], [11, 18], [16, 10], [12, 10]], '#fff8c0'); }],
  emp: ['#3fb0d8', (b) => { for (const r of [3, 6, 9]) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; b.set(12 + Math.cos(a) * r, 12 + Math.sin(a) * r, r === 3 ? '#e8ffff' : '#7fe0ff'); } b.disc(12, 12, 1.5, '#ffffff'); }],
  virus: ['#4ac890', (b) => { b.disc(12, 12, 5, '#8affc8'); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.line(12 + Math.cos(a) * 5, 12 + Math.sin(a) * 5, 12 + Math.cos(a) * 9, 12 + Math.sin(a) * 9, '#8affc8', 1); b.disc(12 + Math.cos(a) * 9, 12 + Math.sin(a) * 9, 1.4, '#e8fff4'); } b.disc(10, 11, 1, '#1a4a30'); b.disc(14, 11, 1, '#1a4a30'); }],
  shield: ['#3fb0d8', (b) => { b.shade(Mask.poly(N, N, [[4, 4], [20, 4], [20, 13], [12, 21], [4, 13]]), rp('#8ae8ff', 4), { depth: 3 }); b.shade(Mask.poly(N, N, [[8, 7], [16, 7], [16, 12], [12, 16], [8, 12]]), rp('#2a6a8a', 4), { depth: 1 }); }],
  blink: ['#3fb0d8', (b) => { b.disc(12, 12, 7, '#a8e8ff', 120); for (const [x, y] of [[12, 3], [12, 21], [3, 12], [21, 12], [6, 6], [18, 18], [18, 6], [6, 18]]) { b.set(x, y, '#e8ffff'); } b.disc(12, 12, 3, '#ffffff'); }],
  overload: ['#3fb0d8', (b) => { b.disc(12, 12, 8, '#ffe36b', 150); b.poly([[14, 1], [6, 13], [11, 13], [9, 23], [19, 9], [13, 9]], '#ffffff'); for (const [x, y] of [[3, 5], [21, 4], [21, 19], [3, 19]]) { b.set(x, y, '#ffe36b'); b.set(x + 1, y, '#ffe36b'); } }],
  // Status
  bleed: ['#a02a2a', (b) => { b.shade(Mask.poly(N, N, [[12, 3], [18, 13], [16, 19], [8, 19], [6, 13]]), rp('#e04040', 4), { depth: 3 }); }],
  poison: ['#4a8a3a', (b) => { b.disc(12, 12, 6, '#9ae070'); b.disc(10, 10, 1.4, '#1a3a10'); b.disc(14, 10, 1.4, '#1a3a10'); b.rect(9, 16, 6, 2, '#1a3a10'); }],
  fire: ['#c8501a', (b) => { b.shade(Mask.poly(N, N, [[12, 2], [18, 10], [20, 16], [16, 21], [8, 21], [4, 16], [7, 9]]), rp('#ff8a2a', 4), { depth: 3 }); b.shade(Mask.poly(N, N, [[12, 10], [15, 15], [13, 20], [9, 20], [8, 15]]), rp('#ffe36b', 3), { depth: 1 }); }],
  stun: ['#a89a2a', (b) => { for (const [x, y] of [[6, 8], [12, 5], [18, 8], [9, 15], [16, 16]]) { b.line(x - 2, y, x + 2, y, '#ffe36b', 1); b.line(x, y - 2, x, y + 2, '#ffe36b', 1); } }],
  slow: ['#3a6aa8', (b) => { b.disc(12, 12, 8, '#a8d0ff'); b.disc(12, 12, 6.5, '#2a4a7a'); b.line(12, 12, 12, 7, '#e8f4ff', 1); b.line(12, 12, 16, 14, '#e8f4ff', 1); }],
  haste: ['#c89a1a', (b) => { b.poly([[16, 2], [6, 13], [11, 13], [8, 22], [19, 9], [13, 9]], '#ffe36b'); }],
  armor: ['#5a6a80', (b) => { b.shade(Mask.poly(N, N, [[4, 4], [20, 4], [20, 13], [12, 21], [4, 13]]), rp('#c8d4e4', 4), { depth: 3 }); }],
  weak: ['#7a3a8a', (b) => { b.line(5, 5, 19, 19, '#f0c0ff', 3); b.line(19, 5, 5, 19, '#f0c0ff', 3); }],
};

function badge(color, draw) {
  const b = new PixelBuffer(N, N);
  b.shade(Mask.rect(N, N, 0, 0, N, N), rp(color, 4), { depth: 5 });
  b.rect(0, 0, N, 1, '#ffffff', 60); b.rect(0, N - 1, N, 1, '#000000', 90);
  draw(b);
  return b;
}
const cache = new Map();
/** Liefert ein Canvas (24×24) für Item-Icon oder Skill/Status-Schlüssel. */
export function iconCanvas(key, kind = 'item') {
  const k = `${kind}:${key}`;
  if (cache.has(k)) return cache.get(k);
  let b;
  if (kind === 'item') { const f = ITEM[key] || ITEM.scrap; b = fin(f()); }
  else { const [col, draw] = SK[key] || SK.zap; b = badge(col, draw); }
  const c = b.toCanvas();
  cache.set(k, c);
  return c;
}
export const iconUrl = (key, kind = 'item') => iconCanvas(key, kind).toDataURL();
