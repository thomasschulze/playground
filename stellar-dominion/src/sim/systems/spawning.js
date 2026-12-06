import { UNITS } from '../../data/units.js';
import { nearestFreeTile } from './navigation.js';

/**
 * The one way new units enter play (factories, dropships, mission setup).
 * Air units appear at (x, y); ground units on the nearest free tile their movement
 * class can stand on. A new harvester starts harvesting right away.
 *
 * @param {import('../World.js').World} world
 * @param {string} type unit type
 * @param {number} owner
 * @param {number} x tile coords
 * @param {number} y tile coords
 * @param {{radius?:number, reject?:(tileIndex:number) => boolean}} [opts] search radius (tiles) and tiles to skip
 * @returns {import('../entities/Unit.js').Unit|null} null when no free tile was found
 */
export function spawnUnitNear(world, type, owner, x, y, { radius = 6, reject = null } = {}) {
  const def = UNITS[type];
  let unit;
  if (def.move === 'air') {
    unit = world.addUnit(type, owner, x, y);
  } else {
    const tile = nearestFreeTile(world, x, y, def.move, radius, reject);
    if (tile < 0) return null;
    const at = world.map.tileCenter(tile);
    unit = world.addUnit(type, owner, at.x, at.y);
  }
  if (unit.isHarvester) world.harvesting.activate(unit);
  return unit;
}
