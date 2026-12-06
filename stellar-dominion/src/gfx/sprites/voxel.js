// Tiny voxel model + oblique ray-cast renderer. Produces crisp, consistently lit
// pixel-art sprites for any facing angle (vehicles, turrets, infantry, dishes).

import { createCanvas, packRgba, packHex, Sprite } from '../core/canvas.js';
import { OUTLINE } from '../palette.js';

/** Material: { ramp: string[], base: int, emissive?: bool, pattern?: (x,y,z,frame)=>int } */
export class VoxelModel {
  constructor(sx, sy, sz, pivotX = sx / 2, pivotY = sy / 2) {
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    this.pivotX = pivotX;
    this.pivotY = pivotY;
    this.vox = new Uint8Array(sx * sy * sz);
  }

  _i(x, y, z) {
    return (z * this.sy + y) * this.sx + x;
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  get(x, y, z) {
    return this.inside(x, y, z) ? this.vox[this._i(x, y, z)] : 0;
  }

  set(x, y, z, m) {
    if (this.inside(x, y, z)) this.vox[this._i(x, y, z)] = m;
    return this;
  }

  /** Fill an inclusive box. */
  box(x0, y0, z0, x1, y1, z1, m) {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, z, m);
    return this;
  }

  /** Vertical cylinder (ellipse footprint) centred at (cx, cy). */
  cyl(cx, cy, rx, ry, z0, z1, m) {
    for (let z = z0; z <= z1; z++) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) this.set(x, y, z, m);
        }
      }
    }
    return this;
  }

  /** Remove voxels where predicate(x,y,z) is true. */
  carve(pred) {
    for (let z = 0; z < this.sz; z++) for (let y = 0; y < this.sy; y++) for (let x = 0; x < this.sx; x++) {
      if (pred(x, y, z)) this.vox[this._i(x, y, z)] = 0;
    }
    return this;
  }

  /** Mirror voxels from the y<half side onto the other side (bilateral symmetry). */
  mirrorY() {
    for (let z = 0; z < this.sz; z++) for (let y = 0; y < this.sy / 2; y++) for (let x = 0; x < this.sx; x++) {
      const v = this.get(x, y, z);
      if (v) this.set(x, this.sy - 1 - y, z, v);
    }
    return this;
  }
}

const LIGHT_X = -0.7071, LIGHT_Y = -0.7071;

/**
 * Render a voxel model at a facing angle.
 * opts: { k: vertical scale per z level (0.6 vehicles, 1 infantry/buildings),
 *         frame, shadow: bool, shadowOffset, outline: bool, shadowOnly: bool }
 */
