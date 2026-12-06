// Draws a simulation read-model: terrain, liquids, crystals, structures, units,
// projectiles, aircraft, particles, fog, selection and placement overlays.
// Never mutates the world; spawns cosmetic particles from sim events and unit state.

import { TILE } from '../../data/constants.js';
import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { Terrain } from '../../data/terrain.js';
import { BIOME_PALETTES, RAMPS, UI_COLORS } from '../palette.js';
import { hash2 } from '../core/noise.js';
import { facingIndex } from '../sprites/voxel.js';
import { SQUAD_OFFSETS } from '../sprites/infantryModels.js';
import { LiquidAnimator } from '../terrain/LiquidAnimator.js';
import { EffectsSystem, drawMuzzle } from '../effects/EffectsSystem.js';
import { EventEffects } from '../effects/EventEffects.js';
import { AmbientEmitters } from '../effects/AmbientEmitters.js';
import { altitudePx } from '../core/projection.js';
import { FogRenderer } from './FogRenderer.js';
import { Minimap } from './Minimap.js';
import { unitVisual, structureVisual } from './unitVisuals.js';

const T = TILE;

function clampView(view, map) {
  const W = map.w * T, H = map.h * T;
  const w = Math.min(view.w, W), h = Math.min(view.h, H);
  return { x: Math.max(0, Math.min(W - w, view.x)), y: Math.max(0, Math.min(H - h, view.y)), w, h };
}

export class WorldRenderer {
  /**
   * @param {object} world sim read-model
   * @param {{ sprites: SpriteBank, terrainRenderer: TerrainRenderer, font: PixelFont }} deps
   */
  constructor(world, deps) {
    this.world = world;
    this.sprites = deps.sprites;
    this.font = deps.font;
    const terrain = deps.terrainRenderer.render(world.map);
    this.terrain = terrain;
    this.terrainCtx = terrain.canvas.getContext('2d');
    this.crystalKey = terrain.crystalKey;
    const pal = BIOME_PALETTES[terrain.biomeKey];
    this.sprites.registerRamp('dust', pal.ground.slice(1, 7));
    this.liquid = terrain.liquidMask ? new LiquidAnimator(terrain.liquidKind, terrain.liquidMask) : null;
    this.fog = new FogRenderer(world.map);
    this.minimap = new Minimap(world, terrain.minimap, this.crystalKey);
    const map = world.map;
    this.effects = new EffectsSystem(this.sprites, this.font, {
      decalCtx: this.terrainCtx,
      canDecal: (px, py) => {
        const tx = Math.floor(px / T), ty = Math.floor(py / T);
        if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return false;
        return map.terrain[ty * map.w + tx] !== Terrain.LIQUID;
      },
    });
    this.eventEffects = new EventEffects(this.effects, world);
    this.ambient = new AmbientEmitters({
      fx: this.effects,
      world,
      buildingSprite: (b) => this.sprites.building(b.type, this._team(b.owner), { crystal: this.crystalKey }),
    });
    this.time = 0;
    this._wallKey = new Map();
    this._wallTick = -1;
  }

  // ------------------------------------------------------------ effects

  /** Spawn cosmetic effects for a sim event (CONTRACT §3). */
  handleEvent(ev) {
    this.eventEffects.handle(ev);
  }

  /** Advance particles, delayed effects, ambient emitters and the minimap refresh. */
  update(dt) {
    this.time += dt;
    this.minimap.update(dt);
    this.eventEffects.update(dt);
    this.ambient.update(dt);
    this.effects.update(dt);
  }

  // ------------------------------------------------------------ helpers

  _team(owner) {
    const p = this.world.players && this.world.players[owner];
    return (p && p.color) || 'yellow';
  }

  _allied(owner, player) {
    if (owner === player) return true;
    const ps = this.world.players;
    return !!(ps && ps[owner] && ps[player] && ps[owner].team === ps[player].team && ps[owner].team !== undefined);
  }

  _wallMask(b) {
    const w = this.world;
    if (this._wallTick !== w.tick) {
      this._wallKey.clear();
      for (const o of w.buildings || []) if (BUILDINGS[o.type] && BUILDINGS[o.type].wall) this._wallKey.set(o.ty * w.map.w + o.tx, o.owner);
      this._wallTick = w.tick;
    }
    const at = (x, y) => this._wallKey.get(y * w.map.w + x) === b.owner;
    return (at(b.tx, b.ty - 1) ? 1 : 0) | (at(b.tx + 1, b.ty) ? 2 : 0) | (at(b.tx, b.ty + 1) ? 4 : 0) | (at(b.tx - 1, b.ty) ? 8 : 0);
  }

