// 2.5D z-buffered raster for structures in a cavalier (3/4) projection:
// screen = (x, y - z), depth = y + z. Primitives write material + surface normal;
// finalize() lights everything from the top-left, adds bevels, contours, outline
// and a soft cast shadow toward the bottom-right.

import { createCanvas, packHex, packRgba, Sprite } from '../core/canvas.js';
import { bayer, makeRng } from '../core/noise.js';
import { OUTLINE } from '../palette.js';

const L = (() => {
  const v = [-0.5, -0.62, 0.6];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();

/** Material: { ramp, bias?, emissive?, smooth? } – smooth = dithered shading for curved surfaces. */
export class Raster25D {
  /**
   * @param {number} w footprint width (px)  @param {number} h footprint depth (px)
   * @param {number} maxZ tallest point (px)  @param {number} pad margin around
   */
  constructor(w, h, maxZ, pad = 4) {
    this.fw = w;
    this.fh = h;
    this.offX = pad;
    this.offY = pad + maxZ;
    this.W = w + pad * 2 + Math.ceil(maxZ * 0.5);
    this.H = h + maxZ + pad * 2 + Math.ceil(maxZ * 0.5);
    const N = this.W * this.H;
    this.depth = new Float32Array(N).fill(-1e9);
    this.mat = new Uint8Array(N);
    this.shade = new Float32Array(N);
    this.prim = new Uint16Array(N);
    this.flat = new Uint8Array(N);
    this.override = new Int16Array(N).fill(-1);
    this.shadow = new Uint8Array(N);
    this.primCount = 0;
    this.lights = [];
    this.anchors = {};
  }

  /** Plot one surface sample. paint(u,v) may return a material override for detailing. */
  plot(x, y, z, nx, ny, nz, m, flat = true) {
    const sx = Math.floor(x + this.offX);
    const sy = Math.floor(y - z + this.offY);
    if (sx < 0 || sy < 0 || sx >= this.W || sy >= this.H) return;
    const i = sy * this.W + sx;
    const d = y + z;
    if (d < this.depth[i]) return;
    this.depth[i] = d;
    this.mat[i] = m;
    this.shade[i] = 0.32 + 0.68 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    this.prim[i] = this.primCount;
    this.flat[i] = flat ? 1 : 0;
    this.override[i] = -1;
  }

  _castShadowRect(x, y, w, d, z0, z1) {
    for (let t = z0; t <= z1; t += 1) {
      const ox = x + t * 0.55, oy = y + t * 0.55;
      for (let yy = Math.floor(oy); yy < oy + d; yy++) {
        for (let xx = Math.floor(ox); xx < ox + w; xx++) this._shadowAt(xx, yy);
      }
    }
  }

  _castShadowDisc(cx, cy, r, z0, z1) {
    for (let t = z0; t <= z1; t += 1) {
      const ox = cx + t * 0.55, oy = cy + t * 0.55;
      for (let yy = Math.floor(oy - r); yy <= oy + r; yy++) {
        for (let xx = Math.floor(ox - r); xx <= ox + r; xx++) {
          if ((xx + 0.5 - ox) ** 2 + (yy + 0.5 - oy) ** 2 <= r * r) this._shadowAt(xx, yy);
        }
      }
    }
  }

  _shadowAt(x, y) {
    const sx = x + this.offX, sy = y + this.offY;
    if (sx >= 0 && sy >= 0 && sx < this.W && sy < this.H) this.shadow[sy * this.W + sx] = 1;
  }

  /**
   * Axis-aligned box. paint(face, u, v) → material id or 0 (keeps m).
   * face: 'top' (u,v = x,y within) or 'front' (u = x, v = height from base).
   */
  box(x, y, z, w, d, h, m, paint = null) {
    this.primCount++;
    this._castShadowRect(x, y, w, d, z, z + h);
    const top = z + h;
    for (let yy = y; yy < y + d; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const pm = paint ? paint('top', xx - x, yy - y) : 0;
        this.plot(xx, yy, top, 0, 0, 1, pm || m);
      }
    }
    const fy = y + d - 1;
    for (let zz = z; zz < top; zz++) {
      for (let xx = x; xx < x + w; xx++) {
        const pm = paint ? paint('front', xx - x, zz - z) : 0;
        this.plot(xx, fy, zz, 0, 1, 0, pm || m);
      }
    }
    return this;
  }

  /** Vertical cylinder; paint(face, u, v): face 'top' (u,v offsets from centre) or 'side' (u = -1..1 across, v = height). */
  cyl(cx, cy, r, z, h, m, paint = null) {
    this.primCount++;
    this._castShadowDisc(cx, cy, r, z, z + h);
    const top = z + h;
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy++) {
      for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
        const dx = xx + 0.5 - cx, dy = yy + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const pm = paint ? paint('top', dx, dy) : 0;
        this.plot(xx, yy, top, 0, 0, 1, pm || m);
      }
    }
    for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
      const dx = xx + 0.5 - cx;
      if (Math.abs(dx) > r) continue;
      const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
      const nx = dx / r, ny = dy / r;
      for (let zz = z; zz < top; zz++) {
        const pm = paint ? paint('side', dx / r, zz - z) : 0;
        this.plot(xx, cy + dy - 0.5, zz, nx, ny, 0, pm || m, false);
      }
    }
    return this;
  }

  /** Dome / ellipsoid cap. squash scales its height relative to r. */
  dome(cx, cy, z, r, m, squash = 1, paint = null) {
    this.primCount++;
    this._castShadowDisc(cx, cy, r, z, z + r * squash * 0.8);
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy += 0.5) {
      for (let xx = Math.floor(cx - r); xx <= cx + r; xx += 0.5) {
        const dx = xx + 0.25 - cx, dy = yy + 0.25 - cy;
        const q = r * r - dx * dx - dy * dy;
        if (q < 0) continue;
        const hz = Math.sqrt(q);
        const pm = paint ? paint('dome', dx / r, dy / r) : 0;
        this.plot(xx, yy, z + hz * squash, dx / r, dy / r, (hz / r) * (1 / Math.max(0.3, squash)), pm || m, false);
      }
    }
    return this;
  }

  /** Half cylinder lying along x (quonset hut roof). */
  vault(x, y, z, len, d, m, paint = null) {
    this.primCount++;
    const r = d / 2;
    this._castShadowRect(x, y, len, d, z, z + r);
    const cy = y + r;
    for (let yy = y; yy < y + d; yy += 0.5) {
      const dy = yy + 0.25 - cy;
      const hz = Math.sqrt(Math.max(0, r * r - dy * dy));
      for (let xx = x; xx < x + len; xx++) {
        const pm = paint ? paint('vault', xx - x, dy / r) : 0;
        this.plot(xx, yy, z + hz, 0, dy / r, hz / r, pm || m, false);
      }
    }
    // front end-cap (semi-disc facing south is hidden; west end visible as flat)
    return this;
  }

  /** Sloped roof rising toward a ridge along x. */
  ridge(x, y, z, w, d, h, m, paint = null) {
    this.primCount++;
    this._castShadowRect(x, y, w, d, z, z + h);
    const mid = d / 2;
    for (let yy = y; yy < y + d; yy++) {
      const t = 1 - Math.abs(yy + 0.5 - y - mid) / mid;
      const hz = z + t * h;
      const ny = yy + 0.5 - y < mid ? -0.6 : 0.6;
      for (let xx = x; xx < x + w; xx++) {
        const pm = paint ? paint('roof', xx - x, yy - y) : 0;
        this.plot(xx, yy, hz, 0, ny, 0.8, pm || m);
      }
    }
    for (let zz = z; zz < z + 1; zz++) for (let xx = x; xx < x + w; xx++) this.plot(xx, y + d - 1, zz, 0, 1, 0, m);
    return this;
  }

  /** Thin vertical pole / mast. */
  pole(x, y, z, h, m) {
    this.primCount++;
    for (let zz = z; zz < z + h; zz++) this.plot(x, y, zz, -0.4, 0.6, 0, m);
    return this;
  }

  /** Register a blinking light at a world-surface point (x, y, z). */
  light(x, y, z, color, phase = 0, rate = 1) {
    this.lights.push({ x: Math.floor(x + this.offX), y: Math.floor(y - z + this.offY), color, phase, rate });
    return this;
  }

  /** Named anchor in sprite pixel coordinates (turret pivots, smoke stacks...). */
  anchor(name, x, y, z = 0) {
    const a = { x: Math.floor(x + this.offX), y: Math.floor(y - z + this.offY) };
    (this.anchors[name] ||= []).push(a);
    return this;
  }

  /**
   * Compose into a sprite.
   * materials[id] = { ramp, bias, emissive, smooth }
   * opts: { damage: 0..1 seed-based scorch/cracks, unpowered: bool, seed }
   */
  finalize(materials, opts = {}) {
    const { W, H } = this;
    const N = W * H;
    const idx = new Int8Array(N);
    const packed = materials.map((m) => m && m.ramp.map((c) => packHex(c)));
    for (let i = 0; i < N; i++) {
      const m = this.mat[i];
      if (!m) continue;
      const mat = materials[m];
      const n = mat.ramp.length;
      const x = i % W, y = (i / W) | 0;
      if (mat.emissive) {
        idx[i] = opts.unpowered && mat.offRamp ? -100 : mat.bias ?? n - 2;
        continue;
      }
      let v = this.shade[i] * (n - 1) + (mat.bias ?? 0);
      if (!this.flat[i] || mat.smooth) v += (bayer(x, y) - 0.5) * 0.9;
      else v += 0.15;
      idx[i] = Math.round(v - 0.5);
    }

    // Bevel + internal contour lines
    const out = idx.slice();
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (!this.mat[i] || materials[this.mat[i]].emissive) continue;
        const up = i - W, dn = i + W, rt = i + 1, lf = i - 1;
        const isTop = this.shade[i] > 0.7 && this.flat[i];
        if (!this.mat[up] || (this.depth[up] < this.depth[i] - 3 && this.prim[up] !== this.prim[i])) {
          if (isTop) out[i] += 1;
        }
        if (this.mat[dn] && this.prim[dn] !== this.prim[i] && this.depth[dn] > this.depth[i] + 2) out[i] -= 1;
        if (this.mat[rt] && this.prim[rt] !== this.prim[i] && Math.abs(this.depth[rt] - this.depth[i]) > 3) out[i] -= 1;
        if (!this.mat[lf] && isTop) out[i] += 1;
      }
    }

    if (opts.damage) applyDamage(this, materials, out, opts.seed || 7);

    const data = new Uint32Array(N);
    const shadowPx = packRgba(0, 0, 0, 92);
    for (let i = 0; i < N; i++) {
      const m = this.mat[i];
      if (m) {
        const mat = materials[m];
        if (out[i] === -100) { data[i] = packHex(mat.offRamp[0]); continue; }
        const p = packed[m];
        data[i] = out[i] === -50 ? packHex(OUTLINE) : p[Math.max(0, Math.min(p.length - 1, out[i]))];
      } else if (this.shadow[i]) data[i] = shadowPx;
    }
    // Outline
    const ol = packHex(OUTLINE);
    const src = data.slice();
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (src[y * W + x] >>> 24) === 255;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if ((src[y * W + x] >>> 24) === 255) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) data[y * W + x] = ol;
    }

    const canvas = createCanvas(W, H);
    const g = canvas.getContext('2d');
    const img = g.createImageData(W, H);
    new Uint32Array(img.data.buffer).set(data);
    g.putImageData(img, 0, 0);
    return new Sprite(canvas, this.offX, this.offY, { lights: this.lights, anchors: this.anchors, footprint: [this.fw, this.fh] });
  }
}

