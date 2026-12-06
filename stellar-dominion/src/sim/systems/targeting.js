import { WARHEAD_VS_ARMOR } from '../../data/weapons.js';
import { distanceTo } from './navigation.js';

/** Whether a weapon can engage an entity at all (air/ground rules, armour immunity). */
export function canTarget(weapon, target) {
  if (!weapon || !target || !target.targetable) return false;
  const isAir = target.kind === 'unit' && target.isAir;
  if (isAir ? !weapon.air : !weapon.ground) return false;
  return (WARHEAD_VS_ARMOR[weapon.warhead][target.armor] ?? 0) > 0;
}

/** Centre-to-centre distance (used for minimum range). */
export function centreDistance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Whether `target` is inside the weapon envelope of `shooter`. */
export function inWeaponRange(shooter, target, weapon) {
  const edge = shooter.kind === 'building' ? buildingEdgeDistance(shooter, target) : distanceTo(shooter, target);
  if (edge > weapon.range) return false;
  return weapon.minRange <= 0 || centreDistance(shooter, target) >= weapon.minRange;
}

function buildingEdgeDistance(building, target) {
  // turrets: measured from the building centre (sizes are 1x1 / 3x3)
  return target.kind === 'building'
    ? Math.max(0, centreDistance(building, target) - (target.w + target.h) / 4)
    : Math.max(0, centreDistance(building, target) - (building.w - 1) / 2);
}

/**
 * Best hostile target for a shooter within `radius` tiles.
 * Prefers armed units, then structures; walls last.
 * @param {import('../World.js').World} world
 */
export function findTarget(world, shooter, radius) {
  const weapon = shooter.weapon;
  if (!weapon) return null;
  let best = null;
  let bestScore = Infinity;
  const units = world.units;
  for (let i = 0; i < units.length; i++) {
    const o = units[i];
    if (!o.targetable || !world.areEnemies(shooter.owner, o.owner)) continue;
    if (!canTarget(weapon, o)) continue;
    const d = Math.hypot(o.x - shooter.x, o.y - shooter.y);
    if (d > radius) continue;
    if (weapon.minRange > 0 && d < weapon.minRange) continue;
    const score = d - (o.weapon ? 1.2 : 0) + (o.isBeast ? 2 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = o;
    }
  }
  const buildings = world.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.dead || !world.areEnemies(shooter.owner, b.owner)) continue;
    if (!canTarget(weapon, b)) continue;
    const d = shooter.kind === 'building' ? centreDistance(shooter, b) - (b.w + b.h) / 4 : distanceTo(shooter, b);
    if (d > radius) continue;
    const score = d + (b.def.wall ? 6 : 2) - (b.weapon ? 1.5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}
