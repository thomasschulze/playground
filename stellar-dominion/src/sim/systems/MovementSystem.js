import { rotateToward, angleDiff } from '../core/geometry.js';
import { navStartTile, setDestination, freeNeighbour } from './navigation.js';

const VEHICLE_TURN_RATE = 5.5; // rad/s
const AIR_TURN_RATE = 4.0;
const PATH_BUDGET_PER_TICK = 10;
const ALIGN_TOLERANCE = 0.4;

/**
 * Moves units along their navigation paths.
 * Ground units reserve one tile at a time (map.unitAt); air units and beasts move freely.
 */
export class MovementSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    this.cursor = 0;
  }

  update(dt) {
    this.processPathRequests();
    const units = this.world.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead || u.isDropship) continue;
      if (u.isAir) this.stepAir(u, dt);
      else if (u.moveClass === 'beast') this.stepFree(u, dt);
      else this.stepGround(u, dt);
    }
    this.separateAir(dt);
  }

  processPathRequests() {
    const world = this.world;
    const units = world.units;
    const n = units.length;
    if (n === 0) return;
    let budget = PATH_BUDGET_PER_TICK;
    let k = 0;
    for (; k < n && budget > 0; k++) {
      const u = units[(this.cursor + k) % n];
      if (u.dead || !u.nav || !u.nav.needsPath) continue;
      const start = u.moveClass === 'beast' ? world.map.tileIndexAt(u.x, u.y) : navStartTile(u);
      const extra = u.nav.avoid ? this.avoidCostFor(u) : undefined;
      u.nav.path = world.pathfinder.findPath(start, u.nav.goal, u.moveClass, { extraCost: extra });
      u.nav.idx = 0;
      u.nav.needsPath = false;
      budget--;
    }
    this.cursor = (this.cursor + k) % n;
  }

  /** Extra cost for tiles held by stationary units (used after being blocked). */
  avoidCostFor(u) {
    const world = this.world;
    const unitAt = world.map.unitAt;
    return (i) => {
      const id = unitAt[i];
      if (id === 0 || id === u.id) return 0;
      const o = world.getEntity(id);
      return o && !o.nav ? 8 : 1.5;
    };
  }

  /** @param {import('../entities/Unit.js').Unit} u */
  stepGround(u, dt) {
    const world = this.world;
    const map = world.map;
    const nav = u.nav;
    if (u.nextTile < 0) {
      if (!nav || nav.needsPath || !nav.path) {
        u.moving = false;
        return;
      }
      if (nav.idx >= nav.path.length) {
        this.finish(u);
        return;
      }
      const next = nav.path[nav.idx];
      if (!map.isPassable(next, u.moveClass)) {
        nav.needsPath = true;
        u.moving = false;
        return;
      }
      const occ = map.unitAt[next];
      if (occ !== 0 && occ !== u.id) {
        this.handleBlocked(u, next, occ, dt);
        return;
      }
      const w = map.w;
      const tx = (next % w) + 0.5;
      const ty = ((next / w) | 0) + 0.5;
      const ang = Math.atan2(ty - u.y, tx - u.x);
      if (u.isVehicle) {
        u.facing = rotateToward(u.facing, ang, VEHICLE_TURN_RATE * dt);
        if (Math.abs(angleDiff(u.facing, ang)) > ALIGN_TOLERANCE) {
          u.moving = false;
          return;
        }
      } else {
        u.facing = ang;
      }
      map.unitAt[next] = u.id;
      u.nextTile = next;
      nav.idx++;
      nav.wait = 0;
    }
    this.advance(u, dt);
  }

  advance(u, dt) {
    const map = this.world.map;
    const w = map.w;
    const next = u.nextTile;
    const tx = (next % w) + 0.5;
    const ty = ((next / w) | 0) + 0.5;
    const dx = tx - u.x;
    const dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    const terrainFactor = Math.max(0.3, map.speedAt(next, u.moveClass) || map.terrainSpeed(next, u.moveClass) || 0.5);
    const step = u.def.speed * terrainFactor * dt;
    if (d > 0.001) {
      const ang = Math.atan2(dy, dx);
      u.facing = u.isVehicle ? rotateToward(u.facing, ang, VEHICLE_TURN_RATE * dt) : ang;
    }
    u.moving = true;
    u.animTime += dt;
    if (d <= step) {
      u.x = tx;
      u.y = ty;
      if (u.tile >= 0 && map.unitAt[u.tile] === u.id) map.unitAt[u.tile] = 0;
      u.tile = next;
      u.nextTile = -1;
    } else {
      u.x += (dx / d) * step;
      u.y += (dy / d) * step;
    }
  }

  handleBlocked(u, next, occ, dt) {
    const world = this.world;
    const nav = u.nav;
    const other = world.getEntity(occ);
    u.moving = false;
    const lastStep = nav.idx === nav.path.length - 1;
    const otherStill = other && other.nextTile < 0 && !other.nav;
    if (lastStep && otherStill) {
      this.finish(u);
      return;
    }
    if (otherStill && other.owner === u.owner && !other.order && other.kind === 'unit') {
      const avoid = new Set(nav.path.slice(nav.idx, nav.idx + 4));
      avoid.add(u.tile);
      const dest = freeNeighbour(world, other.tile, other.moveClass, avoid);
      if (dest >= 0) setDestination(world, other, dest);
    }
    nav.wait += dt;
    const patience = otherStill ? 0.5 : 1.0;
    if (nav.wait > patience) {
      nav.wait = 0;
      nav.repaths++;
      if (nav.repaths > 8) {
        this.finish(u);
        return;
      }
      nav.needsPath = true;
      nav.avoid = true;
    }
  }

  finish(u) {
    u.nav = null;
    u.moving = false;
  }

  stepAir(u, dt) {
    const nav = u.nav;
    if (!nav || nav.airX === undefined) {
      u.moving = false;
      return;
    }
    const dx = nav.airX - u.x;
    const dy = nav.airY - u.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) {
      u.nav = null;
      u.moving = false;
      return;
    }
    const ang = Math.atan2(dy, dx);
    u.facing = rotateToward(u.facing, ang, AIR_TURN_RATE * dt);
    const step = Math.min(d, u.def.speed * dt);
    u.x += (dx / d) * step;
    u.y += (dy / d) * step;
    u.moving = true;
    u.animTime += dt;
  }

  /** Path following without tile reservation (beasts). */
  stepFree(u, dt) {
    const nav = u.nav;
    if (!nav || nav.needsPath || !nav.path) {
      u.moving = false;
      return;
    }
    if (nav.idx >= nav.path.length) {
      u.nav = null;
      u.moving = false;
      return;
    }
    const w = this.world.map.w;
    const next = nav.path[nav.idx];
    if (!this.world.map.isPassable(next, u.moveClass)) {
      nav.needsPath = true;
      return;
    }
    const tx = (next % w) + 0.5;
    const ty = ((next / w) | 0) + 0.5;
    const dx = tx - u.x;
    const dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    const step = u.def.speed * dt * (u.behavior?.speedMul ?? 1);
    if (d > 0.001) u.facing = rotateToward(u.facing, Math.atan2(dy, dx), 6 * dt);
    u.moving = true;
    u.animTime += dt;
    if (d <= step) {
      u.x = tx;
      u.y = ty;
      nav.idx++;
    } else {
      u.x += (dx / d) * step;
      u.y += (dy / d) * step;
    }
  }

  /** Keeps hovering aircraft from stacking on the same spot. */
  separateAir(dt) {
    const air = this.world.units.filter((u) => u.isAir && !u.dead && !u.isDropship);
    for (let i = 0; i < air.length; i++) {
      for (let j = i + 1; j < air.length; j++) {
        const a = air[i];
        const b = air[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.7 && d > 0.0001) {
          const push = (0.7 - d) * 1.5 * dt;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        } else if (d <= 0.0001) {
          b.x += 0.05;
        }
      }
    }
    const map = this.world.map;
    for (const u of air) {
      u.x = Math.max(0.3, Math.min(map.w - 0.3, u.x));
      u.y = Math.max(0.3, Math.min(map.h - 0.3, u.y));
    }
  }
}
