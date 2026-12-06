import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/data/missions.js';
import { createWorld } from '../src/sim/index.js';

test('createWorld exposes only the contract surface', () => {
  const sim = createWorld(MISSIONS[0], { difficulty: 'normal' });
  for (const k of ['tick', 'time', 'map', 'players', 'units', 'buildings', 'projectiles', 'mission', 'stats']) assert.ok(k in sim, k);
  for (const k of ['step', 'issue', 'drainEvents', 'getEntity', 'pick', 'unitsInRect', 'canPlace', 'buildOptions',
    'canDeploy', 'canAttack', 'areEnemies', 'baseCenter', 'isVisible', 'isExplored']) assert.equal(typeof sim[k], 'function', k);
  for (const k of ['emit', 'despawn', 'destroy', 'addUnit', 'addBuilding', 'commands', 'production', 'rng', 'harvesting'])
    assert.equal(sim[k], undefined, `internal ${k} hidden`);
  assert.ok(Object.isFrozen(sim));
  const t = sim.tick;
  sim.step();
  assert.equal(sim.tick, t + 1, 'read-model getters are live');
});

test('fog queries accept fractional tile coordinates', () => {
  const sim = createWorld(MISSIONS[0], { difficulty: 'normal' });
  for (let i = 0; i < 60 * 14; i++) sim.step(); // dropship has unloaded
  const mcv = sim.units.find((u) => u.owner === 0 && u.type === 'mcv');
  assert.ok(mcv);
  assert.equal(sim.isVisible(0, mcv.x, mcv.y), true);
  assert.equal(sim.isExplored(0, mcv.x + 0.3, mcv.y - 0.2), true);
  assert.equal(sim.isVisible(0, -3.5, 2), false);
});

test('canAttack applies weapon, armor and targetable rules', async () => {
  const { createTestWorld } = await import('./helpers.js');
  const { SimulationApi } = await import('../src/sim/SimulationApi.js');
  const world = createTestWorld();
  const sim = new SimulationApi(world);
  const tank = world.addUnit('tank', 0, 4.5, 4.5);
  const rocketeer = world.addUnit('rocketeer', 0, 5.5, 4.5);
  const harvester = world.addUnit('harvester', 0, 6.5, 4.5);
  const gunship = world.addUnit('gunship', 1, 8.5, 8.5);
  const dropship = world.addUnit('dropship', 1, 9.5, 9.5);
  const enemyTank = world.addUnit('tank', 1, 10.5, 4.5);
  assert.equal(sim.canAttack(tank.id, enemyTank.id), true);
  assert.equal(sim.canAttack(tank.id, gunship.id), false, 'cannon cannot hit aircraft');
  assert.equal(sim.canAttack(rocketeer.id, gunship.id), true, 'rockets hit aircraft');
  assert.equal(sim.canAttack(rocketeer.id, dropship.id), false, 'dropship is untargetable');
  assert.equal(sim.canAttack(harvester.id, enemyTank.id), false, 'unarmed');
});
