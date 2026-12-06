// Pixel-Art-Werkzeugkasten: Puffer, Masken, Rampen, Outline. Reines Zeichnen, keine Spiellogik.
import { hash2 } from '../core/rng.js';

export const hex = (s) => {
  if (Array.isArray(s)) return s;
  const v = s.replace('#', '');
  const n = v.length === 3 ? v.split('').map((c) => c + c).join('') : v;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
};
export const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hsl2rgb([h, s, l]) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
/** Farbton-verschobene Rampe: Schatten kühler/gesättigter, Licht wärmer. Liefert 4–5 Farben dunkel→hell. */
export function makeRamp(base, n = 4) {
  const [h, s, l] = rgb2hsl(hex(base));
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);          // 0 dunkel .. 1 hell
    const shift = (0.5 - t) * 0.045;                 // dunkel → Richtung Blau/Violett, hell → Richtung Gelb
    const hh = (h + (t < 0.5 ? 1 : -1) * Math.abs(shift) * (t < 0.5 ? -1 : 1) + 1) % 1;
    const ll = Math.min(0.95, Math.max(0.04, l + (t - 0.45) * 0.42));
    const ss = Math.min(1, s * (0.85 + (0.5 - t) * 0.5 + 0.2));
    out.push(hsl2rgb([hh, ss, ll]));
  }
  return out;
}
export const mix = (a, b, t) => { a = hex(a); b = hex(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const shadeColor = (c, f) => hex(c).map((v) => Math.max(0, Math.min(255, v * f)));

/** Boolean-Maske für Formen. */
export class Mask {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h); }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] === 1; }
  set(x, y, v = 1) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = v; }
  static rect(w, h, x, y, rw, rh) { const m = new Mask(w, h); for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) m.set(i, j); return m; }
  static ellipse(w, h, cx, cy, rx, ry) {
    const m = new Mask(w, h);
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) m.set(x, y);
    }
    return m;
  }
  /** Polygon (gefüllt, Punkte in Pixelkoordinaten). */
  static poly(w, h, pts) {
    const m = new Mask(w, h);
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs = [], yy = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) m.set(x, y);
    }
    return m;
  }
  union(o) { const m = new Mask(this.w, this.h); for (let i = 0; i < m.d.length; i++) m.d[i] = this.d[i] | o.d[i]; return m; }
  subtract(o) { const m = new Mask(this.w, this.h); for (let i = 0; i < m.d.length; i++) m.d[i] = this.d[i] & ~o.d[i] & 1; return m; }
  intersect(o) { const m = new Mask(this.w, this.h); for (let i = 0; i < m.d.length; i++) m.d[i] = this.d[i] & o.d[i]; return m; }
  shift(dx, dy) { const m = new Mask(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) m.set(x + dx, y + dy); return m; }
}

