// C&C1-style sidebar: rolling credits counter, radar minimap, repair/sell/menu tools,
// vertical power meter and two scrollable build columns (structures | units).
// User intents are reported through the `actions` interface supplied by the scene.

import { SIDEBAR_X, SIDEBAR_W, SIDEBAR } from './layout.js';
import { BuildColumn } from './BuildColumn.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { formatNumber } from '../common/frames.js';
import { ICON_W } from '../../gfx/index.js';
import { SCREEN_H } from '../../data/constants.js';
import { BLOCKED_BY, CATEGORY } from '../../data/protocol.js';

/** German tooltip line for why an item cannot be queued right now. */
function blockedText(o) {
  if (o.blockedBy === BLOCKED_BY.PREREQUISITES) return `Benötigt: ${o.missing.map((t) => BUILDINGS[t]?.name || t).join(', ')}`;
  if (o.blockedBy === BLOCKED_BY.QUEUE_FULL) return 'Bauschleife voll';
  if (o.blockedBy === BLOCKED_BY.STRUCTURE_IN_PROGRESS && o.queued === 0) return 'Ein anderes Gebäude ist in Arbeit';
  return null;
}

const PING_TIME = 4;

/**
 * @typedef {object} SidebarActions
 * @property {(item:string) => void} build
 * @property {(item:string) => void} cancel
 * @property {(item:string) => void} place
 * @property {(tool:'sell'|'repair') => void} tool
 * @property {() => string} activeTool  current mode name
 * @property {() => void} menu
 * @property {(tx:number, ty:number) => void} centerOn
 */

export class Sidebar {
  /**
   * @param {{gfx:object, audio:object, world:object, renderer:object, player:number,
   *          camera:object, actions:SidebarActions}} deps
   */
  constructor({ gfx, audio, world, renderer, player, camera, actions }) {
    Object.assign(this, { gfx, audio, world, renderer, player, camera, actions });
    this.shownCredits = world.players[player].credits;
    this.pings = [];
    this.hoverOption = null;
    this._radarDrag = false;
    this.time = 0;
    const g = SIDEBAR.grid;
    const colRect = (i) => ({ x: g.x + i * (g.colW + g.gap), y: g.y, rowH: g.rowH, rows: g.rows });
    this.columns = [
      new BuildColumn(colRect(0), (o) => o.category === CATEGORY.STRUCTURE, 'GEBÄUDE'),
      new BuildColumn(colRect(1), (o) => o.category !== CATEGORY.STRUCTURE, 'EINHEITEN'),
    ];
    this.widgets = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
    this._buildButtons();
  }

  _buildButtons() {
    const { gfx, actions } = this;
    const y = SIDEBAR.buttons.y, h = SIDEBAR.buttons.h;
    const icon = (kind) => (ctx, cx, cy) => gfx.ui.cursor(ctx, kind, cx - 1, cy - 1, 0);
    this.widgets.add(new Button({ x: SIDEBAR_X + 4, y, w: 44, h, label: '', icon: icon('repair'), tooltip: 'Reparieren', active: () => actions.activeTool() === 'repair', onClick: () => actions.tool('repair') }));
    this.widgets.add(new Button({ x: SIDEBAR_X + 50, y, w: 44, h, label: '', icon: icon('sell'), tooltip: 'Verkaufen', active: () => actions.activeTool() === 'sell', onClick: () => actions.tool('sell') }));
    this.widgets.add(new Button({ x: SIDEBAR_X + 96, y, w: 44, h, label: 'Menü', tooltip: 'Spielmenü (Esc)', onClick: () => actions.menu() }));
    const s = SIDEBAR.scroll;
    for (const col of this.columns) {
      const x = col.rect.x;
      this.widgets.add(new Button({ x, y: s.y, w: 31, h: s.h, label: '', icon: arrowIcon(gfx, -1), enabled: () => col.offset > 0, onClick: () => col.scroll(-1) }));
      this.widgets.add(new Button({ x: x + 33, y: s.y, w: 31, h: s.h, label: '', icon: arrowIcon(gfx, 1), enabled: () => col.offset < col.maxOffset, onClick: () => col.scroll(1) }));
    }
  }

  get radarOn() { return !!this.world.players[this.player].hasRadar; }

  /** Flash an alert on the radar (tile coords). */
  ping(x, y) {
    this.pings.push({ x, y, t: PING_TIME });
  }

  update(dt) {
    this.time += dt;
    this.widgets.update(dt);
    const target = this.world.players[this.player].credits;
    const diff = target - this.shownCredits;
    if (Math.abs(diff) < 1) this.shownCredits = target;
    else this.shownCredits += Math.sign(diff) * Math.min(Math.abs(diff), Math.max(30, Math.abs(diff) * 3) * dt);
    for (const p of this.pings) p.t -= dt;
    this.pings = this.pings.filter((p) => p.t > 0);
    const options = this.world.buildOptions(this.player);
    for (const col of this.columns) col.setOptions(options);
    if (this.hoverOption) this.hoverOption = options.find((o) => o.item === this.hoverOption.item) || null;
  }

