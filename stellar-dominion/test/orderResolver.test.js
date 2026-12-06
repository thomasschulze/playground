import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveOrder, resolveAttackMove } from '../src/ui/game/OrderResolver.js';

/** Minimal stand-in for the simulation API: only what the resolver may use. */
function fakeWorld({ attackable = () => true, deployable = true, enterable = () => true } = {}) {
  const w = 20, h = 20;
  const resource = new Uint16Array(w * h);
  resource[5 * w + 5] = 300;
  return {
    map: { w, h, resource },
    areEnemies: (a, b) => a !== b,
    canAttack: (uid, tid) => attackable(uid, tid),
    canDeploy: () => deployable,
    canEnter: (uid, tid) => enterable(uid, tid),
    isExplored: () => true,
  };
}
const unit = (id, type, owner = 0) => ({ id, kind: 'unit', type, owner, x: 1, y: 1 });
const building = (id, type, owner = 0) => ({ id, kind: 'building', type, owner, tx: 2, ty: 2, w: 2, h: 2 });

test('attack cursor follows the sim rule (world.canAttack), not a ui copy', () => {
  const tank = unit(1, 'tank');
  const gunship = unit(9, 'gunship', 1);
  let o = resolveOrder(fakeWorld({ attackable: () => false }), 0, [tank], gunship, { x: 3, y: 3 });
  assert.equal(o.cursor, 'nope');
  assert.equal(o.commands.length, 0);
  o = resolveOrder(fakeWorld({ attackable: (u, t) => u === 1 && t === 9 }), 0, [tank], gunship, { x: 3, y: 3 });
  assert.equal(o.cursor, 'attack');
  assert.deepEqual(o.commands, [{ type: 'attack', ids: [1], targetId: 9 }]);
  assert.equal(o.ack, 'attack');
});

test('context orders: harvest, dock, deploy, move, capture', () => {
  const world = fakeWorld();
  const harv = unit(2, 'harvester');
  assert.equal(resolveOrder(world, 0, [harv], null, { x: 5.5, y: 5.5 }).cursor, 'harvest');
  assert.equal(resolveOrder(world, 0, [harv], building(3, 'refinery'), { x: 2, y: 2 }).commands[0].type, 'enter');
  assert.equal(resolveOrder(world, 0, [harv], null, { x: 8, y: 8 }).commands[0].type, 'move');
  const mcv = unit(4, 'mcv');
  assert.deepEqual(resolveOrder(world, 0, [mcv], mcv, { x: 1, y: 1 }).commands, [{ type: 'deploy', id: 4 }]);
  assert.equal(resolveOrder(fakeWorld({ deployable: false }), 0, [mcv], mcv, { x: 1, y: 1 }).cursor, 'nope');
  const eng = unit(5, 'engineer');
  const enemyPower = building(6, 'power', 1);
  assert.equal(resolveOrder(world, 0, [eng], enemyPower, { x: 2, y: 2 }).cursor, 'enter');
  assert.equal(resolveOrder(world, 0, [], enemyPower, { x: 2, y: 2 }).select, enemyPower);
  assert.equal(resolveOrder(world, 0, [harv], null, { x: -1, y: 2 }).cursor, 'nope');
  assert.equal(resolveAttackMove(world, 0, [unit(7, 'tank')], null, { x: 4, y: 4 }).commands[0].type, 'attackMove');
});

test('enter cursor follows the sim rule (world.canEnter), not a ui copy', () => {
  const tank = unit(1, 'tank');
  const ownPad = building(3, 'repairpad');
  let o = resolveOrder(fakeWorld({ enterable: () => false }), 0, [tank], ownPad, { x: 2, y: 2 });
  assert.equal(o.cursor, 'select');
  assert.equal(o.select, ownPad);
  o = resolveOrder(fakeWorld({ enterable: (u, t) => u === 1 && t === 3 }), 0, [tank], ownPad, { x: 2, y: 2 });
  assert.deepEqual(o.commands, [{ type: 'enter', ids: [1], targetId: 3 }]);
  // an engineer that may not capture (e.g. already used) gets the attack/nope path, not 'enter'
  const eng = unit(5, 'engineer');
  o = resolveOrder(fakeWorld({ enterable: () => false, attackable: () => false }), 0, [eng], building(6, 'power', 1), { x: 2, y: 2 });
  assert.equal(o.cursor, 'nope');
});
