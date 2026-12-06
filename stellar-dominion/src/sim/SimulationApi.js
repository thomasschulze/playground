/**
 * The only face of the simulation that other layers see (CONTRACT.md §1–§2).
 *
 * Wraps a World and forwards the read-model fields and the contract queries/commands.
 * Sim-internal services (emit, despawn, addUnit, the systems, rng …) are not reachable
 * from here, so ui/gfx/audio cannot call into the simulation's internals.
 *
 * Honest limits of this facade: the read-model getters hand out the LIVE sim objects
 * (entities, players, map, mission) for speed – there is no copy. They are typed as
 * read-only views (data/readModel.js); writing to them is a contract violation that
 * this facade does not prevent at runtime.
 *
 * @typedef {import('../data/readModel.js').UnitView} UnitView
 * @typedef {import('../data/readModel.js').BuildingView} BuildingView
 * @typedef {import('../data/readModel.js').Entity} Entity
 * @typedef {import('../data/readModel.js').BuildOption} BuildOption
 * @typedef {import('../data/readModel.js').PlayerStats} PlayerStats
 * @typedef {import('../data/readModel.js').PlayerView} PlayerView
 * @typedef {import('../data/readModel.js').MissionView} MissionView
 */
export class SimulationApi {
  /** @param {import('./World.js').World} world */
  constructor(world) {
    /** @type {import('./World.js').World} */
    const w = world;
    // private by closure: no `api._world` back door
    /** @name SimulationApi#tick @type {number} */
    /** @name SimulationApi#time @type {number} seconds of sim time */
    /** @name SimulationApi#map @type {import('./map/GameMap.js').GameMap} read only */
    /** @name SimulationApi#players @type {ReadonlyArray<PlayerView>} */
    /** @name SimulationApi#units @type {ReadonlyArray<UnitView>} */
    /** @name SimulationApi#buildings @type {ReadonlyArray<BuildingView>} */
    /** @name SimulationApi#projectiles @type {ReadonlyArray<object>} */
    /** @name SimulationApi#mission @type {MissionView|null} */
    /** @name SimulationApi#stats @type {ReadonlyArray<PlayerStats>} indexed by player */
    Object.defineProperties(this, {
      tick: { get: () => w.tick, enumerable: true },
      time: { get: () => w.time, enumerable: true },
      map: { get: () => w.map, enumerable: true },
      players: { get: () => w.players, enumerable: true },
      units: { get: () => w.units, enumerable: true },
      buildings: { get: () => w.buildings, enumerable: true },
      projectiles: { get: () => w.projectiles, enumerable: true },
      mission: { get: () => w.mission, enumerable: true },
      stats: { get: () => w.stats, enumerable: true },
    });

    /** @type {() => void} Advances exactly one TICK_DT. */
    this.step = () => w.step();
    /**
     * Sends a command for a player.
     * @param {number} player
     * @param {import('../data/protocol.js').Command} command
     * @returns {boolean} whether the sim accepted it
     */
    this.issue = (player, command) => w.issue(player, command);
    /** @returns {import('../data/protocol.js').SimEvent[]} events since the last drain */
    this.drainEvents = () => w.drainEvents();
    /** @type {(id:number) => Entity|null} Live unit or building with that id, or null. */
    this.getEntity = (id) => w.getEntity(id);
    /** @type {(x:number, y:number) => Entity|null} Topmost unit (air first) or building at float tile coords, or null. */
    this.pick = (x, y) => w.pick(x, y);
    /** @type {(x0:number, y0:number, x1:number, y1:number, owner?:number) => UnitView[]} Units (of `owner`, if given) whose drawn position lies inside the tile rectangle. */
    this.unitsInRect = (x0, y0, x1, y1, owner) => w.unitsInRect(x0, y0, x1, y1, owner);
    /** @type {(player:number, item:string, tx:number, ty:number) => boolean} Whether structure `item` fits with its top-left at tile (tx,ty). */
    this.canPlace = (player, item, tx, ty) => w.canPlace(player, item, tx, ty);
    /** @type {(player:number) => BuildOption[]} Sidebar model (CONTRACT.md §2 `buildOptions`). */
    this.buildOptions = (player) => w.buildOptions(player);
    /** @type {(unitId:number) => boolean} Whether a deployable unit could unfold where it stands. */
    this.canDeploy = (unitId) => w.canDeploy(unitId);
    /** @type {(unitId:number, targetId:number) => boolean} Whether the unit's weapon can engage the target at all (air/ground, warhead, targetable). */
    this.canAttack = (unitId, targetId) => w.canAttack(unitId, targetId);
    /** @type {(unitId:number, targetId:number) => boolean} Whether the unit may enter the building (harvester→own refinery, vehicle→own repair pad, engineer→hostile building). */
    this.canEnter = (unitId, targetId) => w.canEnter(unitId, targetId);
    /** @type {(a:number, b:number) => boolean} Whether two owners (player index or NEUTRAL) are hostile. */
    this.areEnemies = (a, b) => w.areEnemies(a, b);
    /** @type {(owner:number) => {x:number, y:number}} Centre (tile coords) of a player's base. */
    this.baseCenter = (owner) => w.baseCenter(owner);
    /** @type {(player:number, x:number, y:number) => boolean} Fog query; coordinates may be fractional (tile = floor). */
    this.isVisible = (player, x, y) => w.isVisible(player, x, y);
    /** @type {(player:number, x:number, y:number) => boolean} Fog query; coordinates may be fractional (tile = floor). */
    this.isExplored = (player, x, y) => w.isExplored(player, x, y);
    Object.freeze(this);
  }
}
