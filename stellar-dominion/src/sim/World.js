import { NEUTRAL, TICK_DT, ALTITUDE_DRAW_FACTOR } from '../data/constants.js';
import { Rng } from './core/rng.js';
import { Pathfinder } from './path/Pathfinder.js';
import { Unit } from './entities/Unit.js';
import { Building } from './entities/Building.js';
import { CommandHandler } from './commands/CommandHandler.js';
import { OrderSystem } from './systems/OrderSystem.js';
import { MovementSystem } from './systems/MovementSystem.js';
import { HarvestSystem } from './systems/HarvestSystem.js';
import { BeastSystem } from './systems/BeastSystem.js';
import { DropshipSystem } from './systems/DropshipSystem.js';
import { CombatSystem, ProjectileSystem } from './systems/CombatSystem.js';
import { ProductionSystem, createQueues } from './systems/ProductionSystem.js';
import { EconomySystem } from './systems/EconomySystem.js';
import { FogSystem } from './systems/FogSystem.js';
import { DeploySystem } from './systems/DeploySystem.js';
import { killEntity, recordLoss } from './systems/damage.js';
import { canTarget } from './systems/targeting.js';
import { enterAction } from './systems/entering.js';
import { CATEGORY } from '../data/protocol.js';

/** Altitude → upward draw offset in tiles (renderers and picking agree on this). */
export { ALTITUDE_DRAW_FACTOR };

/**
 * The simulation world: entity registry, read-model and the services the systems share.
 * Behaviour lives in the systems; World only orchestrates.
 *
 * Other layers never see this class: `createWorld()` wraps it in a `SimulationApi`
 * (src/sim/SimulationApi.js) that exposes only the contract (CONTRACT.md §1–§2).
 * Members marked @internal are for simulation systems, AI and tests only.
 */
export class World {
  /**
   * @param {import('./map/GameMap.js').GameMap} map
   * @param {{seed:number, difficulty?:string}} opts
   */
  constructor(map, opts) {
    this.map = map;
    this.tick = 0;
    this.time = 0;
    this.difficulty = opts.difficulty || 'normal';
    this.rng = new Rng(opts.seed);
    this.players = [];
    this.units = [];
    this.buildings = [];
    this.projectiles = [];
    this.stats = [];
    this.mission = null;
    this.nextId = 1;
    this.events = [];
    this.entities = new Map();
    this.attackLog = {};
    this.throttles = new Map();
    this.structureVersion = 0;
    /** Structure types that are mission targets: AI players never sell these. */
    this.protectedStructures = new Set();
    /** @type {{update(dt:number):void}[]} AI controllers, updated before the systems. */
    this.controllers = [];
    this.missionSystem = null;

    this.pathfinder = new Pathfinder(map);
    this.pathfinder.rebuildComponents();
    this.commands = new CommandHandler(this);
    this.orders = new OrderSystem(this);
    this.movement = new MovementSystem(this);
    this.harvesting = new HarvestSystem(this);
    this.deployment = new DeploySystem(this);
    this.beasts = new BeastSystem(this);
    this.dropships = new DropshipSystem(this);
    this.combat = new CombatSystem(this);
    this.projectileSystem = new ProjectileSystem(this);
    this.production = new ProductionSystem(this);
    this.economy = new EconomySystem(this);
    this.fog = new FogSystem(this);
  }

  // ------------------------------------------------------------------ setup

  /**
   * @internal Adds a player.
   * @param {{name:string, faction:string, color:string, isHuman?:boolean, team:number, credits:number,
   *          tech?:string[]|null, incomeMul?:number}} cfg
   */
  addPlayer(cfg) {
    const n = this.map.w * this.map.h;
    const p = {
      index: this.players.length,
      name: cfg.name,
      faction: cfg.faction,
      color: cfg.color,
      isHuman: !!cfg.isHuman,
      team: cfg.team,
      credits: cfg.credits,
      storage: 0,
      powerProduced: 0,
      powerUsed: 0,
      hasRadar: false,
      defeated: false,
      fog: { explored: new Uint8Array(n), visible: new Uint8Array(n), version: 0 },
      tech: cfg.tech ? new Set(cfg.tech) : null,
      incomeMul: cfg.incomeMul ?? 1,
      queues: createQueues(),
    };
    this.players.push(p);
    this.stats.push({ unitsBuilt: 0, unitsLost: 0, unitsKilled: 0, buildingsBuilt: 0, buildingsLost: 0, buildingsKilled: 0, harvested: 0 });
    return p;
  }