  // ------------------------------------------------------------ main draw

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {import('../../data/readModel.js').ScreenRect} viewPixels camera rect in world PIXELS (drawn at ctx origin)
   * @param {{player?:number, selection?:Set<number>, hoverId?:number|null,
   *          placement?:{item:string, tx:number, ty:number, valid:boolean, cells?:boolean[], player?:number}|null,
   *          showHealthAll?:boolean, time?:number}} [opts]
   */
  draw(ctx, viewPixels, opts = {}) {
    const w = this.world;
    const map = w.map;
    const view = clampView(viewPixels, map);
    const player = opts.player ?? 0;
    const selection = opts.selection || new Set();
    const time = opts.time ?? this.time;
    const vx = Math.round(view.x), vy = Math.round(view.y);
    const pl = w.players && w.players[player];
    const fog = pl && pl.fog;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.terrain.canvas, vx, vy, view.w, view.h, 0, 0, view.w, view.h);
    if (this.liquid) this.liquid.draw(ctx, { x: vx, y: vy, w: view.w, h: view.h }, time);
    this._drawCrystals(ctx, vx, vy, view, time);

    const visibleTile = (tx, ty) => !fog || fog.visible[ty * map.w + tx] === 1;
    const exploredTile = (tx, ty) => !fog || fog.explored[ty * map.w + tx] === 1;

    // y-sorted ground layer
    const items = [];
    for (const b of w.buildings || []) {
      if (b.tx * T > vx + view.w + 8 || (b.tx + b.w) * T < vx - 8 || b.ty * T > vy + view.h + 70 || (b.ty + b.h) * T < vy - 8) continue;
      if (!this._allied(b.owner, player) && !exploredTile(Math.min(map.w - 1, b.tx + (b.w >> 1)), Math.min(map.h - 1, b.ty + (b.h >> 1)))) continue;
      const def = BUILDINGS[b.type] || {};
      items.push({ y: def.walkable ? b.ty * T : (b.ty + b.h) * T - 1, b });
    }
    const air = [];
    for (const u of w.units || []) {
      const sx = u.x * T - vx, sy = u.y * T - vy;
      if (sx < -60 || sy < -90 || sx > view.w + 60 || sy > view.h + 60) continue;
      const tx = Math.max(0, Math.min(map.w - 1, Math.floor(u.x))), ty = Math.max(0, Math.min(map.h - 1, Math.floor(u.y)));
      if (!this._allied(u.owner, player) && !visibleTile(tx, ty)) continue;
      if ((u.z || 0) > 0.05 || unitVisual(u.type).flying) air.push(u);
      else items.push({ y: u.y * T, u });
    }
    items.sort((a, c) => a.y - c.y);
    for (const it of items) {
      if (it.b) this._drawBuilding(ctx, it.b, vx, vy, time);
      else this._drawGroundUnit(ctx, it.u, vx, vy, time);
    }

    this._drawProjectiles(ctx, vx, vy, view);
    air.sort((a, c) => a.y - c.y);
    for (const u of air) this._drawAirShadow(ctx, u, vx, vy);
    for (const u of air) this._drawAirUnit(ctx, u, vx, vy, time);

    this.effects.draw(ctx, { x: vx, y: vy, w: view.w, h: view.h }, player);
    this.fog.draw(ctx, { x: vx, y: vy, w: view.w, h: view.h }, fog);

