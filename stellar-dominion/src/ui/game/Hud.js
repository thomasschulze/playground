// In-viewport HUD: current objective ticker, mission timer, harvest progress,
// selection summary and the game speed / pause indicator.

import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { VIEW_W, VIEW_H } from './layout.js';
import { formatTime, formatNumber } from '../common/frames.js';
import { SPEED_LABELS } from '../../data/options.js';

export class Hud {
  /** @param {object} gfx graphics facade */
  constructor(gfx) {
    this.gfx = gfx;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{mission:object, selection:object[], speed:number, paused:boolean, time:number}} state
   */
  draw(ctx, { mission, selection, speed, paused, time }) {
    this._objective(ctx, mission);
    this._timer(ctx, mission, time);
    this._selection(ctx, selection);
    if (paused) {
      this.gfx.font.draw(ctx, 'PAUSE', VIEW_W / 2, VIEW_H / 2 - 20, { color: this.gfx.palette.amber, align: 'center', scale: 3, shadow: '#05070a' });
    } else if (speed !== 1) {
      this.gfx.font.draw(ctx, `TEMPO: ${SPEED_LABELS[speed] || speed + 'x'}`, VIEW_W - 6, 6, { color: this.gfx.palette.yellow, align: 'right', shadow: '#05070a' });
    }
  }

  _objective(ctx, mission) {
    if (!mission) return;
    const { gfx } = this;
    const c = gfx.palette;
    const open = mission.objectives.find((o) => !o.done);
    const text = open ? open.text : 'Alle Ziele erfüllt.';
    const lines = gfx.font.wrap(text, 250).slice(0, 2);
    let w = 0;
    for (const l of lines) w = Math.max(w, gfx.font.measure(l));
    ctx.fillStyle = 'rgba(4,6,10,0.6)';
    ctx.fillRect(3, 3, w + 34, lines.length * 10 + 5);
    ctx.fillStyle = c.amber;
    ctx.fillRect(3, 3, 1, lines.length * 10 + 5);
    gfx.font.draw(ctx, 'ZIEL', 7, 6, { color: c.amberDim });
    lines.forEach((l, i) => gfx.font.draw(ctx, l, 31, 6 + i * 10, { color: open ? c.text : c.green, shadow: '#05070a' }));
  }

  _timer(ctx, mission, time) {
    if (!mission) return;
    const { gfx } = this;
    const c = gfx.palette;
    if (mission.timer != null) {
      const urgent = mission.timer < 60;
      const label = `VERBLEIBEND ${formatTime(mission.timer)}`;
      const w = gfx.font.measure(label, 1) + 12;
      ctx.fillStyle = 'rgba(4,6,10,0.65)';
      ctx.fillRect(VIEW_W / 2 - w / 2, 22, w, 13);
      gfx.font.draw(ctx, label, VIEW_W / 2, 25, { color: urgent && Math.floor(time * 2) % 2 ? c.red : c.amber, align: 'center' });
    }
    const p = mission.progress;
    if (p && p.goal) {
      const y = mission.timer != null ? 38 : 24;
      ctx.fillStyle = 'rgba(4,6,10,0.65)';
      ctx.fillRect(VIEW_W / 2 - 70, y, 140, 22);
      gfx.font.draw(ctx, `XENIT ${formatNumber(p.harvested)} / ${formatNumber(p.goal)}`, VIEW_W / 2, y + 2, { color: c.cyan, align: 'center' });
      gfx.ui.bar(ctx, VIEW_W / 2 - 64, y + 13, 128, 6, p.harvested / p.goal, c.cyan);
    }
  }

  _selection(ctx, list) {
    if (!list.length) return;
    const { gfx } = this;
    const c = gfx.palette;
    const counts = new Map();
    for (const e of list) counts.set(e.type, (counts.get(e.type) || 0) + 1);
    const parts = [...counts].map(([type, n]) => {
      const name = (UNITS[type] || BUILDINGS[type] || { name: type }).name;
      return n > 1 ? `${n}x ${name}` : name;
    });
    let text = parts.slice(0, 3).join(', ');
    if (parts.length > 3) text += ' …';
    const hp = list.reduce((s, e) => s + e.hp, 0) / Math.max(1, list.reduce((s, e) => s + e.maxHp, 0));
    const w = Math.max(90, gfx.font.measure(text) + 10);
    const x = VIEW_W - w - 4, y = VIEW_H - 22;
    ctx.fillStyle = 'rgba(4,6,10,0.62)';
    ctx.fillRect(x, y, w, 18);
    gfx.font.draw(ctx, text, x + 5, y + 2, { color: c.text });
    gfx.ui.bar(ctx, x + 5, y + 12, w - 10, 4, hp, hp > 0.6 ? c.green : hp > 0.3 ? c.yellow : c.red, { segment: 0 });
  }
}
