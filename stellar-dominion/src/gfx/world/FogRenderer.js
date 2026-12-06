// Shroud (unexplored, black) and fog (explored but not visible, translucent) with
// pixel-dithered soft edges. Edge tiles come from a lazily filled cache keyed by
// their four corner values, so drawing costs one drawImage per border tile.

import { TILE } from '../../data/constants.js';
import { createCanvas, packRgba } from '../core/canvas.js';
import { bayer } from '../core/noise.js';

const SHROUD = packRgba(0, 0, 0, 255);
const FOG = packRgba(2, 6, 14, 120);

export class FogRenderer {
  constructor(map) {
    this.w = map.w;
    this.h = map.h;
    this.corners = new Uint8Array((map.w + 1) * (map.h + 1));
    this._version = -1;
    this._fogRef = null;
    this._tiles = new Map();
  }

  _state(fog, x, y) {
    x = Math.max(0, Math.min(this.w - 1, x));
    y = Math.max(0, Math.min(this.h - 1, y));
    const i = y * this.w + x;
    return fog.visible[i] ? 2 : fog.explored[i] ? 1 : 0;
  }

  _rebuild(fog) {
    const W = this.w + 1;
    for (let cy = 0; cy <= this.h; cy++) for (let cx = 0; cx <= this.w; cx++) {
      this.corners[cy * W + cx] = this._state(fog, cx - 1, cy - 1) + this._state(fog, cx, cy - 1) + this._state(fog, cx - 1, cy) + this._state(fog, cx, cy);
    }
  }

  _tile(a, b, c, d) {
    const key = ((a * 9 + b) * 9 + c) * 9 + d;
    let t = this._tiles.get(key);
    if (t) return t;
    t = createCanvas(TILE, TILE);
    const g = t.getContext('2d');
    const img = g.createImageData(TILE, TILE);
    const px = new Uint32Array(img.data.buffer);
    for (let y = 0; y < TILE; y++) {
      const fy = (y + 0.5) / TILE;
      for (let x = 0; x < TILE; x++) {
        const fx = (x + 0.5) / TILE;
        const v = (a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy) / 4;
        const th = (bayer(x, y) - 0.5) * 0.55;
        if (v + th < 0.6) px[y * TILE + x] = SHROUD;
        else if (v + th < 1.6) px[y * TILE + x] = FOG;
      }
    }
    g.putImageData(img, 0, 0);
    this._tiles.set(key, t);
    return t;
  }

  /** Draw fog for the camera view. fog = player's { explored, visible, version }. */
  draw(ctx, view, fog) {
    if (!fog) return;
    if (fog !== this._fogRef || fog.version !== this._version) {
      this._rebuild(fog);
      this._fogRef = fog;
      this._version = fog.version;
    }
    const W = this.w + 1;
    const tx0 = Math.max(0, Math.floor(view.x / TILE)), ty0 = Math.max(0, Math.floor(view.y / TILE));
    const tx1 = Math.min(this.w - 1, Math.floor((view.x + view.w) / TILE)), ty1 = Math.min(this.h - 1, Math.floor((view.y + view.h) / TILE));
    const ox = Math.round(view.x), oy = Math.round(view.y);
    ctx.fillStyle = '#000';
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const a = this.corners[ty * W + tx], b = this.corners[ty * W + tx + 1];
        const c = this.corners[(ty + 1) * W + tx], d = this.corners[(ty + 1) * W + tx + 1];
        if (a === 8 && b === 8 && c === 8 && d === 8) continue;
        const x = tx * TILE - ox, y = ty * TILE - oy;
        if (a === 0 && b === 0 && c === 0 && d === 0) ctx.fillRect(x, y, TILE, TILE);
        else ctx.drawImage(this._tile(a, b, c, d), x, y);
      }
    }
  }
}