    // overlays
    for (const it of items) {
      const e = it.b || it.u;
      const sel = selection.has(e.id);
      const hover = opts.hoverId === e.id;
      if (!sel && !hover && !opts.showHealthAll) continue;
      if (it.b) this._drawBuildingOverlay(ctx, it.b, vx, vy, sel);
      else this._drawUnitOverlay(ctx, it.u, vx, vy, sel);
    }
    for (const u of air) {
      if (selection.has(u.id) || opts.hoverId === u.id || opts.showHealthAll) this._drawUnitOverlay(ctx, u, vx, vy, selection.has(u.id));
    }
    if (opts.placement) this._drawPlacement(ctx, opts.placement, vx, vy, time);
  }

  // ------------------------------------------------------------ layers

  _drawCrystals(ctx, vx, vy, view, time) {
    const map = this.world.map;
    const tx0 = Math.max(0, Math.floor(vx / T) - 1), ty0 = Math.max(0, Math.floor(vy / T) - 1);
    const tx1 = Math.min(map.w - 1, Math.floor((vx + view.w) / T) + 1), ty1 = Math.min(map.h - 1, Math.floor((vy + view.h) / T) + 1);
    const key = this.crystalKey;
    const sparkle = RAMPS.energy;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const amt = map.resource[ty * map.w + tx];
        if (!amt) continue;
        const level = amt > 650 ? 3 : amt > 280 ? 2 : 1;
        const hv = hash2(tx, ty, 31);
        const spr = this.sprites.crystal(key, level, Math.floor(hv * 4));
        const x = tx * T - vx, y = ty * T - vy;
        spr.draw(ctx, x, y);
        const ph = (time * 0.6 + hv * 7) % 1;
        if (ph < 0.08) {
          const tips = spr.meta.tips;
          const tip = tips[Math.floor(hv * 13) % tips.length];
          const sx = x + tip[0] - spr.ox, sy = y + tip[1] - spr.oy;
          ctx.fillStyle = sparkle[6];
          ctx.fillRect(sx, sy - 2, 1, 5);
          ctx.fillRect(sx - 2, sy, 5, 1);
          ctx.fillStyle = sparkle[5];
          ctx.fillRect(sx - 1, sy - 1, 3, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 1, 1);
        }
      }
    }
    for (const s of map.springs || []) {
      const x = s.x * T - vx, y = s.y * T - vy;
      if (x < -30 || y < -30 || x > view.w + 30 || y > view.h + 30) continue;
      const spr = this.sprites.spring(key);
      spr.draw(ctx, Math.floor(x), Math.floor(y));
      if (Math.sin(time * 3 + s.x) > 0.6) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.floor(x) + 12, Math.floor(y) + 4, 1, 1);
      }
    }
  }

  _drawBuilding(ctx, b, vx, vy, time) {
    const def = BUILDINGS[b.type] || {};
    const team = this._team(b.owner);
    const x = b.tx * T - vx, y = b.ty * T - vy;
    const ratio = b.hp / (b.maxHp || 1);
    const damaged = ratio < 0.5;
    const powered = b.powered !== false;
    let spr;
    if (def.wall) spr = this.sprites.wall(team, this._wallMask(b), damaged);
    else spr = this.sprites.building(b.type, team, { damaged, powered, crystal: this.crystalKey });
    if (!spr) return;
    const progress = b.buildProgress ?? 1;
    if (progress < 1) {
      this._drawConstruction(ctx, spr, x, y, b, progress, time);
      return;
    }
    spr.draw(ctx, x, y);
    const meta = spr.meta || {};
    const anchors = meta.anchors || {};
    if (anchors.head) {
      const a = anchors.head[0];
      const hx = x + a.x - spr.ox, hy = y + a.y - spr.oy;
      const f = facingIndex(b.turretFacing ?? Math.PI * 0.75, 16);
      this.sprites.head(b.type, team, f).draw(ctx, hx, hy);
      if (b.fireFlash > 0) {
        const ang = b.turretFacing ?? 0, L = structureVisual(b.type).barrel;
        drawMuzzle(ctx, Math.round(hx + Math.cos(ang) * L), Math.round(hy + Math.sin(ang) * L - 2), ang, 2);
      }
    }
    if (anchors.dish) {
      const a = anchors.dish[0];
      const f = powered ? Math.floor(time * 5) % 16 : 4;
      this.sprites.head('radar', team, f).draw(ctx, x + a.x - spr.ox, y + a.y - spr.oy);
    }
    if (powered && meta.lights) {
      for (const l of meta.lights) {
        if (Math.sin((time * l.rate + l.phase) * Math.PI * 2) <= 0) continue;
        const lx = x + l.x - spr.ox, ly = y + l.y - spr.oy;
        ctx.fillStyle = l.color;
        ctx.fillRect(lx, ly, 1, 1);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(lx - 1, ly, 3, 1);
        ctx.fillRect(lx, ly - 1, 1, 3);
        ctx.globalAlpha = 1;
      }
    }
    const glow = structureVisual(b.type).glow;
    if (glow && powered && anchors.glow) {
      const a = anchors.glow[0];
      if (Math.sin(time * 4) > 0) {
        ctx.fillStyle = glow;
        ctx.fillRect(x + a.x - spr.ox - 1, y + a.y - spr.oy - 1, 3, 3);
      }
    }
    if (b.repairing && Math.floor(time * 3) % 2 === 0) this._drawWrench(ctx, x + b.w * T / 2, y - 6);
  }

  _drawConstruction(ctx, spr, x, y, b, progress, time) {
    const cw = spr.canvas.width, ch = spr.canvas.height;
    const vis = Math.max(1, Math.floor(ch * progress));
    const sx = x - spr.ox, sy = y - spr.oy;
    ctx.drawImage(spr.canvas, 0, ch - vis, cw, vis, sx, sy + ch - vis, cw, vis);
    const lineY = sy + ch - vis;
    ctx.fillStyle = '#fff2b0';
    for (let i = 0; i < cw; i += 2) if ((i + Math.floor(time * 30)) % 6 < 3) ctx.fillRect(sx + i, lineY, 1, 1);
    // scaffold frame
    const fx = x, fy = y, fw = b.w * T, fh = b.h * T;
    ctx.fillStyle = '#f2d24e';
    for (let i = 0; i < fw; i += 4) { ctx.fillRect(fx + i, fy, 2, 1); ctx.fillRect(fx + i, fy + fh - 1, 2, 1); }
    for (let i = 0; i < fh; i += 4) { ctx.fillRect(fx, fy + i, 1, 2); ctx.fillRect(fx + fw - 1, fy + i, 1, 2); }
    if (Math.floor(time * 12) % 3 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx + Math.floor(hash2(b.id, Math.floor(time * 12), 1) * cw), lineY - 1, 2, 2);
    }
  }

  _drawWrench(ctx, cx, cy) {
    ctx.fillStyle = '#0a0b10';
    ctx.fillRect(cx - 4, cy - 4, 9, 9);
    ctx.fillStyle = '#6ee26a';
    ctx.fillRect(cx - 3, cy - 3, 7, 7);
    ctx.fillStyle = '#0a0b10';
    ctx.fillRect(cx - 1, cy - 2, 3, 5);
    ctx.fillRect(cx - 2, cy - 1, 5, 3);
    ctx.fillStyle = '#d0ffc8';
    ctx.fillRect(cx, cy - 2, 1, 5);
    ctx.fillRect(cx - 2, cy, 5, 1);
  }

  _drawGroundUnit(ctx, u, vx, vy, time) {
    const def = UNITS[u.type] || {};
    const vis = unitVisual(u.type);
    const team = this._team(u.owner);
    const x = Math.round(u.x * T - vx), y = Math.round(u.y * T - vy);
    if (vis.drawer === 'beast') { this._drawBeast(ctx, u, x, y, time); return; }
    if (vis.drawer === 'infantry') { this._drawInfantry(ctx, u, def, team, x, y); return; }
    const f = facingIndex(u.facing || 0, 16);
    const frame = u.moving ? Math.floor((u.animTime || 0) * 9) % 3 : 0;
    const variant = vis.cargoGauge ? Math.min(3, Math.ceil((u.cargoFill || 0) * 3)) : 0;
    this.sprites.vehicle(u.type, team, f, frame, variant, this.crystalKey).draw(ctx, x, y);
    if (this.sprites.hasTurret(u.type)) {
      const lift = this.sprites.turretLift(u.type);
      const tf = facingIndex(u.turretFacing ?? u.facing ?? 0, 16);
      this.sprites.turret(u.type, team, tf).draw(ctx, x, y - lift);
      if (u.fireFlash > 0) {
        const a = u.turretFacing ?? u.facing, L = vis.barrel;
        drawMuzzle(ctx, Math.round(x + Math.cos(a) * L), Math.round(y + Math.sin(a) * L - lift - 1), a, 2);
      }
    } else if (u.fireFlash > 0 && def.weapon) {
      const a = u.facing, L = vis.barrel;
      drawMuzzle(ctx, Math.round(x + Math.cos(a) * L), Math.round(y + Math.sin(a) * L - 3), a, 1);
    }
  }

  _drawInfantry(ctx, u, def, team, x, y) {
    const count = Math.max(1, Math.min(3, u.squad ?? def.squad ?? 1));
    const offs = SQUAD_OFFSETS[count];
    const dir = facingIndex(u.facing || 0, 8);
    const firing = u.fireFlash > 0;
    for (let i = 0; i < offs.length; i++) {
      const [ox, oy] = offs[i];
      const frame = firing ? 4 : u.moving ? (Math.floor((u.animTime || 0) * 8) + i) % 4 : 5;
      this.sprites.infantry(u.type, team, dir, frame).draw(ctx, x + ox, y + oy + 2);
    }
  }

  _drawBeast(ctx, u, x, y, time) {
    if (u.submerged) {
      this.sprites.beastMound(Math.floor(time * 8) % 4).draw(ctx, x, y);
      return;
    }
    const c = Math.cos(u.facing || 0), s = Math.sin(u.facing || 0);
    const segs = [[-20, 6], [-14, 7], [-8, 9]];
    for (const [d, r] of segs) this.sprites.beastSegment(r).draw(ctx, Math.round(x + c * d), Math.round(y + s * d));
    const open = u.state === 'eat' ? 3 : Math.floor(time * 3) % 3;
    this.sprites.beastHead(open).draw(ctx, x, y);
  }

  _drawAirShadow(ctx, u, vx, vy) {
    const z = u.z || 0;
    const f = facingIndex(u.facing || 0, 16);
    const x = Math.round(u.x * T - vx + z * 8), y = Math.round(u.y * T - vy + z * 8);
    this.sprites.airShadow(u.type, f).draw(ctx, x, y);
  }

  _drawAirUnit(ctx, u, vx, vy, time) {
    const team = this._team(u.owner);
    const z = u.z || 0;
    const f = facingIndex(u.facing || 0, 16);
    const x = Math.round(u.x * T - vx), y = Math.round(u.y * T - vy - altitudePx(z));
    const frame = Math.floor(time * 12) % 2;
    this.sprites.vehicle(u.type, team, f, frame, 0, this.crystalKey).draw(ctx, x, y);
    if (u.fireFlash > 0) {
      const a = u.facing, L = unitVisual(u.type).barrel;
      drawMuzzle(ctx, Math.round(x + Math.cos(a) * L), Math.round(y + Math.sin(a) * L), a, 1);
    }
  }

  _drawProjectiles(ctx, vx, vy, view) {
    for (const p of this.world.projectiles || []) {
      const x = Math.round(p.x * T - vx), y = Math.round(p.y * T - vy);
      if (x < -20 || y < -40 || x > view.w + 20 || y > view.h + 20) continue;
      const lift = Math.round(altitudePx(p.z));
      if (lift > 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x - 1, y, 3, 1);
      }
      const f = facingIndex(p.angle || 0, 16);
      this.sprites.projectile(p.type, f).draw(ctx, x, y - lift);
    }
  }

  // ------------------------------------------------------------ overlays

  _drawUnitOverlay(ctx, u, vx, vy, selected) {
    const vis = unitVisual(u.type);
    const box = vis.box;
    const lift = altitudePx(u.z);
    const cx = Math.round(u.x * T - vx), cy = Math.round(u.y * T - vy - lift);
    const x0 = cx - (box.w >> 1), y0 = cy - box.top + 2;
    if (selected) drawBrackets(ctx, x0, y0, box.w, box.h, '#f2f4f0');
    drawHealthBar(ctx, cx - (box.w >> 1), y0 - 4, box.w, u.hp / (u.maxHp || 1));
    if (u.rank > 0) {
      ctx.fillStyle = '#f2dc4a';
      for (let i = 0; i < u.rank; i++) ctx.fillRect(x0 + box.w - 2 - i * 3, y0 + box.h - 2, 2, 2);
    }
    if (vis.cargoGauge && selected) {
      const w = box.w;
      ctx.fillStyle = '#0a0b10';
      ctx.fillRect(cx - (w >> 1), y0 + box.h + 1, w, 3);
      ctx.fillStyle = '#5fd6ea';
      ctx.fillRect(cx - (w >> 1) + 1, y0 + box.h + 2, Math.round((w - 2) * (u.cargoFill || 0)), 1);
    }
  }

  _drawBuildingOverlay(ctx, b, vx, vy, selected) {
    const x = b.tx * T - vx, y = b.ty * T - vy, w = b.w * T, h = b.h * T;
    const def = BUILDINGS[b.type] || {};
    const spr = def.wall ? null : this.sprites.building(b.type, this._team(b.owner), { crystal: this.crystalKey });
    const top = spr ? y - spr.oy + 4 : y - 8;
    if (selected) drawBrackets(ctx, x, top, w, y + h - top, '#f2f4f0');
    drawHealthBar(ctx, x + 2, top - 5, w - 4, b.hp / (b.maxHp || 1));
  }

  /** pl = { item, tx, ty, valid, cells?, player? } */
  _drawPlacement(ctx, pl, vx, vy, time) {
    const def = BUILDINGS[pl.item];
    if (!def) return;
    const [w, h] = def.size;
    const x = pl.tx * T - vx, y = pl.ty * T - vy;
    const team = this._team(pl.player ?? 0);
    const spr = def.wall ? this.sprites.wall(team, 0) : this.sprites.building(pl.item, team, { crystal: this.crystalKey });
    if (spr) {
      ctx.globalAlpha = 0.55;
      spr.draw(ctx, x, y);
      ctx.globalAlpha = 1;
    }
    const cells = pl.cells;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const ok = cells ? cells[j * w + i] : pl.valid;
      const cx = x + i * T, cy = y + j * T;
      ctx.fillStyle = ok ? 'rgba(80,240,90,0.28)' : 'rgba(240,60,40,0.38)';
      ctx.fillRect(cx + 1, cy + 1, T - 2, T - 2);
      ctx.fillStyle = ok ? '#6ee26a' : '#ec4a38';
      const blink = Math.floor(time * 4) % 2 === 0 || ok;
      if (!blink) continue;
      ctx.fillRect(cx, cy, 4, 1); ctx.fillRect(cx, cy, 1, 4);
      ctx.fillRect(cx + T - 4, cy, 4, 1); ctx.fillRect(cx + T - 1, cy, 1, 4);
      ctx.fillRect(cx, cy + T - 1, 4, 1); ctx.fillRect(cx, cy + T - 4, 1, 4);
      ctx.fillRect(cx + T - 4, cy + T - 1, 4, 1); ctx.fillRect(cx + T - 1, cy + T - 4, 1, 4);
    }
  }

  /**
   * Radar minimap (static noise when radar is off).
   * @param {CanvasRenderingContext2D} ctx
   * @param {import('../../data/readModel.js').ScreenRect} rect screen rectangle
   * @param {{player?:number, viewPixels?:import('../../data/readModel.js').ScreenRect, radarOn?:boolean}} [opts]
   */
  drawMinimap(ctx, rect, opts = {}) {
    this.minimap.draw(ctx, rect, opts);
  }

  /**
   * Screen point → tile coords (or null) for a minimap drawn into `rect`.
   * @param {{x:number,y:number,w:number,h:number}} rect same rectangle as drawMinimap
   */
  minimapToTile(sx, sy, rect) {
    return this.minimap.toTile(sx, sy, rect);
  }
}

