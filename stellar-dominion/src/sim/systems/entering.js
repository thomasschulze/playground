// The single rule for "unit may enter that building" (used by the enter/attack commands
// and by the public canEnter query the UI uses for its cursor).

/** What entering means for a unit/building pair. */
export const ENTER_ACTION = Object.freeze({
  DOCK: 'dock',       // harvester unloads at an own refinery
  REPAIR: 'repair',   // vehicle drives onto an own repair pad
  CAPTURE: 'capture', // engineer takes over a hostile building
});

/**
 * @param {import('../World.js').World} world
 * @param {object} unit live unit
 * @param {object} target live entity
 * @returns {'dock'|'repair'|'capture'|null} null when the unit cannot enter the target
 */
export function enterAction(world, unit, target) {
  if (!unit || !target || unit.kind !== 'unit' || target.kind !== 'building' || target.dead) return null;
  const own = target.owner === unit.owner;
  if (unit.isHarvester && own && target.def.dock) return ENTER_ACTION.DOCK;
  if (unit.isVehicle && own && target.def.special === 'repair') return ENTER_ACTION.REPAIR;
  if (unit.def.special === 'capture' && world.areEnemies(unit.owner, target.owner)) return ENTER_ACTION.CAPTURE;
  return null;
}