/** Battle damage: a few dithered scorch blotches, holes and crack lines on solid surfaces. */
function applyDamage(r, materials, out, seed) {
  const { W, H } = r;
  const rng = makeRng(seed * 977 + W * 13 + H);
  const solid = (i) => r.mat[i] && !materials[r.mat[i]].emissive;
  const area = r.fw * r.fh;
  const spots = 2 + Math.floor(area / 900);
  for (let s = 0; s < spots; s++) {
    let i = -1;
    for (let tries = 0; tries < 40 && i < 0; tries++) {
      const c = Math.floor(rng() * W * H);
      if (solid(c)) i = c;
    }
    if (i < 0) continue;
    const cx = i % W, cy = (i / W) | 0;
    const rad = 3 + rng() * (area > 2000 ? 6 : 3);
    for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const j = y * W + x;
      if (!solid(j)) continue;
      const d = Math.hypot(x - cx, (y - cy) * 1.2) / rad + (noiseBlob(x * 0.6, y * 0.6, seed + s) - 0.5) * 0.5;
      if (d < 0.25 && s % 2 === 0) out[j] = -50;
      else if (d < 0.6) out[j] -= 3;
      else if (d < 1 && bayer(x, y) > d - 0.4) out[j] -= 2;
    }
  }
  // crack lines
  for (let k = 0; k < spots + 1; k++) {
    let x = Math.floor(rng() * W), y = Math.floor(rng() * H);
    let dx = rng() < 0.5 ? 1 : -1;
    for (let step = 0; step < 6 + rng() * 8; step++) {
      const j = y * W + x;
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      if (solid(j)) out[j] -= 2;
      if (rng() < 0.4) y += 1; else x += dx;
      if (rng() < 0.15) dx = -dx;
    }
  }
}

function noiseBlob(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const h = (a, b) => {
    let v = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(seed, 83492791)) >>> 0;
    v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0;
    return (v & 0xffff) / 65536;
  };
  const s = (t) => t * t * (3 - 2 * t);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  const u = s(fx), v = s(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
