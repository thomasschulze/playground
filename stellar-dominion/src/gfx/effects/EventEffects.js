// Sim event → cosmetic effect mapping, as a handler table (like audio/director.js).
// Reads only the event payloads (CONTRACT §3) and the world read-model.
import { TILE } from '../../data/constants.js';
import { UNITS } from '../../data/units.js';
import { WEAPONS } from '../../data/weapons.js';
import { EVENT } from '../../data/protocol.js';
import { UI_COLORS } from '../palette.js';
import { hash2 } from '../core/noise.js';

const px = (v) => v * TILE;

/** @typedef {{fx: import('./EffectsSystem.js').EffectsSystem, world: object, later(delay:number, fn:Function):void}} EffectContext */

/** @type {Record<string, (c:EffectContext, ev:object) => void>} */
const HANDLERS = {
  [EVENT.WEAPON_FIRED]({ fx, world }, ev) {
    const x = px(ev.x), y = px(ev.y);
    const angle = Math.atan2(ev.targetY - ev.y, ev.targetX - ev.x);
    const weapon = WEAPONS[ev.weapon];
    if (!weapon) return;
    if (weapon.projectile === 'bullet') {
      const tick = world.tick | 0, src = ev.sourceId | 0;
      fx.tracer(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5 - 3,
        px(ev.targetX) + (hash2(src, tick, 1) - 0.5) * 6, px(ev.targetY) + (hash2(tick, src, 2) - 0.5) * 6 - 2,
        weapon.tracer || '#ffe070');
    } else if (weapon.projectile === 'missile') {
      fx.smoke(x, y, 3, 1.0);
    }
  },
  [EVENT.WEAPON_IMPACTED]({ fx }, ev) {
    const x = px(ev.x), y = px(ev.y);
    switch (ev.warhead) {
      case 'bullet': fx.sparks(x, y, 2); break;
      case 'plasma': fx.plasmaBurst(x, y); break;
      case 'he': fx.explosion(x, y, ev.splash > 0.8 ? 3 : 2); break;
      case 'rocket': fx.explosion(x, y, ev.splash > 0.6 ? 2 : 1); fx.smoke(x, y, 3, 1.2); break;
      default: fx.explosion(x, y, 1); fx.scorch(x, y, 3);
    }
  },
  [EVENT.EXPLODED]({ fx }, ev) {
    fx.explosion(px(ev.x), px(ev.y), Math.max(1, Math.min(4, ev.size | 0)));
  },
  [EVENT.UNIT_DIED]({ fx }, ev) {
    const def = UNITS[ev.entityType] || {};
    const x = px(ev.x), y = px(ev.y);
    if (def.move === 'foot') { fx.sparks(x, y, 4, '#b02020'); fx.dust(x, y); fx.scorch(x, y, 3); }
    else if (def.move === 'beast') fx.explosion(x, y, 3);
    else fx.explosion(x, y, def.armor === 'heavy' ? 3 : 2);
  },
  [EVENT.BUILDING_DESTROYED]({ fx, later }, ev) {
    const x = px(ev.tx), y = px(ev.ty), w = (ev.w || 1) * TILE, h = (ev.h || 1) * TILE;
    const n = Math.max(1, (ev.w || 1) * (ev.h || 1));
    const id = ev.id | 0;
    for (let i = 0; i < n + 1; i++) {
      const ex = x + hash2(i, id, 4) * w, ey = y + hash2(id, i, 5) * h;
      later(i * 0.12, () => fx.explosion(ex, ey, n >= 6 ? 3 : 2));
    }
    later(0.1 + n * 0.08, () => fx.explosion(x + w / 2, y + h / 2, n >= 6 ? 4 : 3));
    for (let i = 0; i < n * 2; i++) fx.smoke(x + hash2(i, 3, id) * w, y + hash2(i, 4, id) * h, 5, 3.0);
    fx.rubble(x, y, w, h);
  },
  [EVENT.BUILDING_PLACED]({ fx }, ev) {
    const w = ev.w || 1, h = ev.h || 1;
    for (let i = 0; i < w * h * 2; i++) fx.dust(px(ev.tx) + hash2(i, 1, 2) * w * TILE, px(ev.ty) + h * TILE - 2, 'dust', 3);
  },
  [EVENT.HARVEST_UNLOADED]({ fx }, ev) {
    fx.text(px(ev.x), px(ev.y) - 10, '+' + Math.round(ev.amount), UI_COLORS.green, ev.owner);
  },
  [EVENT.DEPLOYED]({ fx }, ev) {
    fx.ring(px(ev.x), px(ev.y), 30, '#f2dc4a');
    for (let i = 0; i < 10; i++) fx.dust(px(ev.x) + (hash2(i, 9, 9) - 0.5) * 50, px(ev.y) + (hash2(9, i, 9) - 0.5) * 40, 'dust', 4);
  },
  [EVENT.SOLD]({ fx }, ev) {
    fx.sparks(px(ev.tx + (ev.w || 1) / 2), px(ev.ty + (ev.h || 1) / 2), 10, '#f2dc4a');
  },
  [EVENT.CAPTURED]({ fx, world }, ev) {
    const b = world.buildings && world.buildings.find((e) => e.id === ev.id);
    if (b) fx.ring((b.tx + b.w / 2) * TILE, (b.ty + b.h / 2) * TILE, 26, '#5fd6ea');
  },
  [EVENT.BEAST_SURFACED]({ fx }, ev) {
    for (let i = 0; i < 12; i++) fx.dust(px(ev.x) + (hash2(i, 1, 5) - 0.5) * 30, px(ev.y) + (hash2(1, i, 5) - 0.5) * 20, 'dust', 5);
  },
  [EVENT.BEAST_ATE]({ fx }, ev) {
    fx.debris(px(ev.x), px(ev.y), 10);
    for (let i = 0; i < 14; i++) fx.dust(px(ev.x) + (hash2(i, 2, 5) - 0.5) * 34, px(ev.y) + (hash2(2, i, 5) - 0.5) * 24, 'dust', 6);
  },
  [EVENT.DROPSHIP_LANDED]({ fx }, ev) {
    fx.ring(px(ev.x), px(ev.y), 40, '#d8c8a0');
    for (let i = 0; i < 16; i++) fx.dust(px(ev.x) + (hash2(i, 3, 5) - 0.5) * 70, px(ev.y) + (hash2(3, i, 5) - 0.5) * 50, 'dust', 6);
  },
};

/** Spawns particles, decals and delayed explosions for sim events. */
export class EventEffects {
  /** @param {import('./EffectsSystem.js').EffectsSystem} fx @param {object} world sim read-model */
  constructor(fx, world) {
    this.time = 0;
    this.pending = [];
    this.ctx = Object.freeze({
      fx,
      world,
      later: (delay, fn) => this.pending.push({ at: this.time + delay, fn }),
    });
  }

  /** Effects for one event; unknown event types are ignored. */
  handle(ev) {
    const h = HANDLERS[ev.type];
    if (h) h(this.ctx, ev);
  }

  /** Advances the clock and fires due delayed effects. */
  update(dt) {
    this.time += dt;
    if (!this.pending.length) return;
    const due = this.pending.filter((p) => p.at <= this.time);
    if (!due.length) return;
    this.pending = this.pending.filter((p) => p.at > this.time);
    for (const p of due) p.fn();
  }
}
