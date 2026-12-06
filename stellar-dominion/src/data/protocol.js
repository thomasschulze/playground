// The simulation protocol: every command the sim accepts and every event it emits.
// Shared by all layers (sim emits/handles, gfx/audio/ui consume). Use these constants
// instead of string literals so a typo fails loudly at import time, not silently at runtime.
// Event names are past-tense facts; the few *alerts* describe a current condition.

/** Simulation event types (`world.drainEvents()[i].type`). */
export const EVENT = Object.freeze({
  // combat
  WEAPON_FIRED: 'weaponFired',
  WEAPON_IMPACTED: 'weaponImpacted',
  EXPLODED: 'exploded',
  UNIT_DIED: 'unitDied',
  BUILDING_DESTROYED: 'buildingDestroyed',
  // base & production
  BUILDING_PLACED: 'buildingPlaced',
  BUILDING_COMPLETED: 'buildingCompleted',
  PRODUCTION_STARTED: 'productionStarted',
  PRODUCTION_COMPLETED: 'productionCompleted',
  UNIT_SPAWNED: 'unitSpawned',
  HARVEST_UNLOADED: 'harvestUnloaded',
  DEPLOYED: 'deployed',
  DEPLOY_FAILED: 'deployFailed',
  SOLD: 'sold',
  CAPTURED: 'captured',
  // alerts (throttled by the sim)
  UNDER_ATTACK: 'underAttack',
  LOW_POWER: 'lowPower',
  SILOS_NEEDED: 'silosNeeded',
  INSUFFICIENT_FUNDS: 'insufficientFunds',
  // planet & orbit
  BEAST_SURFACED: 'beastSurfaced',
  BEAST_ATE: 'beastAte',
  DROPSHIP_ARRIVED: 'dropshipArrived',
  DROPSHIP_LANDED: 'dropshipLanded',
  DROPSHIP_DEPARTED: 'dropshipDeparted',
  REINFORCEMENTS_ARRIVED: 'reinforcementsArrived',
  // mission
  MESSAGE_POSTED: 'messagePosted',
  OBJECTIVE_COMPLETED: 'objectiveCompleted',
  MISSION_WON: 'missionWon',
  MISSION_LOST: 'missionLost',
  PLAYER_DEFEATED: 'playerDefeated',
});

/** All event type strings, in declaration order (a frozen array: truly immutable, unlike a Set). */
export const EVENT_TYPES = Object.freeze(Object.values(EVENT));
const EVENT_TYPE_SET = new Set(EVENT_TYPES);
/** Whether `type` is one of the declared simulation event types. */
export function isEventType(type) {
  return EVENT_TYPE_SET.has(type);
}

/** Command types accepted by `world.issue(player, command)`. */
export const COMMAND = Object.freeze({
  MOVE: 'move',
  ATTACK_MOVE: 'attackMove',
  ATTACK: 'attack',
  STOP: 'stop',
  HARVEST: 'harvest',
  ENTER: 'enter',
  DEPLOY: 'deploy',
  BUILD: 'build',
  CANCEL: 'cancel',
  PLACE: 'place',
  SELL: 'sell',
  SET_REPAIR: 'setRepair',
});

/** Production categories (`buildOptions()[i].category`, production events). */
export const CATEGORY = Object.freeze({
  STRUCTURE: 'structure',
  INFANTRY: 'infantry',
  VEHICLE: 'vehicle',
  AIR: 'air',
});
/** All categories in sidebar order. */
export const CATEGORIES = Object.freeze(Object.values(CATEGORY));

/** `messagePosted.kind` – how the mission message should be presented. */
export const MESSAGE_KIND = Object.freeze({ HINT: 'hint', OBJECTIVE: 'objective', WARNING: 'warning' });

/** `world.mission.status`. */
export const MISSION_STATUS = Object.freeze({ RUNNING: 'running', WON: 'won', LOST: 'lost' });

/** `missionLost.reason`. */
export const LOSS_REASON = Object.freeze({
  DEFEAT: 'defeat',             // no structures and no units able to build left
});

/** Why a sidebar item cannot be queued right now (`buildOptions()[i].blockedBy`). */
export const BLOCKED_BY = Object.freeze({
  PREREQUISITES: 'prerequisites',   // see `missing` for the structure types
  QUEUE_FULL: 'queueFull',
  STRUCTURE_IN_PROGRESS: 'structureInProgress',
});

/**
 * @typedef {'prerequisites'|'queueFull'|'structureInProgress'} BlockedBy
 * @typedef {'running'|'won'|'lost'} MissionStatus
 * @typedef {'hint'|'objective'|'warning'} MessageKind
 */