export function renderVoxel(model, angle, materials, opts = {}) {
  const k = opts.k ?? 0.6;
  const frame = opts.frame ?? 0;
  const shOff = opts.shadowOffset ?? 2;
  const withShadow = opts.shadow ?? true;
  const withOutline = opts.outline ?? true;
  const { sx, sy, sz, pivotX, pivotY, vox } = model;
  const reach = Math.ceil(Math.hypot(Math.max(pivotX, sx - pivotX), Math.max(pivotY, sy - pivotY)));
  const pad = 2 + (withShadow ? shOff : 0);
  const zh = Math.ceil(sz * k);
  const W = reach * 2 + pad * 2;
  const H = reach * 2 + zh + pad * 2;
  const cx = reach + pad;
  const cy = reach + zh + pad;
  const c = Math.cos(angle), s = Math.sin(angle);

  const mats = materials.map((m) => m && { ...m, px: m.ramp.map((h) => packHex(h)) });
  const N = W * H;
  const outMat = new Uint8Array(N);
  const outIdx = new Int8Array(N);
  const outTop = new Uint8Array(N);
  const outZ = new Int8Array(N).fill(-1);

  const cell = (gx, gy) => {
    const mx = gx * c + gy * s + pivotX;
    const my = -gx * s + gy * c + pivotY;
    return [Math.floor(mx), Math.floor(my)];
  };

  if (!opts.shadowOnly) {
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const gx = px - cx + 0.5;
        for (let z = sz - 1; z >= 0; z--) {
          // Layer z spans heights [z, z+1): test where the ray crosses its top plane, then its bottom plane.
          const gyT = py - cy + 0.5 + (z + 1) * k;
          const tx = Math.floor(gx * c + gyT * s + pivotX), ty = Math.floor(-gx * s + gyT * c + pivotY);
          let hitX = -1, hitY = -1, top = false;
          if (tx >= 0 && ty >= 0 && tx < sx && ty < sy && vox[(z * sy + ty) * sx + tx]) {
            hitX = tx; hitY = ty; top = true;
          } else {
            const gyB = py - cy + 0.5 + z * k;
            const bx = Math.floor(gx * c + gyB * s + pivotX), by = Math.floor(-gx * s + gyB * c + pivotY);
            if (bx >= 0 && by >= 0 && bx < sx && by < sy && vox[(z * sy + by) * sx + bx]) { hitX = bx; hitY = by; }
            if (hitX >= 0) {
              const m = vox[(z * sy + hitY) * sx + hitX];
              const mat = mats[m];
              let idx = mat.base;
              if (!mat.emissive) {
                let nx = Math.sign(tx - hitX), ny = Math.sign(ty - hitY);
                if (!nx && !ny) ny = 1;
                const wx = nx * c - ny * s, wy = nx * s + ny * c;
                const len = Math.hypot(wx, wy) || 1;
                const lit = (wx * LIGHT_X + wy * LIGHT_Y) / len;
                idx += lit > 0.35 ? 0 : lit < -0.35 ? -2 : -1;
              }
              if (mat.pattern) idx += mat.pattern(hitX, hitY, z, frame);
              const i = py * W + px;
              outMat[i] = m; outIdx[i] = idx; outTop[i] = 0; outZ[i] = z;
              break;
            }
          }
          if (top) {
            const m = vox[(z * sy + hitY) * sx + hitX];
            const mat = mats[m];
            let idx = mat.base + (mat.emissive ? 0 : 1);
            if (mat.pattern) idx += mat.pattern(hitX, hitY, z, frame);
            const i = py * W + px;
            outMat[i] = m; outIdx[i] = idx; outTop[i] = 1; outZ[i] = z;
            break;
          }
        }
      }
    }

    // Bevel: brighten top-face pixels on the lit (upper / left) silhouette edges.
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const i = py * W + px;
        if (!outMat[i] || !outTop[i] || mats[outMat[i]].emissive) continue;
        const up = py > 0 ? i - W : -1;
        const left = px > 0 ? i - 1 : -1;
        const edgeUp = up < 0 || !outMat[up] || (outTop[up] && outZ[up] < outZ[i]);
        const edgeLeft = left < 0 || !outMat[left] || (outTop[left] && outZ[left] < outZ[i]);
        if (edgeUp || edgeLeft) outIdx[i] += 1;
      }
    }
  }

  // Compose pixels.
  const data = new Uint32Array(N);
  const shadowPx = packRgba(0, 0, 0, 90);
  if (withShadow || opts.shadowOnly) {
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const gx = px - cx + 0.5 - (opts.shadowOnly ? 0 : shOff);
        const gy = py - cy + 0.5 - (opts.shadowOnly ? 0 : shOff);
        const [ix, iy] = cell(gx, gy);
        if (ix < 0 || iy < 0 || ix >= sx || iy >= sy) continue;
        for (let z = 0; z < sz; z++) {
          if (vox[(z * sy + iy) * sx + ix]) { data[py * W + px] = shadowPx; break; }
        }
      }
    }
  }
  for (let i = 0; i < N; i++) {
    const m = outMat[i];
    if (!m) continue;
    const px = mats[m].px;
    data[i] = px[Math.max(0, Math.min(px.length - 1, outIdx[i]))];
  }

  if (withOutline && !opts.shadowOnly) {
    const ol = packHex(opts.outlineColor || OUTLINE);
    const src = data.slice();
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (src[y * W + x] >>> 24) === 255;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if ((src[y * W + x] >>> 24) === 255) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) data[y * W + x] = ol;
    }
  }

  const canvas = createCanvas(W, H);
  const g = canvas.getContext('2d');
  const img = g.createImageData(W, H);
  new Uint32Array(img.data.buffer).set(data);
  g.putImageData(img, 0, 0);
  return new Sprite(canvas, cx, cy);
}

/** Convert a facing angle (radians) to a discrete index 0..n-1 (0 = east). */
export function facingIndex(angle, n) {
  const t = angle / (Math.PI * 2);
  return (((Math.round(t * n) % n) + n) % n);
}

export function indexAngle(index, n) {
  return (index / n) * Math.PI * 2;
}
