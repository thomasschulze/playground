// Prozedurale Figuren: Humanoide mit Ausrüstungsdarstellung, Roboter, Tiere, Bosse. Jedes Sprite besitzt eine Glow-Ebene.
import { PixelBuffer, Mask, makeRamp, hex, mix, shadeColor } from '../pixel.js';
import { hash2 } from '../../core/rng.js';

const rp = (c, n = 4) => makeRamp(c, n);

/** Sprite-Container: Farbpuffer + Leuchtpuffer (Augen, LEDs, Plasma). */
class Sprite {
  constructor(w, h) { this.w = w; this.h = h; this.b = new PixelBuffer(w, h); this.g = new PixelBuffer(w, h); }
  glow(x, y, c, a = 255) { this.b.set(x, y, c, a); this.g.set(x, y, c, a); }
  /** Automatisches Licht: Kanten zur Lichtquelle (oben links) heller, abgewandte Kanten dunkler – gibt jedem Sprite Volumen. */
  rim() {
    const b = this.b, src = b.d.slice(), A = (x, y) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? 0 : src[(y * b.w + x) * 4 + 3]);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const i = (y * b.w + x) * 4;
      if (src[i + 3] < 200) continue;
      const lit = A(x, y - 1) < 40 || A(x - 1, y) < 40, dark = A(x, y + 1) < 40 || A(x + 1, y) < 40;
      if (lit && !dark) for (let k = 0; k < 3; k++) b.d[i + k] = Math.min(255, src[i + k] * 1.2 + 10);
      else if (dark && !lit) for (let k = 0; k < 3; k++) b.d[i + k] = src[i + k] * 0.8;
    }
  }
  finish() {
    this.rim();
    this.b.outline({ strength: 0.3 });
    return this;
  }
}

// ----------------------------------------------------------------- Humanoide
const HUMAN_DEFAULT = { skin: '#c8906a', hair: '#2a1d17', cloth: '#6a5a44', pants: '#3a3e4c', boots: '#2a2622', trim: '#c9a55a', hairStyle: 'short', head: null, coat: false, backpack: null, scarf: null, weapon: null, offhand: null, plates: null, eyes: 'normal', build: 1, mask: null, apron: null, bald: false };

/**
 * Zeichnet einen Humanoiden. pose: { bob, step (-1|0|1), lunge (0..4), raise }.
 * Koordinaten: Sprite 32×32, Füße bei y≈29, Mitte x=16.
 */
function humanoid(o, pose = {}) {
  o = { ...HUMAN_DEFAULT, ...o };
  const sp = new Sprite(32, 32), b = sp.b;
  const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const skin = rp(o.skin, 4), cloth = rp(o.cloth, 4), pants = rp(o.pants, 4), boots = rp(o.boots, 4), trim = rp(o.trim, 4), hair = rp(o.hair, 4);
  const w = 32;
  // --- Beine
  const legTop = 21 + bob;
  const lxL = 12 + (step < 0 ? -1 : 0), lxR = 17 + (step > 0 ? 1 : 0);
  const lyL = step > 0 ? -1 : 0, lyR = step < 0 ? -1 : 0;
  b.shadeRect(lxL, legTop, 4, 7 + lyL - bob, pants);
  b.shadeRect(lxR, legTop, 4, 7 + lyR - bob, pants);
  b.shadeRect(lxL - 1, 27 + lyL, 6, 3, boots, { depth: 2 });
  b.shadeRect(lxR, 27 + lyR, 6, 3, boots, { depth: 2 });
  // --- Rucksack (hinter dem Körper)
  if (o.backpack) b.shadeRect(21, 13 + bob, 4, 9, rp(o.backpack, 4), { depth: 2 });
  // --- Arme (hinten)
  const armCol = o.plates ? rp(o.plates, 4) : cloth;
  // --- Torso
  const tAdj = o.build > 1 ? 1 : 0;
  const long = o.coat ? 8 : 0;
  const torso = Mask.poly(w, 32, [[11 - tAdj, 13 + bob], [21 + tAdj, 13 + bob], [20 + tAdj, 22 + bob + long], [12 - tAdj, 22 + bob + long]]);
  b.shade(torso, cloth, { depth: 3 });
  if (o.apron) { b.shadeRect(13, 15 + bob, 6, 8, rp(o.apron, 4), { depth: 2 }); }
  // Gürtel / Besatz
  b.hline(12 - tAdj, 21 + bob, 8 + 2 * tAdj, trim[1]); b.set(16, 21 + bob, trim[3]);
  // Schulterplatten
  if (o.plates) { b.shadeRect(9 - tAdj, 12 + bob, 4, 4, rp(o.plates, 4), { depth: 2 }); b.shadeRect(19 + tAdj, 12 + bob, 4, 4, rp(o.plates, 4), { depth: 2 }); b.hline(12, 17 + bob, 8, rp(o.plates, 4)[3]); }
  if (o.scarf) { b.shadeRect(12, 12 + bob, 8, 2, rp(o.scarf, 4), { depth: 1 }); }
  // Arme vorne: linker (Betrachter) Arm
  b.shadeRect(9 - tAdj, 14 + bob, 3, 8, cloth, { depth: 1 });
  b.shadeRect(9 - tAdj, 21 + bob, 3, 2, skin, { depth: 1 });
  // rechter Arm mit Waffe (schwingt bei Angriff)
  const rx = 21 + tAdj + (lunge ? 1 : 0), ry = 14 + bob - (lunge ? 1 : 0);
  b.shadeRect(rx, ry, 3, 8, cloth, { depth: 1 });
  b.shadeRect(rx, ry + 7, 3, 2, skin, { depth: 1 });
  // --- Kopf
  const hy = 8 + bob;
  b.shade(Mask.ellipse(w, 32, 16, hy, 3.8, 4.3), skin, { depth: 3 });
  b.rect(15, 12 + bob, 2, 2, skin[1]);
  // Gesichtsdetails
  if (o.eyes === 'visor') { b.rect(13, hy, 7, 2, '#0a1018'); sp.glow(14, hy, '#3fe0ff'); sp.glow(15, hy, '#3fe0ff'); sp.glow(18, hy, '#3fe0ff'); sp.glow(19, hy, '#3fe0ff'); }
  else if (o.eyes === 'red') { sp.glow(14, hy, '#ff3030'); sp.glow(18, hy, '#ff3030'); }
  else if (o.eyes === 'green') { sp.glow(14, hy, '#7fff6a'); sp.glow(18, hy, '#7fff6a'); }
  else { b.set(14, hy, '#1a1418'); b.set(18, hy, '#1a1418'); b.set(14, hy - 1, skin[0], 150); b.set(18, hy - 1, skin[0], 150); b.set(16, hy + 2, skin[0], 200); }
  if (o.mask) { b.shadeRect(13, hy + 1, 7, 4, rp(o.mask, 4), { depth: 1 }); b.hline(13, hy + 1, 7, rp(o.mask, 4)[0]); b.set(14, hy, '#1a1418'); b.set(18, hy, '#1a1418'); }
  // Haare
  if (!o.bald) {
    const hs = o.hairStyle;
    if (hs === 'short') b.shade(Mask.ellipse(w, 32, 16, hy - 1.5, 4.2, 3.2).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), hair, { depth: 2 });
    else if (hs === 'long') { b.shade(Mask.ellipse(w, 32, 16, hy - 1.5, 4.4, 3.4).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), hair, { depth: 2 }); b.shadeRect(12, hy, 2, 7, hair, { depth: 1 }); b.shadeRect(19, hy, 2, 7, hair, { depth: 1 }); }
    else if (hs === 'mohawk') { b.shadeRect(15, hy - 6, 3, 5, hair, { depth: 1 }); }
    else if (hs === 'hood') { b.shade(Mask.ellipse(w, 32, 16, hy - 0.5, 5, 5).subtract(Mask.ellipse(w, 32, 16, hy + 2, 3, 3.2)), cloth, { depth: 2 }); }
    else if (hs === 'cap') { b.shade(Mask.ellipse(w, 32, 16, hy - 2, 4.3, 2.8).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), hair, { depth: 2 }); }
  }
  // Kopfbedeckung
  const hg = o.head;
  if (hg === 'cap') { b.shade(Mask.ellipse(w, 32, 16, hy - 2, 4.6, 3).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), rp('#8a3a30', 4), { depth: 2 }); b.rect(16, hy, 6, 1, '#6a2a22'); b.rect(17, hy + 1, 5, 1, '#4a1a16'); }
  else if (hg === 'hardhat') { b.shade(Mask.ellipse(w, 32, 16, hy - 1.5, 5, 3.6).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), rp('#e8c030', 4), { depth: 2 }); b.hline(11, hy + 1, 11, '#b8901a'); b.vline(16, hy - 5, 3, '#fff0a0'); }
  else if (hg === 'moto') { b.shade(Mask.ellipse(w, 32, 16, hy - 0.5, 5, 4.6), rp('#4a5060', 4), { depth: 3 }); b.rect(12, hy, 9, 3, '#0a0e16'); b.hline(12, hy, 9, '#6a7a90'); b.set(13, hy + 1, '#9fc8ff', 160); }
  else if (hg === 'combat') { b.shade(Mask.ellipse(w, 32, 16, hy - 1, 5, 4.2).subtract(Mask.rect(w, 32, 0, hy + 2, 32, 20)), rp('#4a5a40', 4), { depth: 3 }); b.hline(11, hy + 2, 11, '#2a3226'); }
  else if (hg === 'goggles') { b.rect(12, hy - 1, 9, 3, '#10161e'); sp.glow(13, hy, '#7fff6a'); sp.glow(14, hy, '#7fff6a'); sp.glow(18, hy, '#7fff6a'); sp.glow(19, hy, '#7fff6a'); b.hline(11, hy, 1, '#3a2a1a'); b.hline(21, hy, 1, '#3a2a1a'); }
  else if (hg === 'weld') { b.rect(12, hy - 3, 9, 2, '#8a8e9a'); b.rect(13, hy - 4, 7, 1, '#aab0bc'); b.rect(12, hy - 1, 9, 2, '#1a1e28'); sp.glow(14, hy - 1, '#a8ff6a'); sp.glow(18, hy - 1, '#a8ff6a'); }
  else if (hg === 'officer') { b.shade(Mask.ellipse(w, 32, 16, hy - 2, 5, 2.8).subtract(Mask.rect(w, 32, 0, hy + 0, 32, 20)), rp('#3a4036', 4), { depth: 2 }); b.hline(11, hy - 0, 11, '#1a1e18'); b.rect(15, hy - 3, 3, 1, '#d8b040'); }
  else if (hg === 'bandana') { b.rect(12, hy - 3, 9, 2, '#a02a2a'); b.rect(12, hy - 1, 9, 1, '#701818'); b.rect(20, hy - 2, 3, 1, '#a02a2a'); }
  else if (hg === 'bowler') { b.shade(Mask.ellipse(w, 32, 16, hy - 2, 4.2, 3.2).subtract(Mask.rect(w, 32, 0, hy + 1, 32, 20)), rp('#5a4a3a', 4), { depth: 2 }); b.hline(10, hy + 1, 13, '#3a2a1c'); }
  humanDetail(sp, o, { skin, cloth, pants, boots, trim, hair }, { bob, lyL, lyR, lxL, lxR, hy, tAdj, rx, ry });
  // --- Waffe / Nebenhand
  drawWeapon(sp, o.weapon, rx + 1, ry + 8, lunge, bob);
  drawOffhand(sp, o.offhand, 9, 18 + bob);
  return sp.finish();
}

