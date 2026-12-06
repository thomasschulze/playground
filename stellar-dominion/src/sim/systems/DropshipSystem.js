import { UNITS } from '../../data/units.js';
import { rotateToward, ringSearch } from '../core/geometry.js';
import { EVENT } from '../../data/protocol.js';
import { spawnUnitNear } from './spawning.js';

const CRUISE_ALTITUDE = 3;
const LANDED_ALTITUDE = 0.1;
const VERTICAL_SPEED = 1.6;
const UNLOAD_INTERVAL = 0.55;

/**
 * Dropships fly in from the nearest map edge, land, unload their cargo one unit at a
 * time and leave again. Used for the mission start and for reinforcements.
 */
export class DropshipSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  /**
   * Launches a dropship.
   * @param {number} owner
   * @param {number} x desired landing x (tile coords)
   * @param {number} y
   * @param {string[]} cargo unit types
   * @param {{announce?:boolean, cargoOrder?:object}} [opts]
   */
  launch(owner, x, y, cargo, opts = {}) {
    const world = this.world;
    const map = world.map;
    const land = this.findLandingSpot(x, y);
    const { x: lx, y: ly } = map.tileCenter(land);
    const edge = this.nearestEdgePoint(lx, ly);
    const ship = world.addUnit('dropship', owner, edge.x, edge.y);
    ship.z = CRUISE_ALTITUDE;
    ship.facing = Math.atan2(ly - edge.y, lx - edge.x);
    ship.behavior = { phase: 'approach', landX: lx, landY: ly, exitX: edge.x, exitY: edge.y, cargo: [...cargo], timer: 0, announce: !!opts.announce, cargoOrder: opts.cargoOrder || null };
    world.emit(EVENT.DROPSHIP_ARRIVED, { id: ship.id, x: lx, y: ly, owner });
    return ship;
  }

  /** Units still aboard incoming dropships of an owner. */
  pendingCargo(owner) {
    let n = 0;
    for (const u of this.world.units) if (!u.dead && u.isDropship && u.owner === owner) n += u.behavior.cargo.length;
    return n;
  }

  update(dt) {
    for (const u of this.world.units) {
      if (u.dead || !u.isDropship) continue;
      this.stepShip(u, u.behavior, dt);
    }
  }

  stepShip(u, b, dt) {
    const world = this.world;
    b.timer -= dt;
    switch (b.phase) {
      case 'approach':
        if (this.flyTo(u, b.landX, b.landY, dt)) b.phase = 'descend';
        break;
      case 'descend':
        u.z = Math.max(LANDED_ALTITUDE, u.z - VERTICAL_SPEED * dt);
        u.moving = true;
        if (u.z <= LANDED_ALTITUDE) {
          u.moving = false;
          b.phase = 'unload';
          b.timer = 0.6;
          u.state = 'land';
          world.emit(EVENT.DROPSHIP_LANDED, { id: u.id, x: u.x, y: u.y, owner: u.owner });
          if (b.announce) world.emit(EVENT.REINFORCEMENTS_ARRIVED, { owner: u.owner });
        }
        break;
      case 'unload':
        u.state = 'unload';
        if (b.timer > 0) break;
        if (b.cargo.length === 0) {
          b.phase = 'ascend';
          b.timer = 0.8;
          world.emit(EVENT.DROPSHIP_DEPARTED, { id: u.id, owner: u.owner });
          break;
        }
        if (this.unloadOne(u, b)) b.timer = UNLOAD_INTERVAL;
        else b.timer = 0.4;
        break;
      case 'ascend':
        if (b.timer > 0) break;
        u.state = 'ascend';
        u.z = Math.min(CRUISE_ALTITUDE, u.z + VERTICAL_SPEED * dt);
        u.moving = true;
        if (u.z >= CRUISE_ALTITUDE) b.phase = 'depart';
        break;
      case 'depart':
        if (this.flyTo(u, b.exitX, b.exitY, dt)) world.despawn(u);
        break;
      default:
        b.phase = 'depart';
    }
  }

  flyTo(u, x, y, dt) {
    const dx = x - u.x;
    const dy = y - u.y;
    const d = Math.hypot(dx, dy);
    u.moving = true;
    u.animTime += dt;
    const step = u.def.speed * dt * Math.min(1, 0.35 + d / 4);
    if (d <= step || d < 0.02) {
      u.x = x;
      u.y = y;
      return true;
    }
    u.facing = rotateToward(u.facing, Math.atan2(dy, dx), 2 * dt);
    u.x += (dx / d) * step;
    u.y += (dy / d) * step;
    return false;
  }

  unloadOne(u, b) {
    const world = this.world;
    const type = b.cargo[0];
    const shipTile = world.map.tileIndexAt(u.x, u.y);
    const air = UNITS[type].move === 'air';
    const unit = spawnUnitNear(world, type, u.owner, u.x, u.y + (air ? 0.5 : 1.2), { radius: 6, reject: (i) => i === shipTile });
    if (!unit) return false;
    b.cargo.shift();
    unit.facing = Math.PI / 2;
    if (!unit.isHarvester && b.cargoOrder && unit.weapon) unit.order = { ...b.cargoOrder };
    world.emit(EVENT.UNIT_SPAWNED, { id: unit.id, entityType: type, owner: u.owner, x: unit.x, y: unit.y });
    return true;
  }

  /** Tile index nearest to (x,y) with a free 3×3 patch of track-passable ground (the ship's pad). */
  findLandingSpot(x, y) {
    const map = this.world.map;
    const padFree = (cx, cy) => {
      for (let ty = cy - 1; ty <= cy + 1; ty++) {
        for (let tx = cx - 1; tx <= cx + 1; tx++) {
          if (!map.inBounds(tx, ty)) return false;
          const i = map.idx(tx, ty);
          if (!map.isPassable(i, 'track') || map.buildingAt[i] !== 0) return false;
        }
      }
      return true;
    };
    const spot = ringSearch(Math.floor(x), Math.floor(y), 11, (cx, cy) => (padFree(cx, cy) ? map.idx(cx, cy) + 1 : 0));
    return spot ? spot - 1 : map.tileIndexAt(x, y);
  }

  nearestEdgePoint(x, y) {
    const map = this.world.map;
    const off = 3;
    const options = [
      { d: x, x: -off, y },
      { d: map.w - x, x: map.w + off, y },
      { d: y, x, y: -off },
      { d: map.h - y, x, y: map.h + off },
    ];
    options.sort((a, b) => a.d - b.d);
    return { x: options[0].x, y: options[0].y };
  }
}