  /**
   * @internal Creates a unit at tile coords. Grid-bound units (foot/wheel/track) snap to
   * the tile centre and reserve it; air units, beasts and dropships keep their position.
   */
  addUnit(type, owner, x, y) {
    const u = new Unit(this.nextId++, type, owner, x, y);
    if (u.occupiesGrid) {
      const tile = this.map.tileIndexAt(x, y);
      const c = this.map.tileCenter(tile);
      u.tile = tile;
      u.x = c.x;
      u.y = c.y;
      if (this.map.unitAt[tile] === 0) this.map.unitAt[tile] = u.id;
    }
    u.guardX = u.x;
    u.guardY = u.y;
    u.scanTimer = this.rng.next() * 0.5;
    this.units.push(u);
    this.entities.set(u.id, u);
    return u;
  }

  /** @internal Creates a building with its top-left at (tx,ty). */
  addBuilding(type, owner, tx, ty, opts = {}) {
    const b = new Building(this.nextId++, type, owner, tx, ty);
    b.buildProgress = opts.complete ? 1 : 0;
    const map = this.map;
    for (const i of b.tiles(map.w)) {
      map.buildingAt[i] = b.id;
      map.walkableBuilding[i] = b.def.walkable ? 1 : 0;
    }
    b.scanTimer = this.rng.next() * 0.4;
    this.buildings.push(b);
    this.entities.set(b.id, b);
    this.structuresChanged();
    return b;
  }

  // ------------------------------------------------------------------ services

  /**
   * @internal Queues a simulation event (type from EVENT in src/data/protocol.js;
   * entity types travel in `entityType`).
   */
  emit(type, payload = {}) {
    const e = { ...payload, type };
    this.events.push(e);
    if (this.missionSystem) this.missionSystem.noteEvent(e);
  }

  /** @internal Returns true (and records the time) at most once every `seconds` per key. */
  throttle(key, seconds) {
    const last = this.throttles.get(key);
    if (last !== undefined && this.time - last < seconds) return false;
    this.throttles.set(key, this.time);
    return true;
  }

  areEnemies(a, b) {
    if (a === b) return false;
    if (a === NEUTRAL || b === NEUTRAL) return true;
    return this.players[a].team !== this.players[b].team;
  }

  incomeMultiplier(owner) {
    return this.players[owner]?.incomeMul ?? 1;
  }

  structuresChanged() {
    this.structureVersion++;
  }

  /**
   * @internal Number of structures of a type owned by `owner`.
   * @param {{completeOnly?:boolean}} [opts] completeOnly: ignore structures under construction
   */
  countBuildings(owner, type, { completeOnly = false } = {}) {
    let n = 0;
    for (const b of this.buildings) {
      if (!b.dead && b.owner === owner && b.type === type && (!completeOnly || b.complete)) n++;
    }
    return n;
  }

  /** Centre of a player's base (construction yard, else any structure, else start zone). */
  baseCenter(owner) {
    let any = null;
    for (const b of this.buildings) {
      if (b.dead || b.owner !== owner) continue;
      if (b.def.produces === CATEGORY.STRUCTURE || b.def.hq) return { x: b.x, y: b.y };
      if (!any && !b.def.wall) any = b;
    }
    if (any) return { x: any.x, y: any.y };
    const z = this.map.zones[owner] || this.map.zones[0];
    return { x: z.x + 0.5, y: z.y + 0.5 };
  }

  /**
   * @internal The single removal path: marks the entity dead and clears every grid and
   * registration that refers to it (occupancy, harvest claims, refinery links).
   * Events and statistics are the caller's business (see despawn / killEntity / consumeUnit).
   */
  removeEntity(e) {
    if (e.dead) return;
    e.dead = true;
    const map = this.map;
    if (e.kind === 'unit') {
      if (e.tile >= 0 && map.unitAt[e.tile] === e.id) map.unitAt[e.tile] = 0;
      if (e.nextTile >= 0 && map.unitAt[e.nextTile] === e.id) map.unitAt[e.nextTile] = 0;
      this.harvesting.detach(e);
      return;
    }
    for (const i of e.tiles(map.w)) {
      if (map.buildingAt[i] === e.id) {
        map.buildingAt[i] = 0;
        map.walkableBuilding[i] = 0;
      }
    }
    if (e.def.dock) this.harvesting.onRefineryRemoved(e.id);
    this.structuresChanged();
  }

  /** @internal Removes an entity without destruction events (sold, deployed, consumed, departed). */
  despawn(e) {
    this.removeEntity(e);
  }

