// Seamless animated overlay patterns for water / lava / acid, masked onto liquid pixels.

import { createCanvas, context2d, PixelBuffer, packRgba } from '../core/canvas.js';
import { valueNoise, hash2, bayer } from '../core/noise.js';

const SIZE = 96;
const FRAMES = 8;
const FPS = 6;

function waterFrame(f) {
  const buf = new PixelBuffer(SIZE, SIZE);
  const ph = (f / FRAMES) * Math.PI * 2;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const n = valueNoise(x / 12, y / 12, 3, SIZE / 12);
    const w1 = Math.sin(((x + y * 0.5) / SIZE) * Math.PI * 2 * 4 + ph + n * 5);
    const w2 = Math.sin(((x * 0.3 - y) / SIZE) * Math.PI * 2 * 3 - ph + n * 4);
    const v = w1 * 0.6 + w2 * 0.4;
    if (v > 0.86) buf.set(x, y, packRgba(220, 240, 255, v > 0.95 ? 150 : 80));
    else if (v < -0.9 && bayer(x, y) > 0.5) buf.set(x, y, packRgba(0, 10, 30, 70));
  }
  return buf.toCanvas();
}

function lavaFrame(f) {
  const buf = new PixelBuffer(SIZE, SIZE);
  const shift = (f / FRAMES) * 4;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const a = valueNoise(x / 24, y / 24 + shift, 9, 4);
    const b = valueNoise(x / 12 + shift * 2, y / 12, 13, 8);
    const ridge = 1 - Math.abs(a * 0.7 + b * 0.3 - 0.5) * 2;
    if (ridge > 0.9) buf.set(x, y, packRgba(255, 244, 170, 200));
    else if (ridge > 0.8) buf.set(x, y, packRgba(255, 170, 40, 150));
    else if (ridge < 0.25 && bayer(x, y) > 0.35) buf.set(x, y, packRgba(40, 6, 2, 150));
  }
  return buf.toCanvas();
}

function acidFrame(f) {
  const buf = new PixelBuffer(SIZE, SIZE);
  for (let k = 0; k < 18; k++) {
    const cx = Math.floor(hash2(k, 1, 5) * SIZE), cy = Math.floor(hash2(k, 2, 5) * SIZE);
    const life = (f + Math.floor(hash2(k, 3, 5) * FRAMES)) % FRAMES;
    const r = life * 0.6;
    if (life >= FRAMES - 1) continue;
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const x = (cx + Math.round(Math.cos(ang) * r) + SIZE) % SIZE;
      const y = (cy + Math.round(Math.sin(ang) * r) + SIZE) % SIZE;
      buf.set(x, y, packRgba(220, 255, 150, life < 3 ? 190 : 110));
    }
  }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const n = valueNoise(x / 16, y / 16 + f / 2, 21, 6);
    if (n > 0.78 && bayer(x, y) > 0.5) buf.set(x, y, packRgba(200, 255, 120, 70));
  }
  return buf.toCanvas();
}

export class LiquidAnimator {
  /** @param {string} kind 'water'|'lava'|'acid' @param {HTMLCanvasElement} mask full-map liquid mask */
  constructor(kind, mask) {
    this.kind = kind;
    this.mask = mask;
    const make = kind === 'lava' ? lavaFrame : kind === 'acid' ? acidFrame : waterFrame;
    this.frames = Array.from({ length: FRAMES }, (_, f) => make(f));
    this._tmp = null;
    this._patterns = null;
  }

  /** Draw the animated layer for the view onto ctx. view in world px. */
  draw(ctx, view, time) {
    const w = Math.ceil(view.w), h = Math.ceil(view.h);
    if (!this._tmp || this._tmp.width !== w || this._tmp.height !== h) {
      this._tmp = createCanvas(w, h);
      this._tctx = context2d(this._tmp);
      this._patterns = this.frames.map((fr) => this._tctx.createPattern(fr, 'repeat'));
    }
    const g = this._tctx;
    const f = Math.floor(time * FPS) % FRAMES;
    const vx = Math.floor(view.x), vy = Math.floor(view.y);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(-vx, -vy);
    g.fillStyle = this._patterns[f];
    g.fillRect(vx, vy, w, h);
    g.restore();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(this.mask, vx, vy, w, h, 0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(this._tmp, 0, 0);
  }
}