export function drawBrackets(ctx, x, y, w, h, color) {
  const L = Math.min(5, Math.floor(Math.min(w, h) / 3));
  const seg = (sx, sy, dx, dy) => {
    ctx.fillStyle = '#0a0b10';
    ctx.fillRect(sx + 1, sy + 1, dx || 1, dy || 1);
    ctx.fillStyle = color;
    ctx.fillRect(sx, sy, dx || 1, dy || 1);
  };
  seg(x, y, L, 0); seg(x, y, 0, L);
  seg(x + w - L, y, L, 0); seg(x + w - 1, y, 0, L);
  seg(x, y + h - 1, L, 0); seg(x, y + h - L, 0, L);
  seg(x + w - L, y + h - 1, L, 0); seg(x + w - 1, y + h - L, 0, L);
}

export function drawHealthBar(ctx, x, y, w, ratio) {
  const r = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(x - 1, y - 1, w + 2, 4);
  ctx.fillStyle = '#2a1414';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = r > 0.6 ? UI_COLORS.green : r > 0.3 ? UI_COLORS.yellow : UI_COLORS.red;
  ctx.fillRect(x, y, Math.max(1, Math.round(w * r)), 2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, Math.max(1, Math.round(w * r)), 1);
  ctx.fillStyle = '#0a0b10';
  for (let i = 3; i < w; i += 4) ctx.fillRect(x + i, y, 1, 2);
}