  /** @internal Destroys an entity with full destruction events (no killer credited). */
  destroy(e) {
    killEntity(this, e, NEUTRAL, null);
  }

  /** @internal A unit devoured by a planet beast: death event and statistics, no explosion. */
  consumeUnit(v, killerOwner) {
    if (v.dead) return;
    v.hp = 0;
    this.removeEntity(v);
    recordLoss(this, v, killerOwner);
  }

  // ------------------------------------------------------------------ public API

  /** Advances the simulation by exactly one TICK_DT. */
  step() {
    const dt = TICK_DT;
    for (const c of this.controllers) c.update(dt);
    this.orders.update(dt);
    this.harvesting.update(dt);
    this.movement.update(dt);
    this.beasts.update(dt);
    this.dropships.update(dt);
    this.combat.update(dt);
    this.projectileSystem.update(dt);
    this.production.update(dt);
    this.economy.update(dt);
    this.fog.update();
    if (this.missionSystem) this.missionSystem.update(dt);
    this.cleanup();
    this.tick++;
    this.time = this.tick * dt;
  }

  cleanup() {
    if (this.units.some((u) => u.dead)) {
      for (const u of this.units) if (u.dead) this.entities.delete(u.id);
      this.units = this.units.filter((u) => !u.dead);
    }
    if (this.buildings.some((b) => b.dead)) {
      for (const b of this.buildings) if (b.dead) this.entities.delete(b.id);
      this.buildings = this.buildings.filter((b) => !b.dead);
    }
  }

  /** @returns {boolean} accepted */
  issue(player, command) {
    return this.commands.issue(player, command);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  getEntity(id) {
    if (!id) return null;
    const e = this.entities.get(id);
    return e && !e.dead ? e : null;
  }

  /** Topmost unit (air first) or building at tile coords. */
  pick(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const u of this.units) {
      if (u.dead || u.submerged || u.isDropship) continue;
      const vy = u.y - u.z * ALTITUDE_DRAW_FACTOR;
      const d = Math.hypot(u.x - x, vy - y);
      const r = u.isAir ? 0.65 : u.isBeast ? 0.9 : 0.55;
      if (d > r) continue;
      const score = d - (u.isAir ? 1 : 0);
      if (score < bestD) {
        bestD = score;
        best = u;
      }
    }
    if (best) return best;
    if (x < 0 || y < 0 || x >= this.map.w || y >= this.map.h) return null;
    return this.getEntity(this.map.buildingAt[this.map.idx(Math.floor(x), Math.floor(y))]);
  }

  /** Units (of `owner`, if given) whose visual position lies inside the rectangle. */
  unitsInRect(x0, y0, x1, y1, owner) {
    const ax = Math.min(x0, x1);
    const bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1);
    const by = Math.max(y0, y1);
    return this.units.filter((u) => {
      if (u.dead || u.isDropship || (owner !== undefined && u.owner !== owner)) return false;
      const vy = u.y - u.z * ALTITUDE_DRAW_FACTOR;
      return u.x >= ax && u.x <= bx && vy >= ay && vy <= by;
    });
  }

  /** Whether structure `item` can be placed with its top-left at (tx,ty). */
  canPlace(player, item, tx, ty) {
    return this.production.canPlace(player, item, tx, ty);
  }

  buildOptions(player) {
    return this.production.buildOptions(player);
  }

  /** Whether an MCV unit could deploy where it stands. */
  canDeploy(unitId) {
    return this.deployment.canDeploy(this.getEntity(unitId));
  }

  /** Whether the unit's weapon can engage the target at all (air/ground and warhead rules). */
  canAttack(unitId, targetId) {
    const u = this.getEntity(unitId);
    if (!u || u.kind !== 'unit' || !u.weapon) return false;
    return canTarget(u.weapon, this.getEntity(targetId));
  }

  /** Whether the unit may enter the building (dock at refinery, repair pad, engineer capture). */
  canEnter(unitId, targetId) {
    return enterAction(this, this.getEntity(unitId), this.getEntity(targetId)) !== null;
  }

  /** Fog query; coordinates may be fractional (tile = floor). */
  isVisible(player, x, y) {
    return this._fogAt(this.players[player].fog.visible, x, y);
  }

  /** Fog query; coordinates may be fractional (tile = floor). */
  isExplored(player, x, y) {
    return this._fogAt(this.players[player].fog.explored, x, y);
  }

  _fogAt(layer, x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!this.map.inBounds(tx, ty)) return false;
    return layer[this.map.idx(tx, ty)] === 1;
  }
}