/** Feinarbeit: Gesicht, Stoffdetails, Hände, Gürtel, Stiefel. Nur Pixel-Akzente, die Silhouette bleibt. */
function humanDetail(sp, o, c, g) {
  const b = sp.b, { skin, cloth, pants, boots, trim, hair } = c, { bob, lyL, lyR, lxL, lxR, hy, tAdj, rx, ry } = g;
  const plain = o.eyes === 'normal' && !o.mask && !['moto', 'goggles', 'weld', 'combat'].includes(o.head);
  if (plain) {
    b.set(13, hy, '#e8e2d8'); b.set(19, hy, '#e8e2d8');               // Augenweiß
    b.hline(13, hy - 1, 2, hair[1], 210); b.hline(18, hy - 1, 2, hair[1], 210); // Brauen
    b.set(16, hy + 1, skin[0], 170); b.set(16, hy + 2, skin[2], 255);  // Nase
    b.hline(15, hy + 3, 3, '#7a3a34', 190);                            // Mund
    b.set(11, hy, skin[0]); b.set(21, hy, skin[0]);                   // Ohren
  }
  b.hline(14, hy + 5, 4, skin[0], 200);                               // Hals im Schatten
  if (!o.bald && ['short', 'long', 'cap'].includes(o.hairStyle) && !o.head) { b.hline(14, hy - 4, 4, hair[3], 190); b.set(13, hy - 3, hair[3], 150); }
  // Kragen, Naht, Taschen, Knöpfe
  b.hline(14, 13 + bob, 4, cloth[3], 200); b.set(16, 14 + bob, skin[1]); b.set(15, 14 + bob, cloth[2]); b.set(17, 14 + bob, cloth[2]);
  b.vline(16, 15 + bob, 6, cloth[0], 130);
  b.rect(13, 16 + bob, 3, 2, cloth[0], 150); b.hline(13, 16 + bob, 3, cloth[3], 140);
  b.set(12, 18 + bob, cloth[0], 150); b.set(13, 19 + bob, cloth[0], 120); b.set(19, 17 + bob, cloth[0], 130); b.set(18, 18 + bob, cloth[0], 120);
  for (const yy of [16, 18, 20]) b.set(16, yy + bob, trim[3], 200);
  b.hline(11, 13 + bob, 3, cloth[3], 160);                           // Schulterlicht
  // Gürtel: Schnalle & Tasche
  b.rect(15, 21 + bob, 3, 2, trim[3]); b.set(16, 21 + bob, '#fff0b0'); b.set(16, 22 + bob, trim[1]);
  b.rect(19 + tAdj, 21 + bob, 2, 2, boots[1]); b.hline(19 + tAdj, 21 + bob, 2, boots[3], 180);
  // Ärmel: Bündchen, Hände mit Fingerschatten
  b.hline(9 - tAdj, 20 + bob, 3, trim[1], 230); b.hline(rx, ry + 6, 3, trim[1], 230);
  b.set(9 - tAdj, 22 + bob, skin[0]); b.set(10 - tAdj, 23 + bob, skin[0], 200); b.set(rx + 2, ry + 8, skin[0]);
  b.vline(9 - tAdj, 14 + bob, 6, cloth[3], 120);
  // Hose: Mittelspalt, Kniefalten, Naht
  b.vline(16, 23 + bob, 4, '#0c0e14', 150);
  for (const [lx, ly] of [[lxL, lyL], [lxR, lyR]]) { b.hline(lx, 24 + ly, 4, pants[0], 150); b.hline(lx, 25 + ly, 2, pants[3], 120); b.vline(lx, 22 + bob, 3, pants[3], 110); }
  // Stiefel: Sohle, Kappe, Schnürung
  for (const [lx, ly, ow] of [[lxL - 1, lyL, 6], [lxR, lyR, 6]]) { b.hline(lx, 29 + ly, ow, boots[0]); b.set(lx, 27 + ly, boots[3]); b.hline(lx + 1, 27 + ly, 4, boots[2], 160); b.set(lx + 2, 28 + ly, '#c8c0b0', 150); b.set(lx + 3, 28 + ly, '#c8c0b0', 110); }
}