  /** Whether a screen point belongs to the sidebar. */
  contains(x) { return x >= SIDEBAR_X; }

  // ---------------------------------------------------------------- input

  handle(ev) {
    if (ev.kind === 'pointermove' && this._radarDrag) { this._radarScroll(ev.x, ev.y); return true; }
    if (ev.kind === 'pointerup' && this._radarDrag && ev.button === 0) { this._radarDrag = false; return true; }
    if (!this.contains(ev.x) && ev.kind !== 'keydown') {
      if (ev.kind === 'pointermove') { this.hoverOption = null; this.widgets.handle(ev); }
      return false;
    }
    if (this.widgets.handle(ev)) { if (ev.kind === 'pointermove') this.hoverOption = null; return true; }
    switch (ev.kind) {
      case 'pointermove':
        this.hoverOption = this._optionAt(ev.x, ev.y);
        return true;
      case 'pointerdown': {
        if (this._inRadar(ev.x, ev.y)) {
          if (ev.button === 0 && this.radarOn) { this._radarDrag = true; this._radarScroll(ev.x, ev.y); }
          return true;
        }
        const o = this._optionAt(ev.x, ev.y);
        if (o) this._clickOption(o, ev.button);
        return true;
      }
      case 'wheel': {
        const col = this.columns.find((c) => ev.x >= c.rect.x && ev.x < c.rect.x + ICON_W);
        if (col && col.scroll(ev.deltaY)) this.audio.uiHover();
        return true;
      }
      default:
        return ev.kind !== 'keydown';
    }
  }

  _clickOption(o, button) {
    const { actions, audio } = this;
    if (button === 2) {
      if (o.queued > 0) { actions.cancel(o.item); audio.voice.say('cancelled'); }
      return;
    }
    if (button !== 0) return;
    if (!o.prerequisitesMet) { audio.uiError(); return; }
    if (o.ready) { audio.uiClick(); actions.place(o.item); return; }
    if (!o.canQueue) { audio.uiError(); return; }
    audio.uiClick();
    actions.build(o.item);
  }

  _optionAt(x, y) {
    for (const col of this.columns) {
      const o = col.hit(x, y);
      if (o) return o;
    }
    return null;
  }

  _inRadar(x, y) {
    const r = SIDEBAR.radar;
    return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  }

  _radarScroll(x, y) {
    const t = this.renderer.minimapToTile(x, y, SIDEBAR.radar);
    if (t) this.actions.centerOn(t.x, t.y);
  }

  cursor() {
    return 'default';
  }

  // ---------------------------------------------------------------- drawing

  draw(ctx) {
    const { gfx } = this;
    const c = gfx.palette;
    const p = this.world.players[this.player];
    gfx.ui.panel(ctx, SIDEBAR_X, 0, SIDEBAR_W, SCREEN_H, 'plate');

    // credits
    const hd = SIDEBAR.header;
    gfx.ui.panel(ctx, hd.x + 3, hd.y + 2, hd.w - 6, hd.h - 3, 'screen');
    gfx.font.draw(ctx, 'CR', hd.x + 8, hd.y + 6, { color: c.amberDim });
    const full = p.storage > 0 && p.credits >= p.storage - 1;
    gfx.font.draw(ctx, formatNumber(this.shownCredits), hd.x + hd.w - 8, hd.y + 6, { color: full && Math.floor(this.time * 2) % 2 ? c.red : c.amber, align: 'right' });

    // radar
    const r = SIDEBAR.radar;
    gfx.ui.panel(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 'inset');
    this.renderer.drawMinimap(ctx, r, { player: this.player, viewPixels: this.camera.viewPixels, radarOn: this.radarOn });
    if (this.radarOn) this._drawPings(ctx);
    else {
      ctx.fillStyle = 'rgba(4,6,10,0.6)';
      ctx.fillRect(r.x + 18, r.y + r.h / 2 - 8, r.w - 36, 15);
      gfx.font.draw(ctx, 'RADAR OFFLINE', r.x + r.w / 2, r.y + r.h / 2 - 4, { color: Math.floor(this.time * 1.5) % 2 ? c.red : c.redDim, align: 'center' });
    }

    this._drawPower(ctx, p);
    for (const col of this.columns) col.draw(ctx, gfx, { color: p.color, time: this.time, hover: this.hoverOption });
    this.widgets.draw(ctx, gfx);

    // footer
    const f = SIDEBAR.footer;
    gfx.ui.panel(ctx, SIDEBAR_X + 3, f.y, SIDEBAR_W - 6, f.h - 3, 'inset');
    const deficit = p.powerUsed > p.powerProduced;
    gfx.font.draw(ctx, `ENERGIE ${p.powerUsed}/${p.powerProduced}`, SIDEBAR_X + 8, f.y + 5, { color: deficit ? c.red : c.green });
  }

