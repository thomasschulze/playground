// Continuous, state-driven particles: vehicle dust, mining sparkle, burrow trails,
// dropship thrusters, damage smoke, chimney smoke, repair sparks and rocket trails.
import { TILE } from '../../data/constants.js';
import { BUILDINGS } from '../../data/buildings.js';
import { hash2 } from '../core/noise.js';
import { altitudePx } from '../core/projection.js';
import { unitVisual, structureVisual } from '../world/unitVisuals.js';

const RATE = 20; // emissions per second

export class AmbientEmitters {
  /**
   * @param {object} deps
   * @param {import('./EffectsSystem.js').EffectsSystem} deps.fx
   * @param {object} deps.world sim read-model
   * @param {(b:object) => object|null} deps.buildingSprite sprite (with meta.anchors) for a building
   */
  constructor({ fx, world, buildingSprite }) {
    this.fx = fx;
    this.world = world;
    this.buildingSprite = buildingSprite;
    this.time = 0;
    this.acc = 0;
  }

  update(dt) {
    this.time += dt;
    this.acc += dt;
    if (this.acc < 1 / RATE) return;
    this.acc = 0;
    const rnd = (a, b) => hash2(a | 0, (b | 0) + Math.floor(this.time * RATE), 77);
    for (const u of this.world.units || []) this._unit(u, rnd);
    for (const b of this.world.buildings || []) this._building(b, rnd);
    for (const p of this.world.projectiles || []) {
      if (p.type === 'rocket' || p.type === 'missile') this.fx.smoke(p.x * TILE, p.y * TILE - altitudePx(p.z), 2, 0.8, 'smoke', 2);
    }
  }

  _unit(u, rnd) {
    const fx = this.fx;
    const vis = unitVisual(u.type);
    const x = u.x * TILE, y = u.y * TILE;
    if (vis.miningDust && u.harvesting && rnd(u.id, 1) < 0.5) {
      const mx = x + Math.cos(u.facing) * 10, my = y + Math.sin(u.facing) * 10;
      fx.dust(mx, my, 'dust', 2);
      if (rnd(u.id, 2) < 0.4) fx.sparks(mx, my, 1, '#a2f2f8');
    } else if (vis.trailDust && u.moving && rnd(u.id, 3) < 0.25) {
      fx.dust(x - Math.cos(u.facing) * 9, y - Math.sin(u.facing) * 9, 'dust', 2);
    }
    if (vis.burrowDust && u.submerged && u.moving && rnd(u.id, 4) < 0.5) fx.dust(x, y, 'dust', 3);
    if (vis.thrusters && u.z > 0.05) {
      const back = -15;
      for (const lat of [-12, -6, 6, 12]) {
        if (rnd(u.id, lat + 20) >= 0.7) continue;
        const ex = x + Math.cos(u.facing) * back - Math.sin(u.facing) * lat;
        const ey = y + Math.sin(u.facing) * back + Math.cos(u.facing) * lat - altitudePx(u.z);
        fx.fire(ex, ey + 2);
      }
      if (u.z < 2.5 && rnd(u.id, 5) < 0.8) fx.dust(x + (rnd(u.id, 6) - 0.5) * 50, y + (rnd(u.id, 7) - 0.5) * 30, 'dust', 5);
    }
    if (vis.damageSmoke && u.hp < u.maxHp * 0.35 && rnd(u.id, 8) < 0.3) fx.smoke(x, y - 4 - altitudePx(u.z), 2, 1.0);
  }

  _building(b, rnd) {
    const fx = this.fx;
    const def = BUILDINGS[b.type];
    if (!def || def.wall || (b.buildProgress ?? 1) < 1) return;
    const x = b.tx * TILE, y = b.ty * TILE;
    const ratio = b.hp / (b.maxHp || 1);
    if (ratio < 0.5 && rnd(b.id, 1) < (ratio < 0.25 ? 0.9 : 0.45)) {
      const sx = x + rnd(b.id, 2) * b.w * TILE, sy = y + rnd(b.id, 3) * b.h * TILE - 6;
      fx.smoke(sx, sy, 3, 2.0);
      if (ratio < 0.3) fx.fire(sx, sy);
    }
    const spr = this.buildingSprite(b);
    const smoke = spr && spr.meta && spr.meta.anchors.smoke;
    const look = structureVisual(b.type);
    if (smoke && look.chimney && b.powered !== false && (!look.smokeOnlyWhileProducing || b.producing) && rnd(b.id, 4) < 0.35) {
      for (const a of smoke) fx.smoke(x + a.x - spr.ox, y + a.y - spr.oy + 4, 2, 1.8, look.chimney, 14);
    }
    if (b.repairing && rnd(b.id, 5) < 0.4) fx.sparks(x + rnd(b.id, 6) * b.w * TILE, y + rnd(b.id, 7) * b.h * TILE - 8, 2, '#6ee26a');
  }
}