const steel = rp('#9aa4b4', 4);
function drawWeapon(sp, wp, hx, hy, lunge, bob) {
  if (!wp) return;
  const b = sp.b, t = wp.type, c = wp.color ? rp(wp.color, 4) : steel;
  const L = lunge * 1.5;
  switch (t) {
    case 'crowbar': b.line(hx, hy, hx + 3 + L, hy - 11, steel[2], 2); b.line(hx, hy, hx + 3 + L, hy - 11, steel[3], 1); b.line(hx + 3 + L, hy - 11, hx + 6 + L, hy - 12, '#c8602a', 1); b.set(hx - 0, hy + 1, '#3a2a22'); break;
    case 'knife': b.line(hx, hy, hx + 2 + L, hy - 6, '#d0d8e4', 1); b.line(hx, hy, hx, hy + 1, '#3a2a22', 2); break;
    case 'machete': b.line(hx, hy - 1, hx + 4 + L, hy - 11, '#c8d0dc', 2); b.line(hx + 1, hy - 1, hx + 5 + L, hy - 11, '#8a94a4', 1); b.line(hx, hy, hx, hy + 2, '#3a2a22', 2); break;
    case 'axe': b.line(hx, hy + 1, hx + 2 + L, hy - 11, '#7a4a2a', 2); b.shadePoly([[hx + 2 + L, hy - 12], [hx + 7 + L, hy - 10], [hx + 6 + L, hy - 6], [hx + 2 + L, hy - 8]], steel, { depth: 2 }); break;
    case 'spear': b.line(hx, hy + 2, hx + 3 + L, hy - 16, '#7a5a3a', 1); b.poly([[hx + 3 + L, hy - 19], [hx + 5 + L, hy - 15], [hx + 2 + L, hy - 15]], '#d8e0ec'); break;
    case 'shockblade': b.line(hx, hy - 1, hx + 4 + L, hy - 12, '#9ae8ff', 2); sp.g.line(hx, hy - 1, hx + 4 + L, hy - 12, '#3fe0ff', 1); b.line(hx, hy, hx, hy + 2, '#2a2a32', 2); break;
    case 'pistol': b.shadeRect(hx - 1, hy - 4, 6, 3, rp('#4a4e58', 4), { depth: 1 }); b.rect(hx - 1, hy - 1, 2, 3, '#3a2a22'); if (lunge) sp.glow(hx + 6, hy - 4, '#ffd070'); break;
    case 'rifle': b.shadeRect(hx - 2, hy - 4, 10, 3, rp('#4a4e58', 4), { depth: 1 }); b.rect(hx - 3, hy - 3, 3, 2, '#6a4a2a'); b.rect(hx + 6, hy - 5, 3, 1, '#2a2e36'); if (lunge) sp.glow(hx + 9, hy - 4, '#ffd070'); break;
    case 'crossbow': b.shadeRect(hx - 1, hy - 4, 7, 2, rp('#6a4a2a', 4), { depth: 1 }); b.line(hx + 4, hy - 8, hx + 4, hy + 1, '#aab0bc', 1); b.line(hx + 4, hy - 8, hx + 6, hy - 4, '#d0c8b0', 1); b.line(hx + 4, hy + 1, hx + 6, hy - 3, '#d0c8b0', 1); break;
    case 'railgun': b.shadeRect(hx - 2, hy - 5, 11, 4, rp('#3a4458', 4), { depth: 1 }); sp.glow(hx + 1, hy - 4, '#3fe0ff'); sp.glow(hx + 4, hy - 4, '#3fe0ff'); sp.glow(hx + 7, hy - 4, '#3fe0ff'); b.rect(hx - 3, hy - 3, 3, 2, '#2a2e3a'); break;
    case 'terminal': b.shadeRect(hx - 1, hy - 5, 5, 6, rp('#3a4458', 4), { depth: 1 }); sp.glow(hx, hy - 4, '#3fe0ff'); sp.glow(hx + 1, hy - 4, '#3fe0ff'); sp.glow(hx + 2, hy - 4, '#7fffe0'); break;
    case 'glove': b.shadeRect(hx - 1, hy - 3, 4, 3, rp('#2a3040', 4), { depth: 1 }); sp.glow(hx, hy - 2, '#3fe0ff'); sp.glow(hx + 2, hy - 2, '#3fe0ff'); break;
    case 'staff': b.line(hx, hy + 2, hx + 1, hy - 15, '#5a5a66', 1); b.disc(hx + 1.5, hy - 16, 2, '#1a2a3a'); sp.glow(hx + 1, hy - 16, '#3fe0ff'); sp.glow(hx + 2, hy - 16, '#7fffe0'); sp.glow(hx + 1, hy - 17, '#7fffe0'); break;
    case 'wrench': b.line(hx, hy, hx + 3 + L, hy - 11, '#c0623a', 2); b.ellipse(hx + 3 + L, hy - 12, 2.5, 2, '#d0d4de'); b.set(hx + 3 + L, hy - 12, '#101018'); break;
    case 'pipe': b.line(hx, hy, hx + 3 + L, hy - 10, '#7a6a5a', 2); b.line(hx, hy, hx + 3 + L, hy - 10, '#a09080', 1); break;
    case 'mug': b.shadeRect(hx - 1, hy - 4, 4, 4, rp('#d0d0d8', 4), { depth: 1 }); b.set(hx + 3, hy - 2, '#d0d0d8'); b.hline(hx - 1, hy - 4, 4, '#c88a3a'); break;
    case 'tape': b.disc(hx, hy - 2, 2.2, '#c8c8d0'); b.set(hx, hy - 2, '#2a2a30'); break;
    case 'clipboard': b.shadeRect(hx - 2, hy - 6, 5, 7, rp('#8a6a3a', 4), { depth: 1 }); b.rect(hx - 1, hy - 5, 3, 5, '#e8e4d8'); break;
  }
}
function drawOffhand(sp, oh, x, y) {
  if (!oh) return;
  const b = sp.b;
  if (oh.type === 'shield') { b.shade(Mask.ellipse(32, 32, x - 1, y, 4.5, 6), rp(oh.color || '#7a8494', 4), { depth: 3 }); b.vline(x - 1, y - 5, 10, '#2a2e3a'); b.hline(x - 5, y, 9, '#2a2e3a'); sp.b.set(x - 2, y - 2, '#e8e8f0'); }
  else if (oh.type === 'sign') { b.shade(Mask.poly(32, 32, [[x - 5, y - 4], [x, y - 6], [x + 1, y + 1], [x - 1, y + 6], [x - 6, y + 4]]), rp('#b02a2a', 4), { depth: 2 }); b.rect(x - 4, y - 1, 4, 2, '#f0f0f0'); }
  else if (oh.type === 'riot') { b.shadeRect(x - 5, y - 6, 6, 13, rp('#3a4a6a', 4), { depth: 2 }); b.rect(x - 4, y - 3, 4, 2, '#8ab0e0'); }
  else if (oh.type === 'cap') { b.shadeRect(x - 1, y + 1, 3, 3, rp('#2a3040', 4), { depth: 1 }); sp.glow(x, y + 2, '#3fe0ff'); }
}

