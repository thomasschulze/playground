import { NEUTRAL } from '../../data/constants.js';
import { setDestination } from './navigation.js';
import { EVENT } from '../../data/protocol.js';

const HUNT_RADIUS = 9;
const SANCTUARY_MARGIN = 7;
const SCAN_INTERVAL = 1.5;
const DIGEST_MIN = 30;
const DIGEST_MAX = 48;
/** Beasts stay dormant at mission start so players can establish their economy. */
const INITIAL_REST_MIN = 150;
const INITIAL_REST_MAX = 260;

/**
 * Planet beasts: roam submerged on soft terrain, are attracted by moving vehicles and
 * working harvesters, surface to devour them and retreat when wounded. Rock is safe.
 */
export class BeastSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  update(dt) {
    for (const u of this.world.units) {
      if (u.dead || !u.isBeast) continue;
      if (!u.behavior) u.behavior = { mode: 'digest', timer: this.world.rng.range(INITIAL_REST_MIN, INITIAL_REST_MAX), scan: 0, victimId: 0, speedMul: 1, hurt: false };
      const b = u.behavior;
      b.timer -= dt;
      b.scan -= dt;
      if (b.hurt && !u.submerged) this.retreat(u, b);
      b.hurt = false;
      switch (b.mode) {
        case 'roam': this.roam(u, b, true); break;
        case 'digest':
          u.hp = Math.min(u.maxHp, u.hp + 8 * dt);
          this.roam(u, b, false);
          if (b.timer <= 0) b.mode = 'roam';
          break;
        case 'hunt': this.hunt(u, b); break;
        case 'surface': this.emerge(u, b); break;
        case 'rest':
          if (b.timer <= 0) {
            u.submerged = true;
            b.mode = 'digest';
            b.timer = this.world.rng.range(DIGEST_MIN, DIGEST_MAX);
          }
          break;
        default: b.mode = 'roam';
      }
      u.state = b.mode === 'surface' || b.mode === 'rest' ? 'eat' : b.mode;
    }
  }

  roam(u, b, hunting) {
    const world = this.world;
    u.submerged = true;
    b.speedMul = 0.8;
    if (!u.nav) {
      const tile = this.randomBeastTile(u.x, u.y, 12);
      if (tile >= 0) setDestination(world, u, tile);
    }
    if (hunting && b.scan <= 0) {
      b.scan = SCAN_INTERVAL;
      const prey = this.findPrey(u);
      if (prey) {
        b.mode = 'hunt';
        b.victimId = prey.id;
        b.scan = 0;
      }
    }
  }

  hunt(u, b) {
    const world = this.world;
    const v = world.getEntity(b.victimId);
    if (!v || v.dead || !this.onBeastTerrain(v) || this.nearStartZone(v)) {
      b.mode = 'roam';
      u.nav = null;
      return;
    }
    b.speedMul = 1.35;
    const d = Math.hypot(v.x - u.x, v.y - u.y);
    if (d < 0.9) {
      u.nav = null;
      u.submerged = false;
      b.mode = 'surface';
      b.timer = 0.8;
      world.emit(EVENT.BEAST_SURFACED, { id: u.id, x: u.x, y: u.y });
      return;
    }
    if (b.scan <= 0 || !u.nav) {
      b.scan = 0.6;
      setDestination(world, u, world.map.tileIndexAt(v.x, v.y));
    }
    if (d > HUNT_RADIUS + 4) b.mode = 'roam';
  }

  emerge(u, b) {
    if (b.timer > 0) return;
    const world = this.world;
    const v = world.getEntity(b.victimId);
    if (v && !v.dead && Math.hypot(v.x - u.x, v.y - u.y) < 1.5 && this.onBeastTerrain(v)) {
      world.emit(EVENT.BEAST_ATE, { id: u.id, x: v.x, y: v.y, victimEntityType: v.type, victimOwner: v.owner });
      world.consumeUnit(v, NEUTRAL);
    }
    b.mode = 'rest';
    b.timer = 2.2;
  }

  retreat(u, b) {
    u.submerged = true;
    b.mode = 'digest';
    b.timer = DIGEST_MAX + 10;
    const tile = this.randomBeastTile(u.x, u.y, 20, 10);
    if (tile >= 0) setDestination(this.world, u, tile);
  }

  onBeastTerrain(v) {
    const map = this.world.map;
    if (!v.occupiesGrid) return false;
    const i = map.tileIndexAt(v.x, v.y);
    return map.isBeastTerrain(i) && map.buildingAt[i] === 0;
  }

  findPrey(u) {
    let best = null;
    let bestScore = Infinity;
    for (const v of this.world.units) {
      if (v.dead || v.owner === NEUTRAL || !v.occupiesGrid) continue;
      if (!(v.moving || v.harvesting)) continue;
      if (!this.onBeastTerrain(v) || this.nearStartZone(v)) continue;
      const d = Math.hypot(v.x - u.x, v.y - u.y);
      if (d > HUNT_RADIUS) continue;
      const score = d - (v.isHarvester ? 3 : 0) - (v.isVehicle ? 1 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  /** Start zones and their surroundings are a sanctuary (the colonists' seismic wards). */
  nearStartZone(v) {
    return this.world.map.zones.some((z) => Math.hypot(z.x + 0.5 - v.x, z.y + 0.5 - v.y) < z.radius + SANCTUARY_MARGIN);
  }

  /** Random beast-passable tile within radius (and at least minR away). */
  randomBeastTile(x, y, radius, minR = 3) {
    const world = this.world;
    const map = world.map;
    const comp = world.pathfinder.componentOf('beast', map.tileIndexAt(x, y));
    for (let tries = 0; tries < 30; tries++) {
      const a = world.rng.range(0, Math.PI * 2);
      const r = world.rng.range(minR, radius);
      const tx = Math.floor(x + Math.cos(a) * r);
      const ty = Math.floor(y + Math.sin(a) * r);
      if (!map.inBounds(tx, ty)) continue;
      const i = map.idx(tx, ty);
      if (!map.isPassable(i, 'beast')) continue;
      if (comp && world.pathfinder.componentOf('beast', i) !== comp) continue;
      return i;
    }
    return -1;
  }
}