export class PixelBuffer {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  clear() { this.d.fill(0); return this; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c, a = 255) {
    x |= 0; y |= 0;
    if (!this.inb(x, y)) return;
    const col = typeof c === 'string' ? hex(c) : c;
    const i = (y * this.w + x) * 4;
    if (a >= 255) { this.d[i] = col[0]; this.d[i + 1] = col[1]; this.d[i + 2] = col[2]; this.d[i + 3] = 255; return; }
    const a0 = this.d[i + 3] / 255, a1 = a / 255, ao = a1 + a0 * (1 - a1);
    if (ao <= 0) return;
    for (let k = 0; k < 3; k++) this.d[i + k] = (col[k] * a1 + this.d[i + k] * a0 * (1 - a1)) / ao;
    this.d[i + 3] = ao * 255;
  }
  get(x, y) { if (!this.inb(x, y)) return null; const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
  alpha(x, y) { return this.inb(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0; }
  rect(x, y, w, h, c, a = 255) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  hline(x, y, w, c, a) { this.rect(x, y, w, 1, c, a); }
  vline(x, y, h, c, a) { this.rect(x, y, 1, h, c, a); }
  line(x0, y0, x1, y1, c, th = 1, a = 255) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      if (th <= 1) this.set(x0, y0, c, a); else this.rect(x0 - ((th - 1) >> 1), y0 - ((th - 1) >> 1), th, th, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  fillMask(m, c, a = 255) { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.d[y * m.w + x]) this.set(x, y, c, a); }
  disc(cx, cy, r, c, a) { this.fillMask(Mask.ellipse(this.w, this.h, cx, cy, r, r), c, a); }
  ellipse(cx, cy, rx, ry, c, a) { this.fillMask(Mask.ellipse(this.w, this.h, cx, cy, rx, ry), c, a); }
  poly(pts, c, a) { this.fillMask(Mask.poly(this.w, this.h, pts), c, a); }

  /**
   * Formschattierung: Licht von links oben. ramp = Array von 3–5 Farben (dunkel→hell).
   * Pixel nahe der Lichtkante werden hell, nahe der Schattenkante dunkel – ergibt Volumen ohne Handarbeit.
   */
  shade(m, ramp, { depth = 3, dither = false, light = [-1, -1] } = {}) {
    const rp = ramp.map(hex);
    const n = rp.length;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.d[y * m.w + x]) continue;
      let a = 0, b = 0;
      while (a < depth && m.get(x + light[0] * (a + 1), y + light[1] * (a + 1))) a++;
      while (b < depth && m.get(x - light[0] * (b + 1), y - light[1] * (b + 1))) b++;
      // a: Abstand zur Lichtkante, b: Abstand zur Schattenkante
      let score = b - a;                       // groß = nah an Lichtkante
      let t = (score + depth) / (2 * depth);   // 0..1
      if (dither && ((x + y) & 1) === 0) t += 0.12; else if (dither) t -= 0.04;
      const idx = Math.max(0, Math.min(n - 1, Math.floor(t * n)));
      this.set(x, y, rp[idx]);
    }
  }
  shadeRect(x, y, w, h, ramp, o) { this.shade(Mask.rect(this.w, this.h, x, y, w, h), ramp, o); }
  shadeEllipse(cx, cy, rx, ry, ramp, o) { this.shade(Mask.ellipse(this.w, this.h, cx, cy, rx, ry), ramp, o); }
  shadePoly(pts, ramp, o) { this.shade(Mask.poly(this.w, this.h, pts), ramp, o); }

  /** Rauschen/Textur: fn(x,y) liefert Farbe oder null. */
  texture(x0, y0, w, h, fn) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const c = fn(x, y); if (c) this.set(x, y, c[3] !== undefined ? c : c, c[3] !== undefined ? c[3] : 255); } }

  /** Outline mit "selektiver" Farbe: dunkle Version der Nachbarfarbe. */
  outline({ color = null, strength = 0.32, diagonal = false } = {}) {
    const src = new Uint8ClampedArray(this.d);
    const A = (x, y) => (this.inb(x, y) ? src[(y * this.w + x) * 4 + 3] : 0);
    const dirs = diagonal ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (A(x, y) > 40) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of dirs) {
        if (A(x + dx, y + dy) > 200) { const i = ((y + dy) * this.w + x + dx) * 4; r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; }
      }
      if (!n) continue;
      const i = (y * this.w + x) * 4;
      if (color) { const c = hex(color); this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; }
      else { this.d[i] = (r / n) * strength + 6; this.d[i + 1] = (g / n) * strength + 5; this.d[i + 2] = (b / n) * strength + 12; }
      this.d[i + 3] = 255;
    }
    return this;
  }
  /** Zeichnet anderen Puffer an Position (optional gespiegelt). */
  blit(o, dx, dy, { flip = false } = {}) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const sx = flip ? o.w - 1 - x : x;
      const i = (y * o.w + sx) * 4;
      if (o.d[i + 3] > 0) this.set(dx + x, dy + y, [o.d[i], o.d[i + 1], o.d[i + 2]], o.d[i + 3]);
    }
  }
  toCanvas(scale = 1) {
    const c = document.createElement('canvas'); c.width = this.w * scale; c.height = this.h * scale;
    const x = c.getContext('2d');
    if (scale === 1) { x.putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
    const t = document.createElement('canvas'); t.width = this.w; t.height = this.h;
    t.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, c.width, c.height);
    return c;
  }
  /** Hilfsmittel: pro Pixel zufällig, deterministisch. */
  rnd(x, y, s = 0) { return hash2(x, y, s); }
}
export { hash2 };