// ----------------------------------------------------------------- Roboter & Tiere
function endoSkeleton(pose = {}, gun = false) {
  const sp = new Sprite(32, 32), b = sp.b;
  const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const ch = rp('#aeb8c6', 5), dk = rp('#5a6272', 4);
  // Beine (Kolben)
  const lx = 13 + (step < 0 ? -1 : 0), rx = 18 + (step > 0 ? 1 : 0);
  b.line(lx, 22 + bob, lx - 1, 28, ch[2], 2); b.line(rx, 22 + bob, rx + 1, 28, ch[2], 2);
  b.set(lx, 25, dk[0]); b.set(rx, 25, dk[0]);
  b.shadeRect(lx - 3, 28, 5, 2, dk, { depth: 1 }); b.shadeRect(rx - 1, 28, 5, 2, dk, { depth: 1 });
  // Becken & Wirbelsäule
  b.shadeRect(12, 21 + bob, 9, 2, dk, { depth: 1 });
  b.vline(16, 12 + bob, 10, ch[1]); b.vline(17, 12 + bob, 10, ch[3]);
  // Rippen
  for (let i = 0; i < 4; i++) { const y = 14 + bob + i * 2; const wdt = 5 - (i === 3 ? 1 : 0); b.hline(16 - wdt, y, wdt * 2 + 2, ch[2]); b.hline(16 - wdt, y + 1, wdt * 2 + 2, dk[0], 140); }
  // Schultern & Arme
  b.shadeRect(10, 12 + bob, 3, 3, dk, { depth: 1 }); b.shadeRect(20, 12 + bob, 3, 3, dk, { depth: 1 });
  b.line(11, 15 + bob, 10, 22 + bob, ch[2], 1); b.line(21, 15 + bob, 22 + (lunge ? 2 : 0), 22 + bob, ch[2], 1);
  // Schädel
  b.shade(Mask.ellipse(32, 32, 16.5, 8 + bob, 4, 4.3), ch, { depth: 3 });
  b.rect(14, 11 + bob, 6, 2, dk[1]); for (let x = 14; x < 20; x += 2) b.vline(x, 11 + bob, 2, dk[0]);
  b.rect(13, 7 + bob, 3, 2, '#14080a'); b.rect(18, 7 + bob, 3, 2, '#14080a');
  sp.glow(14, 8 + bob, '#ff2a2a'); sp.glow(19, 8 + bob, '#ff2a2a'); sp.g.set(14, 7 + bob, [255, 60, 60]); sp.g.set(19, 7 + bob, [255, 60, 60]);
  // Feinarbeit: Schlüsselbein, Wangenknochen, Kabel, Gelenke, Kolben, Brandspuren
  b.hline(12, 13 + bob, 10, ch[4], 190); b.hline(13, 6 + bob, 8, ch[4], 200); b.set(13, 9 + bob, ch[4]); b.set(20, 9 + bob, ch[4]);
  b.set(17, 5 + bob, dk[0]); b.set(18, 6 + bob, dk[0]); b.set(16, 9 + bob, dk[1], 200); b.set(17, 9 + bob, dk[1], 200);
  b.line(15, 13 + bob, 13, 18 + bob, '#d8a02a', 1, 200); b.line(18, 13 + bob, 20, 18 + bob, '#2a8ad0', 1, 200);
  b.rect(15, 16 + bob, 3, 3, '#1a1014'); sp.glow(16, 17 + bob, '#ff3030', 220);
  for (const [ex, ey] of [[10, 18], [22, 18]]) { b.disc(ex, ey + bob, 1.6, dk[2]); b.set(ex, ey + bob, '#e8eef6'); }
  b.vline(10, 19 + bob, 3, '#e8eef6', 170); b.vline(22, 19 + bob, 3, '#e8eef6', 170);
  b.set(9, 22 + bob, ch[3]); b.set(10, 23 + bob, ch[3]); b.set(23, 22 + bob, ch[3]); b.set(22, 23 + bob, ch[3]);
  for (const kx of [lx, rx]) { b.disc(kx, 25, 1.4, dk[2]); b.set(kx, 25, '#e8eef6'); b.line(kx + 1, 22 + bob, kx, 28, '#e8eef6', 1, 150); }
  b.rect(14, 23 + bob, 5, 1, dk[0]); b.set(15, 20 + bob, '#14080a', 200); b.set(18, 19 + bob, '#14080a', 200); b.set(13, 16 + bob, '#14080a', 170);
  sp.g.set(13, 8 + bob, [255, 40, 40], 120); sp.g.set(20, 8 + bob, [255, 40, 40], 120);
  if (gun) { b.shadeRect(21, 18 + bob, 10, 4, rp('#3a4458', 4), { depth: 1 }); sp.glow(24, 19 + bob, '#3fb0ff'); sp.glow(27, 19 + bob, '#3fb0ff'); sp.glow(30, 19 + bob, '#bfeaff'); }
  return sp.finish();
}
function ratSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const fur = rp('#6a5a52', 4), met = rp('#8a94a4', 4);
  b.line(7, 25 + bob, 3, 22, '#c89a8a', 1); b.line(3, 22, 2, 19, '#c89a8a', 1);
  b.shade(Mask.ellipse(32, 32, 15, 24 + bob, 7, 4), fur, { depth: 3 });
  b.shade(Mask.ellipse(32, 32, 22 + lunge * 2, 23 + bob, 3.6, 3), fur, { depth: 2 });
  b.shadeEllipse(21 + lunge * 2, 20 + bob, 1.6, 1.8, fur); b.shadeEllipse(24 + lunge * 2, 20 + bob, 1.6, 1.8, fur, {});
  b.set(23 + lunge * 2, 20 + bob, '#d89aa0');
  b.rect(25 + lunge * 2, 23 + bob, 1, 1, '#e0a0a8'); b.set(26 + lunge * 2, 24 + bob, '#e0a0a8');
  sp.glow(24 + lunge * 2, 22 + bob, '#ff3030');
  // Kabel & Metallplatte auf dem Rücken
  b.shadeRect(11, 20 + bob, 5, 3, met, { depth: 1 }); b.set(12, 21 + bob, '#ff5a2a'); b.line(10, 21 + bob, 6, 19, '#d8a02a', 1); b.line(6, 19, 5, 21, '#2a8ad0', 1);
  // Beine
  const l = step ? 1 : 0;
  b.rect(11 - l, 27 + bob, 2, 2 + (1 - bob), fur[1]); b.rect(18 + l, 27 + bob, 2, 2 + (1 - bob), fur[1]); b.rect(21, 27, 2, 2, fur[1]); b.rect(9, 27, 2, 2, fur[1]);
  // Fellsträhnen, Schnurrhaare, Zähne, Schwanzringe
  b.hline(10, 21 + bob, 9, fur[3], 190); b.hline(10, 26 + bob, 8, fur[0], 170);
  for (const [x, y] of [[13, 22], [16, 23], [18, 24]]) b.set(x, y + bob, fur[0], 160);
  b.line(25 + lunge * 2, 22 + bob, 29 + lunge * 2, 21 + bob, '#d8c8c0', 1, 170); b.line(25 + lunge * 2, 23 + bob, 29 + lunge * 2, 24 + bob, '#d8c8c0', 1, 170);
  b.set(25 + lunge * 2, 24 + bob, '#fff'); b.set(24 + lunge * 2, 24 + bob, '#fff');
  for (const [x, y] of [[6, 24], [5, 23], [4, 22], [3, 21]]) b.set(x, y + bob, '#a87a6a', 220);
  b.set(12, 20 + bob, '#fff0c0'); b.set(14, 20 + bob, '#ffb04a');
  sp.g.set(24 + lunge * 2, 22 + bob, [255, 40, 40], 120);
  return sp.finish();
}
function dogSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const m = rp('#7a8494', 4), dk = rp('#3a4252', 4);
  b.line(7, 18 + bob, 4, 15, dk[1], 1);
  b.shade(Mask.ellipse(32, 32, 14, 20 + bob, 8, 4), m, { depth: 3 });
  b.shade(Mask.ellipse(32, 32, 22 + lunge * 2, 17 + bob, 4, 3.4), m, { depth: 2 });
  b.shade(Mask.poly(32, 32, [[24 + lunge * 2, 18 + bob], [30 + lunge * 2, 19 + bob], [29 + lunge * 2, 22 + bob], [24 + lunge * 2, 21 + bob]]), dk, { depth: 1 });
  b.poly([[20 + lunge * 2, 14 + bob], [22 + lunge * 2, 11 + bob], [23 + lunge * 2, 15 + bob]], dk[1]);
  sp.glow(24 + lunge * 2, 17 + bob, '#ff2a2a'); sp.glow(26 + lunge * 2, 17 + bob, '#ff2a2a');
  b.hline(26 + lunge * 2, 21 + bob, 3, '#e8e8f0');
  for (const x of [10, 13, 18, 21]) b.set(x, 19 + bob, '#ffb04a');
  b.shadeRect(9, 24 + bob, 3, 5 - bob, dk, { depth: 1 }); b.shadeRect(19 + (step ? 1 : 0), 24 + bob, 3, 5 - bob, dk, { depth: 1 });
  b.shadeRect(12 - (step ? 1 : 0), 24 + bob, 3, 5 - bob, dk, { depth: 1 }); b.shadeRect(23, 24 + bob, 3, 5 - bob, dk, { depth: 1 });
  // Panzerplatten, Rippen, Zähne, Krallen
  b.hline(8, 17 + bob, 12, m[3], 190); b.hline(9, 22 + bob, 10, dk[0], 170);
  for (const x of [11, 14, 17]) { b.vline(x, 19 + bob, 3, dk[0], 150); }
  for (const [x, y] of [[9, 18], [16, 17], [20, 19]]) b.set(x, y + bob, '#e8eef6');
  for (let i = 0; i < 3; i++) b.set(26 + lunge * 2 + i, 22 + bob, '#fff');
  for (const x of [9, 12 - (step ? 1 : 0), 19 + (step ? 1 : 0), 23]) { b.hline(x, 29 - bob, 3, '#c8d0dc'); }
  b.set(23 + lunge * 2, 16 + bob, m[3]); b.set(27 + lunge * 2, 18 + bob, dk[0]);
  sp.g.set(24 + lunge * 2, 17 + bob, [255, 40, 40], 120); sp.g.set(26 + lunge * 2, 17 + bob, [255, 40, 40], 120);
  b.line(6, 17 + bob, 4, 14, '#ffb04a', 1, 220);
  return sp.finish();
}
function bulldozerSprite(pose = {}) {
  const sp = new Sprite(40, 34), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0;
  const y = rp('#e0a820', 4), dk = rp('#3a3e4a', 4);
  b.shadeRect(5, 24 + bob, 28, 7, dk, { depth: 2 });
  for (let x = 6; x < 33; x += 3) b.vline(x + ((pose.step ? 1 : 0)), 25 + bob, 5, dk[0]);
  b.shadeRect(10, 14 + bob, 18, 11, y, { depth: 3 });
  b.shadeRect(17, 8 + bob, 11, 8, y, { depth: 2 }); b.rect(19, 10 + bob, 7, 4, '#1a2230'); b.rect(19, 10 + bob, 7, 1, '#6aa8d8', 150);
  sp.glow(20, 12 + bob, '#ff3030'); sp.glow(24, 12 + bob, '#ff3030');
  b.shadePoly([[28 + lunge * 2, 16 + bob], [37 + lunge * 2, 14 + bob], [37 + lunge * 2, 28 + bob], [28 + lunge * 2, 27 + bob]], rp('#a0a8b4', 4), { depth: 2 });
  for (let i = 0; i < 4; i++) b.hline(29 + lunge * 2, 17 + i * 3 + bob, 7, '#4a5260');
  b.rect(11, 15 + bob, 16, 1, '#ffe080', 120);
  for (let i = 0; i < 5; i++) b.rect(11 + i * 4, 21 + bob, 2, 3, i % 2 ? '#1e1e24' : '#e0a820');
  b.vline(14, 6 + bob, 8, '#6a6e7a'); b.rect(13, 4 + bob, 3, 2, '#ff9a2a'); sp.glow(14, 4 + bob, '#ffb04a');
  return sp.finish();
}
function raiderSprite(gun, pose) {
  return humanoid({ skin: '#a87a58', hair: '#1a1410', cloth: '#5a3a30', pants: '#3a3a32', boots: '#221a14', trim: '#9a7a3a', hairStyle: 'short', head: 'bandana', mask: '#6a6a60', plates: '#6a5a4a', scarf: '#7a2a24',
    weapon: gun ? { type: 'rifle' } : { type: 'pipe' } }, pose);
}
function spiderSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const m = rp('#4a5262', 4), dk = rp('#20242e', 4);
  const legs = [[-1, -1], [-1, 0], [-1, 1], [-1, 2], [1, -1], [1, 0], [1, 1], [1, 2]];
  legs.forEach(([s, i], k) => {
    const sx = 16 + s * 4, ex = 16 + s * (10 + (i === -1 || i === 2 ? 0 : 2)), jy = 17 + i * 3 + bob, fy = 26 + (k % 2 ? (step ? 1 : 0) : (step ? 0 : 1));
    b.line(sx, 20 + bob, 16 + s * 8, jy - 4 + bob, dk[2], 1); b.line(16 + s * 8, jy - 4 + bob, ex, fy, m[2], 1); b.set(ex, fy, '#b0b8c8');
  });
  b.shade(Mask.ellipse(32, 32, 16, 21 + bob, 6, 5), m, { depth: 3 });
  b.shade(Mask.ellipse(32, 32, 16 + lunge, 15 + bob, 4, 3.2), m, { depth: 2 });
  for (const [x, y] of [[14, 14], [16, 13], [18, 14], [15, 15], [17, 15]]) sp.glow(x + lunge, y + bob, '#ff3a2a');
  b.rect(13, 22 + bob, 7, 1, '#ff7a2a', 140); b.set(15, 19 + bob, '#3fe0b0'); b.set(17, 19 + bob, '#3fe0b0');
  return sp.finish();
}
function droneSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0;
  const m = rp('#5a6272', 4);
  const y0 = 13 + bob;
  b.shade(Mask.ellipse(32, 32, 16, y0 + 3, 7, 4.5), m, { depth: 3 });
  b.rect(8, y0 - 3, 16, 1, '#2a2e3a'); b.rect(6, y0 - 4, 5, 1, '#8a94a4'); b.rect(21, y0 - 4, 5, 1, '#8a94a4');
  b.vline(9, y0 - 3, 3, '#2a2e3a'); b.vline(22, y0 - 3, 3, '#2a2e3a');
  b.disc(16 + lunge, y0 + 4, 2.4, '#1a0a0a'); sp.glow(16 + lunge, y0 + 4, '#ff2a2a'); sp.glow(15 + lunge, y0 + 4, '#ff6a6a'); sp.glow(16 + lunge, y0 + 3, '#ff6a6a');
  b.rect(12, y0 + 7, 9, 1, '#2a2e3a'); b.set(11, y0 + 5, '#ffe36b'); sp.glow(21, y0 + 5, '#3fe0ff');
  // Linsenring, Panelnähte, Rotorunschärfe, Düsen
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]]) b.set(16 + lunge + dx, y0 + 4 + dy, '#8a94a4');
  b.hline(10, y0 + 1, 12, m[0], 150); b.vline(16, y0 - 1, 2, m[3]);
  b.hline(4, y0 - 5, 8, '#c8d0dc', 90); b.hline(20, y0 - 5, 8, '#c8d0dc', 90);
  b.set(8, y0 - 6, '#e8eef6'); b.set(23, y0 - 6, '#e8eef6');
  sp.glow(12, y0 + 8, '#3fb0ff', 170); sp.glow(20, y0 + 8, '#3fb0ff', 170); b.set(14, y0 + 2, m[3]); b.set(19, y0 + 2, m[3]);
  return sp.finish();
}
function zombieSprite(pose = {}) {
  const sp = humanoid({ skin: '#7a9a70', hair: '#2a2a22', cloth: '#4a4a52', pants: '#33343c', boots: '#222', trim: '#5a5a5a', hairStyle: 'short', eyes: 'green', weapon: null }, { ...pose, bob: (pose.bob || 0) + 1 });
  // Nanobot-Venen
  const b = sp.b, g = sp.g;
  for (const [x, y] of [[14, 8], [15, 9], [18, 7], [16, 15], [14, 17], [17, 19], [22, 17], [10, 17]]) { b.set(x, y + (pose.bob || 0) + 1, '#6bf0b0'); g.set(x, y + (pose.bob || 0) + 1, '#6bf0b0'); }
  return sp;
}
function preacherSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0;
  const m = rp('#9aa0ae', 4), dk = rp('#3a3e4a', 4);
  b.shade(Mask.ellipse(32, 32, 16, 28, 8, 3), dk, { depth: 2 });
  b.disc(11, 28, 2.5, '#1a1c22'); b.disc(21, 28, 2.5, '#1a1c22');
  b.shade(Mask.poly(32, 32, [[11, 12 + bob], [21, 12 + bob], [23, 26], [9, 26]]), rp('#5a4a7a', 4), { depth: 3 });
  b.shadeRect(12, 15 + bob, 8, 7, dk, { depth: 1 });
  b.shadeRect(8, 3 + bob, 16, 11, m, { depth: 3 });
  b.rect(10, 5 + bob, 12, 8, '#06161a');
  for (let x = 11; x < 21; x += 2) b.hline(x, 8 + bob, 1, '#103a40');
  // CRT-Gesicht (lächelnd, bedrohlich)
  sp.glow(12, 7 + bob, '#5cff8a'); sp.glow(13, 7 + bob, '#5cff8a'); sp.glow(18, 7 + bob, '#5cff8a'); sp.glow(19, 7 + bob, '#5cff8a');
  for (const [x, y] of [[12, 10], [13, 11], [14, 11], [15, 11], [16, 11], [17, 11], [18, 11], [19, 10]]) sp.glow(x, y + bob, '#5cff8a');
  // Headset
  b.vline(7, 6 + bob, 6, '#2a2e3a'); b.rect(5, 10 + bob, 3, 3, '#e8e8f0'); b.line(5, 12 + bob, 9, 14 + bob, '#2a2e3a', 1);
  b.line(16, 3 + bob, 16, 0 + bob, '#8a94a4', 1); sp.glow(16, 0 + bob, lunge ? '#ff5a3a' : '#ffe36b');
  // Arme mit Lautsprecher
  b.line(10, 16 + bob, 6, 21 + bob, m[2], 2); b.line(22, 16 + bob, 26 + lunge * 2, 20 + bob, m[2], 2);
  b.shadeRect(24 + lunge * 2, 17 + bob, 5, 5, dk, { depth: 1 }); b.disc(26.5 + lunge * 2, 19.5 + bob, 1.4, '#6a7080');
  return sp.finish();
}
function hunterSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, step = pose.step || 0, lunge = pose.lunge || 0;
  const m = rp('#4a5262', 5), dk = rp('#1a1e28', 4);
  const lx = 12 + (step < 0 ? -1 : 0), rx = 18 + (step > 0 ? 1 : 0);
  b.shade(Mask.poly(32, 32, [[lx, 21 + bob], [lx + 3, 21 + bob], [lx + 2, 28], [lx - 1, 28]]), m, { depth: 2 });
  b.shade(Mask.poly(32, 32, [[rx, 21 + bob], [rx + 3, 21 + bob], [rx + 4, 28], [rx + 1, 28]]), m, { depth: 2 });
  b.shadeRect(lx - 2, 28, 5, 2, dk, { depth: 1 }); b.shadeRect(rx, 28, 5, 2, dk, { depth: 1 });
  b.shade(Mask.poly(32, 32, [[10, 13 + bob], [22, 13 + bob], [20, 22 + bob], [12, 22 + bob]]), m, { depth: 3 });
  b.hline(12, 17 + bob, 8, dk[0]); sp.glow(16, 19 + bob, '#ff2a2a'); sp.glow(15, 19 + bob, '#ff5a3a');
  b.shade(Mask.ellipse(32, 32, 16, 8 + bob, 3.8, 4.4), m, { depth: 3 });
  b.rect(13, 7 + bob, 7, 2, '#08060a'); for (let x = 13; x < 20; x++) sp.glow(x, 8 + bob, '#ff2a2a');
  // Klingen-Arme
  b.line(10, 14 + bob, 6, 20 + bob, m[3], 2); b.line(6, 20 + bob, 3, 26 + bob, '#e0e8f0', 1); b.line(22, 14 + bob, 26 + lunge * 3, 20 + bob, m[3], 2); b.line(26 + lunge * 3, 20 + bob, 29 + lunge * 3, 26 + bob, '#e0e8f0', 1);
  return sp.finish();
}

