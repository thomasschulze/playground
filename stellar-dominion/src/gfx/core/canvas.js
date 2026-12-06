// Low-level canvas + pixel helpers. Works with DOM canvases and OffscreenCanvas.

/** Create a canvas of the given size (DOM canvas when available, OffscreenCanvas otherwise). */
export function createCanvas(width, height) {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

/** 2D context with smoothing disabled (pixel art). */
export function context2d(canvas) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  return g;
}

/** Parse '#rrggbb' → [r,g,b]. */
export function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Pack RGBA into a little-endian 32-bit pixel (ImageData Uint32 view). */
export function packRgba(r, g, b, a = 255) {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function packHex(hex, a = 255) {
  const [r, g, b] = hexToRgb(hex);
  return packRgba(r, g, b, a);
}

/** Linear mix of two hex colours → hex. */
export function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** A width×height RGBA pixel buffer backed by a Uint32Array, convertible to a canvas. */
export class PixelBuffer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint32Array(width * height);
  }

  set(x, y, pixel) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.data[y * this.width + x] = pixel;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.data[y * this.width + x];
  }

  /** Alpha (0..255) of a pixel. */
  alpha(x, y) {
    return this.get(x, y) >>> 24;
  }

  toCanvas(canvas = createCanvas(this.width, this.height)) {
    const g = context2d(canvas);
    const img = g.createImageData(this.width, this.height);
    new Uint32Array(img.data.buffer).set(this.data);
    g.putImageData(img, 0, 0);
    return canvas;
  }

  /** Read a canvas region into a new buffer. */
  static fromCanvas(canvas) {
    const g = context2d(canvas);
    const img = g.getImageData(0, 0, canvas.width, canvas.height);
    const buf = new PixelBuffer(canvas.width, canvas.height);
    buf.data.set(new Uint32Array(img.data.buffer));
    return buf;
  }

  /** Add a 1px outline of the given pixel around all pixels with alpha ≥ minAlpha. */
  outline(pixel, minAlpha = 200) {
    const { width: w, height: h, data } = this;
    const src = data.slice();
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) >= minAlpha;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((src[y * w + x] >>> 24) >= minAlpha) continue;
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) data[y * w + x] = pixel;
      }
    }
  }
}

/** A drawable sprite: canvas plus anchor offset (draw at anchorX - ox, anchorY - oy). */
export class Sprite {
  constructor(canvas, ox = 0, oy = 0, meta = null) {
    this.canvas = canvas;
    this.ox = ox;
    this.oy = oy;
    this.meta = meta;
  }

  draw(ctx, x, y) {
    ctx.drawImage(this.canvas, Math.round(x - this.ox), Math.round(y - this.oy));
  }
}
