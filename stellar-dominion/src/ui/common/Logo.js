// Chunky beveled pixel logo built from the bitmap font: every font pixel becomes a
// shaded metal block with a vertical colour gradient, dark outline and drop shadow.

const GRADIENT = ['#fff4c4', '#ffe08a', '#f6c04e', '#f2a83a', '#de8a26', '#b8681c', '#8a4614', '#5a2a0c', '#3a1a08'];
const OUTLINE = '#07080b';

/**
 * Render a logo line into a new canvas.
 * @param {object} gfx graphics facade (font, createCanvas)
 * @param {string} text
 * @param {number} block size of one font pixel in screen pixels
 */
export function renderLogoLine(gfx, text, block = 4, gradient = GRADIENT) {
  const font = gfx.font;
  const w1 = font.measure(text) + 2;
  const h1 = 12;
  const src = gfx.createCanvas(w1, h1);
  const sctx = src.getContext('2d');
  font.draw(sctx, text, 1, 1, { color: '#ffffff' });
  const data = sctx.getImageData(0, 0, w1, h1).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w1 && y < h1 && data[(y * w1 + x) * 4 + 3] > 128;
  let top = h1, bottom = 0;
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) if (on(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  const rows = Math.max(1, bottom - top + 1);

  const pad = 3;
  const out = gfx.createCanvas(w1 * block + pad * 2 + block, h1 * block + pad * 2 + block);
  const g = out.getContext('2d');
  const ox = pad, oy = pad;
  // drop shadow + outline
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
    if (!on(x, y)) continue;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(ox + x * block + block, oy + y * block + block, block, block);
  }
  g.fillStyle = OUTLINE;
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
    if (on(x, y)) g.fillRect(ox + x * block - 2, oy + y * block - 2, block + 4, block + 4);
  }
  // shaded blocks
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
    if (!on(x, y)) continue;
    const t = (y - top) / rows;
    const gi = Math.min(gradient.length - 1, Math.floor(t * (gradient.length - 1) + 0.5));
    const bx = ox + x * block, by = oy + y * block;
    g.fillStyle = gradient[gi];
    g.fillRect(bx, by, block, block);
    if (!on(x, y - 1)) { g.fillStyle = gradient[Math.max(0, gi - 2)]; g.fillRect(bx, by, block, 1); }
    if (!on(x - 1, y)) { g.fillStyle = gradient[Math.max(0, gi - 1)]; g.fillRect(bx, by, 1, block); }
    if (!on(x, y + 1)) { g.fillStyle = gradient[Math.min(gradient.length - 1, gi + 3)]; g.fillRect(bx, by + block - 1, block, 1); }
    if (!on(x + 1, y)) { g.fillStyle = gradient[Math.min(gradient.length - 1, gi + 2)]; g.fillRect(bx + block - 1, by, 1, block); }
  }
  return out;
}

/** Title logo with an occasional diagonal glint sweep. */
export class Logo {
  constructor(gfx) {
    this.line1 = renderLogoLine(gfx, 'STELLAR', 5);
    this.line2 = renderLogoLine(gfx, 'DOMINION', 5);
    this._glint = gfx.createCanvas(1, 1);
  }

  get height() { return this.line1.height + this.line2.height - 14; }

  /** Draw centred at cx with its top at y. */
  draw(ctx, cx, y, time) {
    const l1x = Math.round(cx - this.line1.width / 2);
    const l2x = Math.round(cx - this.line2.width / 2);
    const l2y = y + this.line1.height - 14;
    ctx.drawImage(this.line1, l1x, y);
    ctx.drawImage(this.line2, l2x, l2y);
    const period = 5;
    const phase = (time % period) / 1.1;
    if (phase < 1) this._drawGlint(ctx, l1x, y, l2x, l2y, phase);
  }

  _drawGlint(ctx, l1x, y1, l2x, y2, phase) {
    const w = Math.max(this.line1.width, this.line2.width) + 40;
    const h = this.height + 20;
    const c = this._glint;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    const left = Math.min(l1x, l2x);
    g.drawImage(this.line1, l1x - left, 0);
    g.drawImage(this.line2, l2x - left, y2 - y1);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,0.75)';
    const sx = -40 + phase * (w + 80);
    g.beginPath();
    g.moveTo(sx, 0); g.lineTo(sx + 10, 0); g.lineTo(sx - 30, h); g.lineTo(sx - 40, h);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    ctx.drawImage(c, left, y1);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