  _drawPower(ctx, p) {
    const { gfx } = this;
    const c = gfx.palette;
    const pw = SIDEBAR.power;
    const scale = Math.max(100, p.powerProduced, p.powerUsed) * 1.15;
    const deficit = p.powerUsed > p.powerProduced;
    const color = deficit ? (Math.floor(this.time * 3) % 2 ? c.red : c.redDim) : p.powerUsed > p.powerProduced * 0.85 ? c.yellow : c.green;
    gfx.ui.vbar(ctx, pw.x, pw.y, pw.w, pw.h, p.powerProduced / scale, color, p.powerUsed / scale);
  }

  _drawPings(ctx) {
    const r = SIDEBAR.radar;
    const map = this.world.map;
    const scale = Math.min(r.w / map.w, r.h / map.h);
    const ox = r.x + Math.floor((r.w - Math.floor(map.w * scale)) / 2);
    const oy = r.y + Math.floor((r.h - Math.floor(map.h * scale)) / 2);
    for (const pg of this.pings) {
      if (Math.floor(pg.t * 4) % 2 === 0) continue;
      const rad = 2 + Math.round((PING_TIME - pg.t) * 2) % 6;
      const x = Math.round(ox + pg.x * scale), y = Math.round(oy + pg.y * scale);
      ctx.strokeStyle = '#ec4a38';
      ctx.strokeRect(x - rad + 0.5, y - rad + 0.5, rad * 2, rad * 2);
    }
  }

  /** Tooltip for the hovered build option (drawn over the map, left of the sidebar). */
  drawTooltip(ctx) {
    const o = this.hoverOption;
    if (!o) {
      const tip = this.widgets.tooltip;
      if (tip && this.widgets.hover) this._tooltipBox(ctx, this.widgets.hover.y, [tip], []);
      return;
    }
    const col = this.columns.find((cl) => cl.options.includes(o));
    const rect = col && col.rectOf(o);
    if (!rect) return;
    const def = UNITS[o.item] || BUILDINGS[o.item];
    const lines = [`${o.name}  ·  ${o.cost} CR`];
    const extra = [];
    if (def.desc) extra.push({ text: def.desc, color: this.gfx.palette.text });
    const blocked = blockedText(o);
    if (blocked) extra.push({ text: blocked, color: this.gfx.palette.red });
    if (BUILDINGS[o.item] && BUILDINGS[o.item].power) {
      const pw = BUILDINGS[o.item].power;
      extra.push({ text: pw > 0 ? `Energie +${pw}` : `Energiebedarf ${-pw}`, color: pw > 0 ? this.gfx.palette.green : this.gfx.palette.amberDim });
    }
    extra.push({ text: o.ready ? 'Linksklick: platzieren' : 'Linksklick: bauen  ·  Rechtsklick: abbrechen', color: this.gfx.palette.grey });
    this._tooltipBox(ctx, rect.y, lines, extra);
  }

  _tooltipBox(ctx, y, titleLines, extra) {
    const { gfx } = this;
    const c = gfx.palette;
    const w = 176;
    const wrapped = extra.map((e) => ({ lines: gfx.font.wrap(e.text, w - 12), color: e.color }));
    const h = 8 + titleLines.length * 11 + wrapped.reduce((n, e) => n + e.lines.length * 10, 0) + 4;
    const x = SIDEBAR_X - w - 4;
    const ty = Math.max(4, Math.min(SCREEN_H - h - 4, y));
    gfx.ui.panel(ctx, x, ty, w, h, 'dark');
    let yy = ty + 5;
    for (const l of titleLines) { gfx.font.draw(ctx, l, x + 6, yy, { color: c.amber }); yy += 11; }
    for (const e of wrapped) for (const l of e.lines) { gfx.font.draw(ctx, l, x + 6, yy, { color: e.color }); yy += 10; }
  }
}

/** Painter for a small up/down chevron inside a button. */
function arrowIcon(gfx, dir) {
  return (ctx, cx, cy, state) => {
    ctx.fillStyle = state === 'disabled' ? gfx.palette.grey : gfx.palette.amber;
    for (let i = 0; i < 4; i++) {
      const y = dir < 0 ? cy - 2 + i : cy + 1 - i;
      ctx.fillRect(cx - i, y, i * 2 + 1, 1);
    }
  };
}
