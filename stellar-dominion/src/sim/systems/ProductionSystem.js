import { BUILDINGS, PRODUCTION_CATEGORIES } from '../../data/buildings.js';
import { UNITS } from '../../data/units.js';
import { EVENT, BLOCKED_BY, CATEGORY, CATEGORIES } from '../../data/protocol.js';
import { setDestination, nearestFreeTile, setAirDestination } from './navigation.js';
import { ORDER } from './orders.js';
import { spawnUnitNear } from './spawning.js';

const MAX_UNIT_QUEUE = 5;
const CONSTRUCTION_TIME = 1.5;
const PLACEMENT_RANGE = 4;
const FUNDS_WARNING_THROTTLE = 10;

const PRODUCER_TO_CATEGORY = Object.fromEntries(Object.entries(PRODUCTION_CATEGORIES).map(([c, b]) => [b, c]));

/**
 * Production category of a buildable item, or null.
 * @returns {import('../../data/protocol.js').Category|null}
 */
export function categoryOf(item) {
  if (BUILDINGS[item]) return CATEGORY.STRUCTURE;
  const def = UNITS[item];
  return def && def.producedBy ? PRODUCER_TO_CATEGORY[def.producedBy] ?? null : null;
}

/** Definition (unit or building) of an item. */
export function itemDef(item) {
  return BUILDINGS[item] || UNITS[item] || null;
}

/** Empty production queues for a player. */
export function createQueues() {
  const q = {};
  for (const c of CATEGORIES) q[c] = { items: [], spent: 0, ready: false, paused: false };
  return q;
}

/**
 * Production queues, structure placement, construction animation and unit roll-out.
 */
