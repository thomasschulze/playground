// Radar minimap: terrain colours, crystals, structures and units as team pixels,
// shroud, the camera rectangle and animated static when the radar is offline.

import { TILE } from '../../data/constants.js';
import { createCanvas, context2d, packHex } from '../core/canvas.js';
import { TEAM_RAMPS, CRYSTAL_RAMPS } from '../palette.js';

const REFRESH = 0.25;

export class Minimap {
  /** @param {object} world sim read-model @param {Uint32Array} baseColors per-tile terrain colours */
  constructor(world, baseColors, crystalKey) {
    this.world = world;
    this.base = baseColors;
    const map = world.map;
    this.canvas = createCanvas(map.w, map.h);
    this.ctx = context2d(this.canvas);
    this.img = this.ctx.createImageData(map.w, map.h);
    this.px = new Uint32Array(this.img.data.buffer);
    this.crystal = packHex((CRYSTAL_RAMPS[crystalKey] || CRYSTAL_RAMPS.cyan)[4]);
    this.teamPx = {};
    for (const [k, r] of Object.entries(TEAM_RAMPS)) this.teamPx[k] = [packHex(r[3]), packHex(r[5])];
    this.neutralPx = packHex('#d8c8a0');
    this._t = REFRESH;
    this._noise = null;
    this._seed = 7;
  }

  _teamOf(owner) {
    const p = this.world.players && this.world.players[owner];
    return this.teamPx[(p && p.color) || 'yellow'] || this.teamPx.yellow;
  }

  refresh(player) {
    const { map, players, units = [], buildings = [] } = this.world;
    const fog = players && players[player] && players[player].fog;
    const n = map.w * map.h;
    for (let i = 0; i < n; i++) {
      if (fog && !fog.explored[i]) { this.px[i] = 0xff000000; continue; }
      let c = this.base[i];
      if (map.resource[i] > 0) c = this.crystal;
      if (fog && !fog.visible[i]) c = ((c >>> 1) & 0x007f7f7f) | 0xff000000;
      this.px[i] = c;
    }
    const allied = (o) => o === player || (players && players[o] && players[player] && players[o].team === players[player].team);
    for (const b of buildings) {
      const vis = allied(b.owner) || (fog && fog.explored[b.ty * map.w + b.tx]);
      if (!vis) continue;
      const col = this._teamOf(b.owner)[0];
      for (let y = b.ty; y < b.ty + b.h; y++) for (let x = b.tx; x < b.tx + b.w; x++) this.px[y * map.w + x] = col;
    }
    for (const u of units) {
      const tx = Math.floor(u.x), ty = Math.floor(u.y);
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      if (!allied(u.owner) && (!fog || !fog.visible[i] || u.submerged)) continue;
      this.px[i] = u.owner < 0 ? this.neutralPx : this._teamOf(u.owner)[1];
    }
    this.ctx.putImageData(this.img, 0, 0);
  }

  update(dt) {
    this._t += dt;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} rect screen rectangle of the minimap
   * @param {{player?:number, viewPixels?:{x:number,y:number,w:number,h:number}, radarOn?:boolean}} [opts]
   *        viewPixels = camera rectangle in world pixels (drawn as a frame)
   */
  draw(ctx, rect, opts = {}) {
    const { x, y, w, h } = rect;
    const player = opts.player ?? 0;
    if (opts.radarOn === false) {
      this._drawStatic(ctx, x, y, w, h);
      return;
    }
    if (this._t >= REFRESH) {
      this.refresh(player);
      this._t = 0;
    }
    const { ox, oy, dw, dh, scale } = this.layoutFor({ x, y, w, h });
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, ox, oy, dw, dh);
    if (opts.viewPixels) {
      const v = opts.viewPixels;
      const rx = ox + Math.round((v.x / TILE) * scale), ry = oy + Math.round((v.y / TILE) * scale);
      const rw = Math.max(2, Math.round((v.w / TILE) * scale)), rh = Math.max(2, Math.round((v.h / TILE) * scale));
      ctx.strokeStyle = '#f2f4f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    }
  }

  /** Where the map image sits inside a minimap rectangle (pure; same maths as draw). */
  layoutFor(rect) {
    const map = this.world.map;
    const scale = Math.min(rect.w / map.w, rect.h / map.h);
    const dw = Math.floor(map.w * scale), dh = Math.floor(map.h * scale);
    return { ox: rect.x + Math.floor((rect.w - dw) / 2), oy: rect.y + Math.floor((rect.h - dh) / 2), dw, dh, scale };
  }

  /**
   * Convert a screen point to tile coordinates for a minimap drawn into `rect`, or null
   * when the point is outside the map image.
   * @param {{x:number,y:number,w:number,h:number}} rect the rectangle passed to draw()
   */
  toTile(sx, sy, rect) {
    const l = this.layoutFor(rect);
    const tx = (sx - l.ox) / l.scale, ty = (sy - l.oy) / l.scale;
    if (tx < 0 || ty < 0 || tx >= this.world.map.w || ty >= this.world.map.h) return null;
    return { x: tx, y: ty };
  }

  _drawStatic(ctx, x, y, w, h) {
    const sw = Math.ceil(w / 2), sh = Math.ceil(h / 2);
    if (!this._noise || this._noise.width !== sw) {
      this._noise = createCanvas(sw, sh);
      this._nctx = context2d(this._noise);
      this._nimg = this._nctx.createImageData(sw, sh);
    }
    const px = new Uint32Array(this._nimg.data.buffer);
    for (let i = 0; i < px.length; i++) {
      this._seed = (this._seed * 1103515245 + 12345) >>> 0;
      const v = (this._seed >>> 24) & 0x3f;
      const row = ((i / sw) | 0) % 3 === 0 ? 10 : 0;
      const g = Math.min(255, v + row + 8);
      px[i] = (255 << 24) | ((g + 10) << 16) | ((g + 6) << 8) | g;
    }
    this._nctx.putImageData(this._nimg, 0, 0);
    ctx.drawImage(this._noise, x, y, sw * 2, sh * 2);
  }
}
