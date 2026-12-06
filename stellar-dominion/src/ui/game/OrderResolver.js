// Translates "what is under the cursor" + "what is selected" into a context order:
// the cursor to show and the simulation commands a left click issues (C&C1 one-button
// control). Pure decision logic – it never mutates the world.

import { UNITS } from '../../data/units.js';
import { COMMAND } from '../../data/protocol.js';

/** True for structures (entities carry `kind`: 'unit' | 'building'). */
export const isBuilding = (e) => !!e && e.kind === 'building';

const special = (u) => UNITS[u.type]?.special;

/**
 * @typedef {import('../../data/readModel.js').UnitView} UnitView
 * @typedef {import('../../data/readModel.js').Entity} Entity
 * @typedef {Pick<import('../../sim/index.js').Simulation,
 *   'map'|'areEnemies'|'canAttack'|'canDeploy'|'canEnter'|'isExplored'>} OrderWorld
 *   the slice of the simulation API the resolver queries
 */

/**
 * @typedef {object} Order
 * @property {string} cursor          gfx cursor kind
 * @property {import('../../data/protocol.js').Command[]} commands sim commands to issue on click
 * @property {'move'|'attack'|null} ack acknowledgement sound
 * @property {Entity|null} select     entity to select instead of ordering
 */

/**
 * Decide the context order.
 * @param {OrderWorld} world
 * @param {number} player local player
 * @param {UnitView[]} units selected own units
 * @param {Entity|null} target visible entity under the cursor
 * @param {{x:number,y:number}} tile cursor position in tile coords
 * @returns {Order}
 */
export function resolveOrder(world, player, units, target, tile) {
  const ids = units.map((u) => u.id);
  const none = (cursor = 'default') => ({ cursor, commands: [], ack: null, select: null });
  const selectIt = (e) => ({ cursor: 'select', commands: [], ack: null, select: e });

  if (units.length === 0) return target ? selectIt(target) : none();

  if (target && target.owner === player) {
    if (!isBuilding(target)) {
      if (units.length === 1 && units[0].id === target.id && special(target) === 'deploy') {
        return world.canDeploy(target.id)
          ? { cursor: 'deploy', commands: [{ type: COMMAND.DEPLOY, id: target.id }], ack: 'move', select: null }
          : none('nope');
      }
      return selectIt(target);
    }
    if (units.some((u) => world.canEnter(u.id, target.id))) {
      return { cursor: 'enter', commands: [{ type: COMMAND.ENTER, ids, targetId: target.id }], ack: 'move', select: null };
    }
    return selectIt(target);
  }

  if (target && world.areEnemies(player, target.owner)) {
    const capture = isBuilding(target) && units.some((u) => world.canEnter(u.id, target.id));
    if (capture) return { cursor: 'enter', commands: [{ type: COMMAND.ATTACK, ids, targetId: target.id }], ack: 'attack', select: null };
    if (units.some((u) => world.canAttack(u.id, target.id))) {
      return { cursor: 'attack', commands: [{ type: COMMAND.ATTACK, ids, targetId: target.id }], ack: 'attack', select: null };
    }
    return none('nope');
  }

  if (target) return selectIt(target); // allied entity

  const map = world.map;
  if (tile.x < 0 || tile.y < 0 || tile.x >= map.w || tile.y >= map.h) return none('nope');
  const tx = Math.floor(tile.x), ty = Math.floor(tile.y);
  const hasResource = map.resource[ty * map.w + tx] > 0 && world.isExplored(player, tx, ty);
  if (hasResource && units.some((u) => special(u) === 'harvest')) {
    return { cursor: 'harvest', commands: [{ type: COMMAND.HARVEST, ids, x: tile.x, y: tile.y }], ack: 'move', select: null };
  }
  return { cursor: 'move', commands: [{ type: COMMAND.MOVE, ids, x: tile.x, y: tile.y }], ack: 'move', select: null };
}

/**
 * Attack-move variant: ground clicks become attackMove orders.
 * @param {OrderWorld} world @param {number} player @param {UnitView[]} units
 * @param {Entity|null} target @param {{x:number,y:number}} tile
 * @returns {Order}
 */
export function resolveAttackMove(world, player, units, target, tile) {
  if (units.length === 0) return { cursor: 'nope', commands: [], ack: null, select: null };
  if (target && world.areEnemies(player, target.owner)) return resolveOrder(world, player, units, target, tile);
  const map = world.map;
  if (tile.x < 0 || tile.y < 0 || tile.x >= map.w || tile.y >= map.h) return { cursor: 'nope', commands: [], ack: null, select: null };
  return { cursor: 'attack', commands: [{ type: COMMAND.ATTACK_MOVE, ids: units.map((u) => u.id), x: tile.x, y: tile.y }], ack: 'attack', select: null };
}