// ---------------------------------------------------------------------------- commands
/**
 * @typedef {{type:'move'|'attackMove', ids:number[], x:number, y:number}} MoveCommand  destination in tile coords
 * @typedef {{type:'attack', ids:number[], targetId:number}} AttackCommand
 * @typedef {{type:'stop', ids:number[]}} StopCommand
 * @typedef {{type:'harvest', ids:number[], x:number, y:number}} HarvestCommand
 * @typedef {{type:'enter', ids:number[], targetId:number}} EnterCommand  engineer→enemy building, harvester→refinery, vehicle→repair pad
 * @typedef {{type:'deploy', id:number}} DeployCommand
 * @typedef {{type:'build'|'cancel', item:string}} ProductionCommand
 * @typedef {{type:'place', item:string, tx:number, ty:number}} PlaceCommand
 * @typedef {{type:'sell', id:number}} SellCommand
 * @typedef {{type:'setRepair', id:number, enabled:boolean}} SetRepairCommand
 * @typedef {MoveCommand|AttackCommand|StopCommand|HarvestCommand|EnterCommand|DeployCommand
 *          |ProductionCommand|PlaceCommand|SellCommand|SetRepairCommand} Command
 */

// ---------------------------------------------------------------------------- events
/**
 * Every event carries `type`. `owner` is always the player the event is *about*
 * (the subject); entity kinds travel in `entityType`, buildable kinds in `item`.
 *
 * @typedef {{type:'weaponFired', sourceId:number, weapon:string, x:number, y:number, targetX:number, targetY:number, owner:number}} WeaponFiredEvent  muzzle (x,y) and target position, float tile coords
 * @typedef {{type:'weaponImpacted', weapon:string, warhead:string, x:number, y:number, splash:number}} WeaponImpactedEvent
 * @typedef {{type:'exploded', x:number, y:number, size:1|2|3|4, owner:number}} ExplodedEvent
 * @typedef {{type:'unitDied', id:number, entityType:string, owner:number, x:number, y:number, killerOwner:number}} UnitDiedEvent
 * @typedef {{type:'buildingDestroyed', id:number, entityType:string, owner:number, tx:number, ty:number, w:number, h:number, killerOwner:number}} BuildingDestroyedEvent
 * @typedef {{type:'buildingPlaced', id:number, entityType:string, owner:number, tx:number, ty:number, w:number, h:number}} BuildingPlacedEvent  footprint: integer top-left tile + size
 * @typedef {{type:'buildingCompleted', id:number, entityType:string, owner:number}} BuildingCompletedEvent
 * @typedef {'structure'|'infantry'|'vehicle'|'air'} Category
 * @typedef {{type:'productionStarted'|'productionCompleted', owner:number, item:string, category:Category}} ProductionEvent
 * @typedef {{type:'unitSpawned', id:number, entityType:string, owner:number, x:number, y:number}} UnitSpawnedEvent
 * @typedef {{type:'harvestUnloaded', owner:number, amount:number, x:number, y:number}} HarvestUnloadedEvent
 * @typedef {{type:'deployed', owner:number, id:number, x:number, y:number}} DeployedEvent
 * @typedef {{type:'deployFailed', owner:number}} DeployFailedEvent
 * @typedef {{type:'sold', owner:number, entityType:string, tx:number, ty:number, w:number, h:number}} SoldEvent
 * @typedef {{type:'captured', id:number, entityType:string, owner:number, previousOwner:number}} CapturedEvent  owner = new owner
 * @typedef {{type:'underAttack', owner:number, targetId:number, x:number, y:number, targetKind:'unit'|'building', isHarvester:boolean}} UnderAttackEvent
 * @typedef {{type:'lowPower'|'silosNeeded'|'insufficientFunds', owner:number}} AlertEvent
 * @typedef {{type:'beastSurfaced', id:number, x:number, y:number}} BeastSurfacedEvent
 * @typedef {{type:'beastAte', id:number, x:number, y:number, victimEntityType:string, victimOwner:number}} BeastAteEvent
 * @typedef {{type:'dropshipArrived'|'dropshipLanded', id:number, x:number, y:number, owner:number}} DropshipEvent
 * @typedef {{type:'dropshipDeparted', id:number, owner:number}} DropshipDepartedEvent
 * @typedef {{type:'reinforcementsArrived', owner:number}} ReinforcementsArrivedEvent
 * @typedef {{type:'messagePosted', text:string, kind:'hint'|'objective'|'warning'}} MessagePostedEvent
 * @typedef {{type:'objectiveCompleted', index:number}} ObjectiveCompletedEvent
 * @typedef {{type:'missionWon'}} MissionWonEvent
 * @typedef {{type:'missionLost', reason:'defeat'}} MissionLostEvent
 * @typedef {{type:'playerDefeated', owner:number}} PlayerDefeatedEvent
 * @typedef {WeaponFiredEvent|WeaponImpactedEvent|ExplodedEvent|UnitDiedEvent|BuildingDestroyedEvent
 *          |BuildingPlacedEvent|BuildingCompletedEvent|ProductionEvent|UnitSpawnedEvent|HarvestUnloadedEvent
 *          |DeployedEvent|DeployFailedEvent|SoldEvent|CapturedEvent|UnderAttackEvent|AlertEvent
 *          |BeastSurfacedEvent|BeastAteEvent|DropshipEvent|DropshipDepartedEvent|ReinforcementsArrivedEvent
 *          |MessagePostedEvent|ObjectiveCompletedEvent|MissionWonEvent|MissionLostEvent|PlayerDefeatedEvent} SimEvent
 */