export class ProductionSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  // ---------------------------------------------------------------- queries

  /** Whether a player owns at least one complete building of each prerequisite type. */
  prereqsMet(playerIndex, item) {
    const def = itemDef(item);
    if (!def) return false;
    return def.prereq.every((t) => this.world.countBuildings(playerIndex, t, { completeOnly: true }) > 0);
  }

  isAllowed(playerIndex, item) {
    const tech = this.world.players[playerIndex].tech;
    if (tech && !tech.has(item)) return false;
    const def = itemDef(item);
    if (!def) return false;
    if (BUILDINGS[item]) return def.buildable === true;
    return !!def.producedBy;
  }

  /** Structure types (prerequisites and producer) the player still lacks for an item. */
  missingStructures(playerIndex, item) {
    const def = itemDef(item);
    const has = (t) => this.world.countBuildings(playerIndex, t, { completeOnly: true }) > 0;
    const missing = def.prereq.filter((t) => !has(t));
    const producer = PRODUCTION_CATEGORIES[categoryOf(item)];
    if (producer && !has(producer) && !missing.includes(producer)) missing.unshift(producer);
    return missing;
  }

  /**
   * Why `item` cannot be queued right now (BLOCKED_BY value), or null when it can.
   * Does not check the mission tech list (see isAllowed) or credits (paid while building).
   */
  blockedBy(playerIndex, item) {
    if (this.missingStructures(playerIndex, item).length) return BLOCKED_BY.PREREQUISITES;
    const category = categoryOf(item);
    const q = this.world.players[playerIndex].queues[category];
    if (category === CATEGORY.STRUCTURE) return q.items.length > 0 ? BLOCKED_BY.STRUCTURE_IN_PROGRESS : null;
    return q.items.length >= MAX_UNIT_QUEUE ? BLOCKED_BY.QUEUE_FULL : null;
  }

  /** Whether the item is in the mission tech list and all its structure prerequisites stand. */
  isAvailable(playerIndex, item) {
    return !!categoryOf(item) && this.isAllowed(playerIndex, item) && this.missingStructures(playerIndex, item).length === 0;
  }

  /** Whether a `build` command for the item would be accepted now. */
  canQueue(playerIndex, item) {
    return !!categoryOf(item) && this.isAllowed(playerIndex, item) && this.blockedBy(playerIndex, item) === null;
  }

  /** Read-only view of one production queue (for AI planners). */
  queueOf(playerIndex, category) {
    const q = this.world.players[playerIndex].queues[category];
    return { items: [...q.items], spent: q.spent, ready: q.ready, paused: q.paused };
  }

  /**
   * Sidebar model, see CONTRACT.md `buildOptions`.
   * @returns {import('../../data/readModel.js').BuildOption[]}
   */
  buildOptions(playerIndex) {
    const player = this.world.players[playerIndex];
    const items = [...Object.keys(BUILDINGS), ...Object.keys(UNITS)].filter((it) => this.isAllowed(playerIndex, it));
    return items.map((item) => {
      const def = itemDef(item);
      const category = categoryOf(item);
      const q = player.queues[category];
      const missing = this.missingStructures(playerIndex, item);
      const blockedBy = this.blockedBy(playerIndex, item);
      const queued = q.items.filter((x) => x === item).length;
      const current = q.items[0] === item;
      return {
        item,
        category,
        name: def.name,
        cost: def.cost,
        prerequisitesMet: missing.length === 0,
        missing,
        canQueue: blockedBy === null,
        blockedBy,
        queued,
        progress: current ? Math.min(1, q.spent / def.cost) : 0,
        ready: category === CATEGORY.STRUCTURE && current && q.ready,
        paused: current && q.paused,
      };
    });
  }

  /** Whether structure `item` can be placed with its top-left at (tx,ty) by player. */
  canPlace(playerIndex, item, tx, ty) {
    const world = this.world;
    const def = BUILDINGS[item];
    if (!def) return false;
    const [w, h] = def.size;
    if (!world.map.footprintFree(tx, ty, w, h, { explored: world.players[playerIndex].fog.explored })) return false;
    for (const u of world.units) {
      if (!u.dead && !u.isAir && !u.isDropship && u.x >= tx && u.x < tx + w && u.y >= ty && u.y < ty + h) return false;
    }
    for (const b of world.buildings) {
      if (b.dead || b.owner !== playerIndex) continue;
      if (b.def.wall && !def.wall) continue;
      const gapX = Math.max(b.tx - (tx + w), tx - (b.tx + b.w), 0);
      const gapY = Math.max(b.ty - (ty + h), ty - (b.ty + b.h), 0);
      if (Math.max(gapX, gapY) <= PLACEMENT_RANGE) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- commands

  /** @returns {boolean} whether the item was queued */
  queue(playerIndex, item) {
    const world = this.world;
    if (!this.canQueue(playerIndex, item)) return false;
    const category = categoryOf(item);
    const q = world.players[playerIndex].queues[category];
    q.items.push(item);
    if (q.items.length === 1) {
      q.spent = 0;
      q.ready = false;
    }
    world.emit(EVENT.PRODUCTION_STARTED, { owner: playerIndex, item, category });
    return true;
  }

  /** Cancels the most recently queued instance of item (refunding money spent). */
  cancel(playerIndex, item) {
    const category = categoryOf(item);
    if (!category) return false;
    const player = this.world.players[playerIndex];
    const q = player.queues[category];
    const idx = q.items.lastIndexOf(item);
    if (idx < 0) return false;
    if (idx === 0) {
      player.credits += q.spent;
      q.spent = 0;
      q.ready = false;
      q.paused = false;
    }
    q.items.splice(idx, 1);
    return true;
  }

  /** Places a finished structure. @returns {import('../entities/Building.js').Building|null} */
  place(playerIndex, item, tx, ty) {
    const world = this.world;
    const q = world.players[playerIndex].queues.structure;
    if (!q.ready || q.items[0] !== item) return null;
    if (!this.canPlace(playerIndex, item, tx, ty)) return null;
    const b = world.addBuilding(item, playerIndex, tx, ty, { complete: false });
    q.items.shift();
    q.ready = false;
    q.spent = 0;
    world.stats[playerIndex].buildingsBuilt++;
    world.emit(EVENT.BUILDING_PLACED, { id: b.id, entityType: b.type, owner: playerIndex, tx, ty, w: b.w, h: b.h });
    return b;
  }

  // ---------------------------------------------------------------- update

  update(dt) {
    const world = this.world;
    for (const b of world.buildings) {
      if (b.dead) continue;
      if (b.def.produces) b.producing = false; // factories are ours; repair pads belong to the EconomySystem
      if (b.buildProgress < 1) this.construct(b, dt);
    }
    for (const player of world.players) {
      if (player.defeated) continue;
      for (const c of CATEGORIES) this.advanceQueue(player, c, dt);
    }
  }

  construct(b, dt) {
    const world = this.world;
    b.buildProgress = Math.min(1, b.buildProgress + dt / CONSTRUCTION_TIME);
    if (b.buildProgress < 1) return;
    world.emit(EVENT.BUILDING_COMPLETED, { id: b.id, entityType: b.type, owner: b.owner });
    world.structuresChanged();
    if (b.def.freeUnit) this.spawnFromBuilding(b, b.def.freeUnit);
  }

  advanceQueue(player, category, dt) {
    const world = this.world;
    const q = player.queues[category];
    if (q.items.length === 0) {
      q.paused = false;
      return;
    }
    if (category === CATEGORY.STRUCTURE && q.ready) return;
    const producers = world.buildings.filter((b) => !b.dead && b.owner === player.index && b.complete && b.type === PRODUCTION_CATEGORIES[category]);
    if (producers.length === 0) {
      q.paused = true;
      return;
    }
    const item = q.items[0];
    const def = itemDef(item);
    if (q.spent < def.cost) {
      const power = player.powerUsed > player.powerProduced ? Math.max(0.35, player.powerProduced / Math.max(1, player.powerUsed)) : 1;
      const multi = Math.min(1.9, 1 + 0.3 * (producers.length - 1));
      const rate = (def.cost / def.buildTime) * power * multi;
      const pay = Math.min(rate * dt, def.cost - q.spent);
      if (player.credits >= pay) {
        player.credits -= pay;
        q.spent += pay;
        q.paused = false;
      } else {
        q.paused = true;
        if (world.throttle(`funds:${player.index}`, FUNDS_WARNING_THROTTLE)) world.emit(EVENT.INSUFFICIENT_FUNDS, { owner: player.index });
        return;
      }
    }
    producers[0].producing = true;
    if (q.spent < def.cost - 1e-6) return;
    q.spent = def.cost;
    if (category === CATEGORY.STRUCTURE) {
      q.ready = true;
      world.emit(EVENT.PRODUCTION_COMPLETED, { owner: player.index, item, category });
      return;
    }
    const producer = producers[(world.tick + q.items.length) % producers.length];
    const unit = this.spawnFromBuilding(producer, item, { countAsBuilt: true });
    if (unit) {
      q.items.shift();
      q.spent = 0;
      world.emit(EVENT.PRODUCTION_COMPLETED, { owner: player.index, item, category });
    }
  }

  /** Moves a freshly rolled-out unit a few tiles away from its building so the exit stays clear. */
  sendToRally(unit, b) {
    const world = this.world;
    const map = world.map;
    const spawnTile = map.tileIndexAt(unit.x, unit.y);
    const ang = Math.atan2(unit.y - b.y, unit.x - b.x);
    const rally = nearestFreeTile(world, unit.x + Math.cos(ang) * 2.5, unit.y + Math.sin(ang) * 2.5, unit.def.move, 3, (i) => i === spawnTile);
    if (rally < 0) return;
    const r = map.tileCenter(rally);
    unit.order = { type: ORDER.MOVE, x: r.x, y: r.y };
    setDestination(world, unit, rally);
  }

  /**
   * Rolls a unit out of a building (exit tile or nearest free tile) and sends it
   * a few tiles away so the exit stays clear.
   * @param {{countAsBuilt?:boolean}} [opts] countAsBuilt: count in the owner's unitsBuilt statistic
   */
  spawnFromBuilding(b, type, { countAsBuilt = false } = {}) {
    const world = this.world;
    const def = UNITS[type];
    let unit;
    if (def.move === 'air') {
      unit = spawnUnitNear(world, type, b.owner, b.x, b.y);
      setAirDestination(unit, b.x + world.rng.range(-1.5, 1.5), b.y + b.h / 2 + 1 + world.rng.range(0, 1));
    } else {
      const exit = b.def.exit || b.def.dock || [Math.floor(b.w / 2), b.h];
      unit = spawnUnitNear(world, type, b.owner, b.tx + exit[0] + 0.5, b.ty + exit[1] + 0.5, { radius: 4 });
      if (!unit) return null;
      if (!unit.isHarvester) this.sendToRally(unit, b);
    }
    unit.facing = Math.PI / 2;
    if (countAsBuilt) world.stats[b.owner].unitsBuilt++;
    world.emit(EVENT.UNIT_SPAWNED, { id: unit.id, entityType: type, owner: b.owner, x: unit.x, y: unit.y });
    return unit;
  }
}
