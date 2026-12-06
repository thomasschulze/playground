import { setDestination, nearestFreeTile } from './navigation.js';
import { EVENT } from '../../data/protocol.js';
import { ORDER } from './orders.js';

const MINE_CHUNK_INTERVAL = 0.5;
const SILO_WARNING_THROTTLE = 20;

/** @typedef {'seek'|'toField'|'mine'|'toRefinery'|'unload'} HarvestState */

/** Fresh per-harvester state (owned exclusively by HarvestSystem). */
function createHarvestState(fieldX, fieldY) {
  return { state: /** @type {HarvestState} */ ('seek'), fieldX, fieldY, claim: -1, refineryId: 0, timer: 0, unloaded: 0 };
}

/**
 * Harvester state machine: seek → toField → mine → toRefinery → unload → seek …
 * Active while the harvester's order is { type: 'harvest' }. Owns the harvest state of
 * every harvester and the map of claimed crystal tiles; other code goes through the
 * methods below (activate, assignField, assignRefinery, detach, onRefineryRemoved).
 */
export class HarvestSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    /** @type {Map<number, number>} tile index → harvester id */
    this.claims = new Map();
  }

  // ---------------------------------------------------------------- commands

  /** Order a harvester to mine near (x, y). */
  assignField(u, x, y) {
    this.releaseClaim(u);
    this.leaveDock(u);
    u.order = { type: ORDER.HARVEST };
    u.harvest = u.harvest || createHarvestState(x, y);
    Object.assign(u.harvest, { state: 'seek', timer: 0, fieldX: x, fieldY: y });
    u.nav = null;
  }

  /** A freshly spawned harvester starts working: mine the field nearest to where it stands. */
  activate(u) {
    this.assignField(u, u.x, u.y);
  }

  /** Order a harvester to unload at a specific refinery. */
  assignRefinery(u, refinery) {
    this.releaseClaim(u);
    u.order = { type: ORDER.HARVEST };
    u.harvest = u.harvest || createHarvestState(u.x, u.y);
    Object.assign(u.harvest, { state: 'toRefinery', refineryId: refinery.id, timer: 0 });
    u.nav = null;
  }

  /** A unit leaves play: free its claim and dock. */
  detach(u) {
    if (!u.harvest) return;
    this.releaseClaim(u);
    this.leaveDock(u);
  }

  /** A refinery was removed: harvesters heading there pick another one. */
  onRefineryRemoved(refineryId) {
    for (const u of this.world.units) if (u.harvest && u.harvest.refineryId === refineryId) u.harvest.refineryId = 0;
  }

  // ---------------------------------------------------------------- claims

  claim(u, tile) {
    this.releaseClaim(u);
    this.claims.set(tile, u.id);
    u.harvest.claim = tile;
  }

  releaseClaim(u) {
    if (!u.harvest || u.harvest.claim < 0) return;
    if (this.claims.get(u.harvest.claim) === u.id) this.claims.delete(u.harvest.claim);
    u.harvest.claim = -1;
  }

  /** Whether another harvester (not `byOtherThan`) holds a live claim on the tile. */
  isClaimed(tile, byOtherThan) {
    const id = this.claims.get(tile);
    if (id === undefined || id === byOtherThan) return false;
    const holder = this.world.entities.get(id);
    if (!holder || holder.dead || !holder.harvest || holder.harvest.claim !== tile) {
      this.claims.delete(tile);
      return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- update

  update(dt) {
    for (const u of this.world.units) {
      if (u.dead || !u.isHarvester) continue;
      if (!u.harvest) u.harvest = createHarvestState(u.x, u.y);
      const h = u.harvest;
      u.cargoFill = u.cargoAmount / u.def.capacity;
      if (!u.order || u.order.type !== ORDER.HARVEST) {
        u.harvesting = false;
        if (h.state !== 'seek') {
          this.releaseClaim(u);
          this.leaveDock(u);
          h.state = 'seek';
        }
        u.state = u.moving ? 'move' : 'idle';
        continue;
      }
      h.timer -= dt;
      switch (h.state) {
        case 'seek': this.seek(u, h); break;
        case 'toField': this.toField(u, h); break;
        case 'mine': this.mine(u, h); break;
        case 'toRefinery': this.toRefinery(u, h); break;
        case 'unload': this.unload(u, h, dt); break;
        default: h.state = 'seek';
      }
      u.state = h.state === 'mine' ? 'harvest' : h.state === 'unload' ? 'unload' : u.moving ? 'move' : 'idle';
    }
  }

  seek(u, h) {
    u.harvesting = false;
    if (u.cargoAmount >= u.def.capacity) {
      h.state = 'toRefinery';
      return;
    }
    if (h.timer > 0) return;
    const world = this.world;
    const tile = this.findResourceTile(u, h.fieldX, h.fieldY);
    if (tile < 0) {
      h.timer = 3;
      if (u.cargoAmount > 0) h.state = 'toRefinery';
      return;
    }
    this.claim(u, tile);
    setDestination(world, u, tile);
    h.state = 'toField';
  }

  toField(u, h) {
    const map = this.world.map;
    if (u.nav || u.nextTile >= 0) return;
    if (u.tile === h.claim && map.resource[u.tile] > 0) {
      h.state = 'mine';
      h.timer = MINE_CHUNK_INTERVAL;
      return;
    }
    // could not reach the claimed tile: mine where we stand if possible, else re-seek
    this.releaseClaim(u);
    if (map.resource[u.tile] > 0 && !this.isClaimed(u.tile, u.id)) {
      this.claim(u, u.tile);
      h.state = 'mine';
      h.timer = MINE_CHUNK_INTERVAL;
      return;
    }
    h.state = 'seek';
    h.timer = 0.5;
  }

  mine(u, h) {
    const world = this.world;
    const map = world.map;
    u.harvesting = true;
    const tile = u.tile;
    if (h.timer > 0) return;
    h.timer = MINE_CHUNK_INTERVAL;
    const room = u.def.capacity - u.cargoAmount;
    const take = Math.min(map.resource[tile], room, Math.round(u.def.harvestRate * MINE_CHUNK_INTERVAL));
    if (take > 0) {
      map.resource[tile] -= take;
      u.cargoAmount += take;
      map.touchResources();
    }
    h.fieldX = u.x;
    h.fieldY = u.y;
    if (u.cargoAmount >= u.def.capacity) {
      this.releaseClaim(u);
      u.harvesting = false;
      h.state = 'toRefinery';
      return;
    }
    if (map.resource[tile] <= 0) {
      this.releaseClaim(u);
      u.harvesting = false;
      h.state = 'seek';
      h.timer = 0;
    }
  }

  toRefinery(u, h) {
    const world = this.world;
    u.harvesting = false;
    let ref = world.getEntity(h.refineryId);
    if (!ref || ref.dead || ref.owner !== u.owner || !ref.complete) {
      ref = this.nearestRefinery(u);
      h.refineryId = ref ? ref.id : 0;
    }
    if (!ref) {
      if (h.timer <= 0) h.timer = 3;
      return;
    }
    const dock = this.dockTile(ref);
    if (u.tile === dock && u.nextTile < 0) {
      h.state = 'unload';
      h.unloaded = 0;
      ref.docked = u.id;
      u.facing = -Math.PI / 2;
      return;
    }
    if (u.nav || u.nextTile >= 0) return;
    if (h.timer > 0) return;
    const map = world.map;
    const occ = map.unitAt[dock];
    if (occ !== 0 && occ !== u.id) {
      // dock busy: wait close by
      h.timer = 1;
      const d = map.tileCenter(dock);
      if (Math.hypot(d.x - u.x, d.y - u.y) > 3) {
        const wait = nearestFreeTile(world, d.x, d.y + 2, u.moveClass, 4);
        if (wait >= 0) setDestination(world, u, wait);
      }
      return;
    }
    if (!map.isPassable(dock, u.moveClass)) {
      h.timer = 2;
      return;
    }
    setDestination(world, u, dock);
    h.timer = 0.5;
  }

  unload(u, h, dt) {
    const world = this.world;
    const player = world.players[u.owner];
    const ref = world.getEntity(h.refineryId);
    if (!ref || ref.dead || u.tile !== this.dockTile(ref)) {
      h.state = 'toRefinery';
      return;
    }
    ref.docked = u.id;
    const room = player.storage - player.credits;
    if (room <= 0) {
      if (world.throttle(`silos:${u.owner}`, SILO_WARNING_THROTTLE)) world.emit(EVENT.SILOS_NEEDED, { owner: u.owner });
      return;
    }
    const amount = Math.min(u.def.unloadRate * dt, u.cargoAmount);
    const credit = Math.min(room, amount * world.incomeMultiplier(u.owner));
    u.cargoAmount -= amount;
    player.credits += credit;
    world.stats[u.owner].harvested += credit;
    h.unloaded += credit;
    if (u.cargoAmount <= 0.001) {
      u.cargoAmount = 0;
      world.emit(EVENT.HARVEST_UNLOADED, { owner: u.owner, amount: Math.round(h.unloaded), x: u.x, y: u.y });
      this.leaveDock(u);
      h.state = 'seek';
      h.timer = 0;
    }
  }

  leaveDock(u) {
    const ref = this.world.getEntity(u.harvest?.refineryId);
    if (ref && ref.docked === u.id) ref.docked = null;
  }

  dockTile(ref) {
    const map = this.world.map;
    const [dx, dy] = ref.def.dock;
    const x = Math.min(map.w - 1, ref.tx + dx);
    const y = Math.min(map.h - 1, ref.ty + dy);
    return map.idx(x, y);
  }

  nearestRefinery(u) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.world.buildings) {
      if (b.dead || b.owner !== u.owner || !b.def.dock || !b.complete) continue;
      const d = Math.hypot(b.x - u.x, b.y - u.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  /** Nearest unclaimed, reachable crystal tile, biased towards the preferred field. */
  findResourceTile(u, px, py) {
    const world = this.world;
    const map = world.map;
    const comp = world.pathfinder.componentOf(u.moveClass, u.tile >= 0 ? u.tile : map.tileIndexAt(u.x, u.y));
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < map.resource.length; i++) {
      if (map.resource[i] === 0) continue;
      if (world.pathfinder.componentOf(u.moveClass, i) !== comp) continue;
      if (this.isClaimed(i, u.id)) continue;
      const occ = map.unitAt[i];
      if (occ !== 0 && occ !== u.id) continue;
      if (map.buildingAt[i] !== 0) continue;
      const { x, y } = map.tileCenter(i);
      const score = Math.hypot(x - px, y - py) * 1.5 + Math.hypot(x - u.x, y - u.y) - map.resource[i] / 1000;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }
}