// ----------------------------------------------------------------- Bosse (größer, 56×56)
function bossAbriss(pose = {}) {
  const sp = new Sprite(56, 56), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0;
  const y = rp('#e0a820', 5), dk = rp('#3a3e4a', 4), st = rp('#8a94a4', 4);
  b.shadeRect(8, 44, 40, 10, dk, { depth: 3 });
  for (let x = 9; x < 47; x += 4) b.vline(x + (pose.step ? 1 : 0), 45, 8, dk[0]);
  b.shadeRect(14, 24 + bob, 28, 22, y, { depth: 4 });
  for (let i = 0; i < 7; i++) b.rect(15 + i * 4, 38 + bob, 2, 6, i % 2 ? '#1e1e24' : '#e0a820');
  b.shadeRect(20, 12 + bob, 16, 14, y, { depth: 3 }); b.rect(23, 15 + bob, 10, 7, '#0c121c'); b.rect(23, 15 + bob, 10, 1, '#6aa8d8', 150);
  for (let x = 24; x < 33; x++) sp.glow(x, 18 + bob, '#ff2a2a'); sp.g.set(24, 17 + bob, [255, 80, 60]); sp.g.set(32, 17 + bob, [255, 80, 60]);
  // Arm mit Abrissbirne
  b.shadePoly([[42, 24 + bob], [46, 24 + bob], [50 + lunge * 3, 38], [46 + lunge * 3, 38]], st, { depth: 2 });
  b.line(48 + lunge * 3, 38, 49 + lunge * 4, 44, '#555a66', 1);
  b.shade(Mask.ellipse(56, 56, 49 + lunge * 4, 48, 5, 5), rp('#4a4e5a', 5), { depth: 3 });
  // linker Arm mit Zange
  b.shadePoly([[10, 26 + bob], [14, 26 + bob], [8, 40], [4, 40]], st, { depth: 2 }); b.poly([[2, 40], [6, 40], [5, 46], [1, 44]], '#c8d0dc');
  b.vline(26, 6 + bob, 6, '#6a6e7a'); b.rect(24, 3 + bob, 5, 3, '#ff9a2a'); sp.glow(26, 4 + bob, '#ffb04a'); sp.glow(27, 4 + bob, '#ffb04a');
  b.rect(16, 25 + bob, 24, 1, '#ffe080', 140);
  return sp.finish();
}
function bossWerk(pose = {}) {
  const sp = new Sprite(56, 56), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0, step = pose.step || 0;
  const m = rp('#5a6a8a', 5), dk = rp('#232838', 4), or = rp('#e08a2a', 4);
  b.shadeRect(18, 40, 8, 14, dk, { depth: 2 }); b.shadeRect(30, 40, 8, 14, dk, { depth: 2 });
  b.shadeRect(15, 52, 12, 4, dk, { depth: 1 }); b.shadeRect(29, 52, 12, 4, dk, { depth: 1 });
  b.shade(Mask.poly(56, 56, [[14, 20 + bob], [42, 20 + bob], [38, 42 + bob], [18, 42 + bob]]), m, { depth: 4 });
  b.shadeRect(20, 26 + bob, 16, 12, rp('#3a4258', 4), { depth: 2 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.set(23 + i * 4, 29 + j * 3 + bob, (i + j) % 2 ? '#ff4a3a' : '#4aff8a');
  b.rect(14, 38 + bob, 28, 2, or[1]); for (let x = 14; x < 42; x += 6) b.rect(x, 38 + bob, 3, 2, or[3]);
  // Kopf mit Helm
  b.shade(Mask.ellipse(56, 56, 28, 13 + bob, 7, 7), m, { depth: 3 });
  b.shade(Mask.ellipse(56, 56, 28, 9 + bob, 8.5, 5).subtract(Mask.rect(56, 56, 0, 12 + bob, 56, 30)), rp('#e8c030', 5), { depth: 3 });
  b.hline(19, 12 + bob, 18, '#b8901a'); b.rect(22, 14 + bob, 12, 4, '#0a0c14'); for (let x = 23; x < 33; x++) sp.glow(x, 16 + bob, '#ff7a2a');
  // vier Arme
  b.line(14, 24 + bob, 6, 34 + bob - lunge * 2, or[2], 3); b.line(42, 24 + bob, 50 + lunge * 3, 32 + bob, or[2], 3);
  b.line(16, 30 + bob, 7, 44, m[3], 2); b.line(40, 30 + bob, 49, 44, m[3], 2);
  b.shadeRect(2, 32 + bob - lunge * 2, 9, 6, rp('#8a8e9a', 4), { depth: 2 });     // Klemmbrett/Hand
  b.rect(3, 33 + bob - lunge * 2, 7, 4, '#e8e4d8');
  b.disc(50 + lunge * 3, 32 + bob, 3, '#ffb04a'); sp.glow(50 + lunge * 3, 32 + bob, '#ffe0a0'); sp.glow(51 + lunge * 3, 33 + bob, '#fff0c0');
  b.line(5, 44, 3, 52, '#c8d0dc', 2); b.line(49, 44, 52, 52, '#c8d0dc', 2);
  return sp.finish();
}
function bossMama(pose = {}) {
  const sp = new Sprite(56, 64), b = sp.b; const bob = pose.bob || 0, lunge = pose.lunge || 0;
  const m = rp('#2a3042', 5), tr = rp('#d86a9a', 4);
  // hängende Kabel / „Lockenwickler"
  for (let i = 0; i < 9; i++) { const x = 10 + i * 4.5; b.line(x, 30 + bob, x + Math.sin(i + (pose.step ? 1 : 0)) * 3, 52 + (i % 3) * 3, i % 2 ? '#2a8ad0' : '#d8a02a', 1); sp.glow(x + Math.sin(i + (pose.step ? 1 : 0)) * 3, 52 + (i % 3) * 3, i % 2 ? '#3fe0ff' : '#ffd070'); }
  // Monolith-Körper
  b.shade(Mask.poly(56, 64, [[12, 8 + bob], [44, 8 + bob], [48, 44 + bob], [8, 44 + bob]]), m, { depth: 4 });
  for (let y = 12; y < 42; y += 5) { b.hline(14, y + bob, 28, '#10141e'); for (let x = 16; x < 42; x += 4) if (hash2(x, y, 3) < 0.6) sp.glow(x, y + 2 + bob, hash2(x, y, 5) < 0.5 ? '#2fd0e8' : '#4aff8a', 200); }
  // Schürze
  b.shade(Mask.poly(56, 64, [[18, 26 + bob], [38, 26 + bob], [42, 46 + bob], [14, 46 + bob]]), tr, { depth: 3 }); b.hline(18, 26 + bob, 20, tr[3]); b.rect(26, 30 + bob, 4, 3, '#fff0f4');
  // Perlenkette aus LEDs
  for (let x = 16; x < 41; x++) { const yy = 24 + bob + Math.round(Math.sin((x - 16) / 25 * Math.PI) * 4); b.set(x, yy, '#f4f0ff'); }
  // Das große Auge
  b.shade(Mask.ellipse(56, 64, 28, 18 + bob, 11, 8), rp('#101018', 4), { depth: 3 });
  b.disc(28 + lunge, 18 + bob, 6, '#600808'); sp.glow(28 + lunge, 18 + bob, '#ff2a2a'); b.disc(28 + lunge, 18 + bob, 3.5, '#ff2a2a');
  sp.g.disc(28 + lunge, 18 + bob, 5, '#ff2a2a'); b.disc(28 + lunge, 18 + bob, 1.6, '#ffe0e0'); sp.glow(27 + lunge, 17 + bob, '#ffffff');
  // Wimpern/Antennen
  b.line(20, 9 + bob, 17, 3, '#5a6272', 1); b.line(36, 9 + bob, 39, 3, '#5a6272', 1); sp.glow(17, 3, '#ff5a8a'); sp.glow(39, 3, '#ff5a8a');
  return sp.finish();
}
function toasterSprite(pose = {}) {
  const sp = new Sprite(32, 32), b = sp.b; const bob = pose.bob || 0, step = pose.step || 0;
  const m = rp('#c8ccd8', 5);
  // Brotscheiben
  b.shadeRect(12, 10 + bob - (step ? 1 : 0), 4, 5, rp('#d8a860', 4), { depth: 1 }); b.shadeRect(17, 10 + bob + (step ? 0 : -1), 4, 5, rp('#c89850', 4), { depth: 1 });
  b.shade(Mask.rect(32, 32, 8, 14 + bob, 16, 11), m, { depth: 3 });
  b.rect(10, 16 + bob, 12, 1, '#1a1c22'); b.rect(11, 17 + bob, 10, 1, '#3a3c44');
  // Gesicht
  sp.glow(12, 19 + bob, '#4aff8a'); sp.glow(13, 19 + bob, '#4aff8a'); sp.glow(18, 19 + bob, '#4aff8a'); sp.glow(19, 19 + bob, '#4aff8a');
  b.hline(13, 22 + bob, 6, '#1a1c22'); b.set(12, 21 + bob, '#1a1c22'); b.set(19, 21 + bob, '#1a1c22');
  b.rect(22, 18 + bob, 2, 3, '#a02a2a'); b.line(8, 22 + bob, 5, 26 + bob + step, m[2], 1); b.line(24, 22 + bob, 27, 26 + bob + step, m[2], 1);
  b.rect(10, 25 + bob, 3, 4 - bob, '#5a5e6a'); b.rect(19, 25 + bob, 3, 4 - bob, '#5a5e6a'); b.rect(9, 28, 5, 2, '#2a2e36'); b.rect(18, 28, 5, 2, '#2a2e36');
  b.line(16, 14 + bob, 16, 11 + bob - 2, '#8a94a4', 1); sp.glow(16, 8 + bob, '#ffe36b');
  return sp.finish();
}

// ----------------------------------------------------------------- Beschreibungen
const NPC_LOOK = {
  commander: { skin: '#b88a68', hair: '#2a2a2e', cloth: '#4a5238', pants: '#2c3228', boots: '#1c1c18', trim: '#d8b040', hairStyle: 'short', head: 'officer', plates: '#5a6648', scarf: '#a02a2a', weapon: { type: 'clipboard' } },
  engineer: { skin: '#d0a07a', hair: '#8a4a2a', cloth: '#6a5a44', pants: '#3a3e4c', boots: '#2a2622', trim: '#e08a2a', hairStyle: 'long', head: 'weld', apron: '#7a5a34', weapon: { type: 'wrench' } },
  medic: { skin: '#e0b8a0', hair: '#2a1a1a', cloth: '#d8dce4', pants: '#586070', boots: '#2a2a30', trim: '#d83a3a', hairStyle: 'short', scarf: '#d83a3a', weapon: { type: 'tape' } },
  trader: { skin: '#b88a60', hair: '#3a2a1c', cloth: '#7a4a2a', pants: '#3a3a32', boots: '#2a1c14', trim: '#d8b040', hairStyle: 'short', head: 'bowler', backpack: '#8a6a3a', build: 2, weapon: null },
  barkeep: { skin: '#d0a07a', hair: '#2a2a2a', cloth: '#8a8a94', pants: '#3a3a44', boots: '#2a2622', trim: '#c9a55a', bald: true, apron: '#d8d4c8', build: 2, weapon: { type: 'mug' } },
};
const hero = (look) => ({ skin: look.skin, hair: look.hair, cloth: look.cloth, trim: look.trim, hairStyle: look.style });

/** Aufbau-Tabelle: Name → Funktion(pose) → Sprite. */
const BUILDERS = {
  rat: (p) => ratSprite(p), dog: (p) => dogSprite(p), bulldozer: (p) => bulldozerSprite(p),
  raider: (p) => raiderSprite(false, p), raider_gun: (p) => raiderSprite(true, p),
  spider: (p) => spiderSprite(p), drone: (p) => droneSprite(p),
  endo: (p) => endoSkeleton(p, false), endo_gun: (p) => endoSkeleton(p, true),
  zombie: (p) => zombieSprite(p), preacher: (p) => preacherSprite(p), hunter: (p) => hunterSprite(p),
  boss_abriss: (p) => bossAbriss(p), boss_werk: (p) => bossWerk(p), boss_mama: (p) => bossMama(p),
  toaster: (p) => toasterSprite(p),
  commander: (p) => humanoid(NPC_LOOK.commander, p), engineer: (p) => humanoid(NPC_LOOK.engineer, p), medic: (p) => humanoid(NPC_LOOK.medic, p),
  trader: (p) => humanoid(NPC_LOOK.trader, p), barkeep: (p) => humanoid(NPC_LOOK.barkeep, p),
};
const POSES = { idle0: { bob: 0 }, idle1: { bob: 1 }, walk0: { bob: 0, step: -1 }, walk1: { bob: 1, step: 1 }, attack: { bob: 0, lunge: 3 } };

/** Liefert { w, h, frames: { name: {c, glow} } } für einen Sprite-Schlüssel. Held: via heroSpec. */
export function buildActorFrames(key, spec = null) {
  const build = spec ? (p) => humanoid(spec, p) : BUILDERS[key] || BUILDERS.raider;
  const frames = {};
  let w = 32, h = 32;
  for (const [name, pose] of Object.entries(POSES)) {
    const sp = build(pose);
    w = sp.w; h = sp.h;
    frames[name] = { c: sp.b.toCanvas(), glow: glowCanvas(sp.g) };
  }
  return { w, h, frames };
}
function glowCanvas(g) {
  const c = g.toCanvas();
  const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
  const x = out.getContext('2d');
  x.filter = 'blur(3px)'; x.globalAlpha = 0.9; x.drawImage(c, 0, 0);
  x.filter = 'blur(1px)'; x.globalAlpha = 0.9; x.drawImage(c, 0, 0);
  x.filter = 'none'; x.globalAlpha = 1; x.drawImage(c, 0, 0);
  return out;
}

/** Spezifikation des Helden aus Klasse und Ausrüstung. */
const WEAPON_TYPE = { crowbar: 'crowbar', knife: 'knife', machete: 'machete', axe: 'axe', spear: 'spear', shockblade: 'shockblade', pistol: 'pistol', crossbow: 'crossbow', rifle: 'rifle', railgun: 'railgun', terminal: 'terminal', glove: 'glove', staff: 'staff' };
const BODY_LOOK = { jacket: ['#6a4a30', false, null], vest: ['#3a4048', false, '#c8a020'], coat: ['#2a3038', true, null], exo: ['#c8d0dc', false, '#3fb0d8'] };
const HEAD_LOOK = { cap: 'cap', hardhat: 'hardhat', moto: 'moto', combathelm: 'combat', goggles: 'goggles' };
const OFF_LOOK = { shield: { type: 'shield', color: '#8a6a50' }, stopsign: { type: 'sign' }, riot: { type: 'riot' }, capacitor: { type: 'cap' } };
export function heroSpec(look, eq) {
  const s = { ...HUMAN_DEFAULT, ...hero(look), pants: '#3a3e4c', boots: '#2a2622' };
  const w = eq.weapon; if (w && WEAPON_TYPE[w.icon]) s.weapon = { type: WEAPON_TYPE[w.icon] };
  const bd = eq.body; if (bd && BODY_LOOK[bd.icon]) { const [c, coat, plates] = BODY_LOOK[bd.icon]; s.cloth = c; s.coat = coat; s.plates = plates; }
  const hd = eq.head; if (hd && HEAD_LOOK[hd.icon]) { s.head = HEAD_LOOK[hd.icon]; if (look.style === 'hood') s.hairStyle = 'short'; } else if (look.style === 'cap') s.head = 'cap';
  const oh = eq.offhand; if (oh && OFF_LOOK[oh.icon]) s.offhand = OFF_LOOK[oh.icon];
  const ft = eq.feet; if (ft) s.boots = ft.icon === 'combatboots' ? '#3a3a30' : ft.icon === 'sneakers' ? '#c8c8d0' : '#3a2a1c';
  return s;
}
export const heroKey = (look, eq) => JSON.stringify([look.style, ...['weapon', 'body', 'head', 'offhand', 'feet'].map((k) => eq[k]?.icon || '-')]);
