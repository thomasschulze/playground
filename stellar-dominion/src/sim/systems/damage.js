import { WARHEAD_VS_ARMOR } from '../../data/weapons.js';
import { NEUTRAL } from '../../data/constants.js';
import { canTarget } from './targeting.js';
import { EVENT } from '../../data/protocol.js';

const UNDER_ATTACK_THROTTLE = 8;
const EXPLOSION_SIZE = { inf: 1, light: 2, heavy: 3, air: 2 };

/**
 * Applies weapon damage to an entity, handling armour, retaliation,
 * attack notifications and destruction.
 * @param {import('../World.js').World} world
 * @param {object} target unit or building
 * @param {number} rawDamage
 * @param {string} warhead
 * @param {object|null} attacker entity that caused the damage (may be dead)
 * @param {number} attackerOwner
 */
export function applyDamage(world, target, rawDamage, warhead, attacker, attackerOwner) {
  if (target.dead) return;
  const mul = WARHEAD_VS_ARMOR[warhead]?.[target.armor] ?? 1;
  if (mul <= 0) return;
  target.hp -= rawDamage * mul;
  notifyAttacked(world, target, attacker, attackerOwner);
  if (target.kind === 'unit' && target.def.squad > 1) {
    target.squad = Math.max(1, Math.ceil((Math.max(0, target.hp) / target.maxHp) * target.def.squad));
  }
  if (target.hp <= 0) killEntity(world, target, attackerOwner, attacker);
}

function notifyAttacked(world, target, attacker, attackerOwner) {
  const owner = target.owner;
  if (owner === NEUTRAL) {
    if (target.isBeast && target.behavior) target.behavior.hurt = true;
    return;
  }
  if (attackerOwner === owner) return;
  world.attackLog[owner] = { time: world.time, x: target.x, y: target.y, attackerId: attacker ? attacker.id : 0, targetId: target.id };
  const isHarvester = target.kind === 'unit' && target.isHarvester;
  const key = `underAttack:${owner}:${isHarvester ? 'h' : target.kind}`;
  if (world.throttle(key, UNDER_ATTACK_THROTTLE)) {
    world.emit(EVENT.UNDER_ATTACK, { owner, targetId: target.id, x: target.x, y: target.y, targetKind: target.kind, isHarvester });
  }
  // retaliation for idle armed units
  if (target.kind === 'unit' && target.weapon && attacker && !attacker.dead && !target.order && !world.getEntity(target.targetId)) {
    if (canTarget(target.weapon, attacker)) target.targetId = attacker.id;
  }
}

/**
 * Records the loss of an entity: death/destruction event plus loss and kill statistics.
 * Shared by combat deaths (killEntity) and units devoured by beasts (World.consumeUnit).
 * @param {import('../World.js').World} world
 */
export function recordLoss(world, e, killerOwner) {
  const unit = e.kind === 'unit';
  if (unit) world.emit(EVENT.UNIT_DIED, { id: e.id, entityType: e.type, owner: e.owner, x: e.x, y: e.y, killerOwner });
  else world.emit(EVENT.BUILDING_DESTROYED, { id: e.id, entityType: e.type, owner: e.owner, tx: e.tx, ty: e.ty, w: e.w, h: e.h, killerOwner });
  const lost = unit ? 'unitsLost' : 'buildingsLost';
  const killed = unit ? 'unitsKilled' : 'buildingsKilled';
  if (e.owner !== NEUTRAL) world.stats[e.owner][lost]++;
  if (killerOwner !== NEUTRAL && killerOwner !== e.owner && world.stats[killerOwner]) world.stats[killerOwner][killed]++;
}

/** Explosion size for a destroyed entity (1..4). */
function explosionSize(e) {
  if (e.kind === 'building') return Math.min(4, Math.max(2, Math.ceil((e.w * e.h) / 2)));
  return e.isBeast ? 4 : EXPLOSION_SIZE[e.armor] ?? 2;
}

/**
 * Destroys an entity: removes it from play (World.removeEntity) and emits the
 * destruction events, statistics and veterancy for the killer.
 * @param {import('../World.js').World} world
 */
export function killEntity(world, e, killerOwner = NEUTRAL, killer = null) {
  if (e.dead) return;
  e.hp = 0;
  world.removeEntity(e);
  recordLoss(world, e, killerOwner);
  if (e.kind === 'building' || e.armor !== 'inf') world.emit(EVENT.EXPLODED, { x: e.x, y: e.y, size: explosionSize(e), owner: e.owner });
  if (killer && killer.kind && !killer.dead && killerOwner !== e.owner) {
    killer.kills = (killer.kills || 0) + 1;
    killer.rank = killer.kills >= 8 ? 2 : killer.kills >= 3 ? 1 : 0;
  }
}
