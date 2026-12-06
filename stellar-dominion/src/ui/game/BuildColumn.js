// One scrollable column of build icons in the sidebar (structures or units).
// Draws icon, cost, clock-wipe progress, queue count and "BEREIT" state from the
// simulation's buildOptions model; hit-testing returns the option under the pointer.

import { ICON_W, ICON_H } from '../../gfx/index.js';
import { PieMask } from './PieMask.js';

export class BuildColumn {
  /**
   * @param {{x:number, y:number, rowH:number, rows:number}} rect
   * @param {(option:object) => boolean} filter which build options belong to this column
   * @param {string} title column caption
   */
  constructor(rect, filter, title) {
    this.rect = rect;
    this.filter = filter;
    this.title = title;
    this.offset = 0;
    this.options = [];
    this._pie = null; // created lazily (needs a DOM canvas)
  }

  /** Refresh the column's option list (available items first). */
  setOptions(all) {
    const mine = all.filter(this.filter);
    this.options = [...mine.filter((o) => o.prerequisitesMet), ...mine.filter((o) => !o.prerequisitesMet)];
    this.offset = Math.max(0, Math.min(this.offset, this.maxOffset));
  }

  get maxOffset() { return Math.max(0, this.options.length - this.rect.rows); }

  scroll(dir) {
    const before = this.offset;
    this.offset = Math.max(0, Math.min(this.maxOffset, this.offset + dir));
    return before !== this.offset;
  }

  /** Option at a screen point, or null. */
  hit(px, py) {
    const r = this.rect;
    if (px < r.x || px >= r.x + ICON_W || py < r.y) return null;
    const row = Math.floor((py - r.y) / r.rowH);
    if (row >= r.rows || (py - r.y) % r.rowH >= ICON_H) return null;
    return this.options[this.offset + row] || null;
  }

  /** Screen rectangle of an option (for tooltips). */
  rectOf(option) {
    const i = this.options.indexOf(option) - this.offset;
    if (i < 0 || i >= this.rect.rows) return null;
    return { x: this.rect.x, y: this.rect.y + i * this.rect.rowH, w: ICON_W, h: ICON_H };
  }

  draw(ctx, gfx, { color, time, hover }) {
    const r = this.rect;
    const c = gfx.palette;
    if (!this._pie) this._pie = new PieMask((w, h) => gfx.createCanvas(w, h), ICON_W - 2, ICON_H - 2);
    for (let i = 0; i < r.rows; i++) {
      const x = r.x, y = r.y + i * r.rowH;
      const o = this.options[this.offset + i];
      if (!o) {
        gfx.ui.panel(ctx, x, y, ICON_W, ICON_H, 'inset');
        continue;
      }
      ctx.drawImage(gfx.icon(o.item, color), x, y);
      const busy = o.queued > 0 && o.progress > 0;
      if (!o.prerequisitesMet) {
        ctx.fillStyle = 'rgba(6,8,12,0.72)';
        ctx.fillRect(x + 1, y + 1, ICON_W - 2, ICON_H - 2);
        ctx.fillStyle = 'rgba(236,74,56,0.35)';
        for (let k = 0; k < ICON_W + ICON_H; k += 6) {
          for (let d = 0; d < ICON_H - 2; d++) {
            const px = k - d;
            if (px > 0 && px < ICON_W - 1 && d % 2 === 0) ctx.fillRect(x + px, y + 1 + d, 1, 1);
          }
        }
      } else if (o.ready) {
        if (Math.floor(time * 3) % 2 === 0) {
          ctx.fillStyle = 'rgba(4,6,10,0.55)';
          ctx.fillRect(x + 1, y + 14, ICON_W - 2, 12);
          gfx.font.draw(ctx, 'BEREIT', x + ICON_W / 2, y + 16, { color: c.green, align: 'center', shadow: '#05070a' });
        }
      } else if (o.queued > 0) {
        ctx.drawImage(this._pie.get(busy ? o.progress : 0), x + 1, y + 1);
        if (o.paused) gfx.font.draw(ctx, 'WARTET', x + ICON_W / 2, y + 16, { color: c.amber, align: 'center', shadow: '#05070a' });
      }
      if (o.queued > 1) gfx.font.draw(ctx, `x${o.queued}`, x + 3, y + 3, { color: c.white, shadow: '#05070a' });
      // cost strip
      ctx.fillStyle = 'rgba(4,6,10,0.7)';
      ctx.fillRect(x + ICON_W - 25, y + ICON_H - 10, 24, 9);
      gfx.font.draw(ctx, String(o.cost), x + ICON_W - 2, y + ICON_H - 9, { color: o.prerequisitesMet ? c.amber : c.grey, align: 'right' });
      if (hover === o) {
        ctx.strokeStyle = o.prerequisitesMet ? c.amber : c.red;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, ICON_W - 1, ICON_H - 1);
      }
    }
  }
}
