import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestWorld, run } from './helpers.js';

test('structure production, placement rules and construction', () => {
  const world = createTestWorld({ credits: 1000 });
  world.addBuilding('cyard', 0, 4, 4, { complete: true });
  assert.equal(world.issue(0, { type: 'build', item: 'barracks' }), false, 'barracks needs power');
  assert.ok(world.issue(0, { type: 'build', item: 'power' }));
  assert.equal(world.issue(0, { type: 'build', item: 'power' }), false, 'one structure at a time');
  run(world, 10.5);
  const opt = world.buildOptions(0).find((o) => o.item === 'power');
  assert.ok(opt.ready, 'power plant ready');
  assert.equal(Math.round(world.players[0].credits), 700);
  assert.equal(world.canPlace(0, 'power', 20, 20), false, 'too far from base');
  assert.equal(world.canPlace(0, 'power', 5, 5), false, 'overlaps cyard');
  assert.ok(world.canPlace(0, 'power', 8, 4));
  assert.ok(world.issue(0, { type: 'place', item: 'power', tx: 8, ty: 4 }));
  const events = world.drainEvents().map((e) => e.type);
  assert.ok(events.includes('productionCompleted') && events.includes('buildingPlaced'));
  const b = world.buildings.find((x) => x.type === 'power');
  assert.ok(b.buildProgress < 1);
  run(world, 2);
  assert.equal(b.buildProgress, 1);
  assert.ok(world.drainEvents().some((e) => e.type === 'buildingCompleted' && e.entityType === 'power'));
  assert.ok(world.players[0].powerProduced >= 100);
});

test('unit queues, power slowdown and cancel refunds', () => {
  const world = createTestWorld({ credits: 2000 });
  world.addBuilding('cyard', 0, 4, 4, { complete: true });
  world.addBuilding('barracks', 0, 9, 4, { complete: true });
  for (let i = 0; i < 5; i++) assert.ok(world.issue(0, { type: 'build', item: 'infantry' }));
  assert.equal(world.issue(0, { type: 'build', item: 'infantry' }), false, 'queue limit 5');
  run(world, 3); // half an infantry (6 s build, but no power → slower)
  const spent = 2000 - world.players[0].credits;
  assert.ok(spent > 10 && spent < 60, `slowed by missing power (${spent})`);
  world.issue(0, { type: 'cancel', item: 'infantry' }); // removes last queued (not started) → no refund
  assert.equal(world.buildOptions(0).find((o) => o.item === 'infantry').queued, 4);
  world.addBuilding('power', 0, 4, 9, { complete: true });
  run(world, 30);
  const inf = world.units.filter((u) => u.type === 'infantry' && u.owner === 0);
  assert.ok(inf.length >= 3, `infantry produced (${inf.length})`);
  const before = world.players[0].credits;
  world.issue(0, { type: 'build', item: 'infantry' });
  run(world, 2);
  world.issue(0, { type: 'cancel', item: 'infantry' });
  const queued = world.buildOptions(0).find((o) => o.item === 'infantry').queued;
  if (queued === 0) assert.ok(Math.abs(world.players[0].credits - before) < 1, 'full refund');
});

test('insufficient funds pauses production', () => {
  const world = createTestWorld({ credits: 50 });
  world.addBuilding('cyard', 0, 4, 4, { complete: true });
  world.issue(0, { type: 'build', item: 'power' });
  run(world, 15);
  const opt = world.buildOptions(0).find((o) => o.item === 'power');
  assert.ok(opt.paused && !opt.ready);
  assert.ok(world.drainEvents().some((e) => e.type === 'insufficientFunds'));
});

test('selling refunds half and repair toggles', () => {
  const world = createTestWorld({ credits: 0 });
  const b = world.addBuilding('power', 0, 4, 4, { complete: true });
  b.hp = 250;
  assert.ok(world.issue(0, { type: 'setRepair', id: b.id, enabled: true }));
  assert.ok(b.repairing);
  world.issue(0, { type: 'setRepair', id: b.id, enabled: true }); // idempotent – no toggle
  assert.ok(b.repairing);
  world.players[0].credits = 1000;
  run(world, 3);
  assert.ok(b.hp > 250, 'repaired');
  assert.ok(world.players[0].credits < 1000, 'repair costs credits');
  const cr = world.players[0].credits;
  world.issue(0, { type: 'sell', id: b.id });
  run(world, 0.1);
  assert.equal(world.buildings.length, 0);
  assert.ok(world.players[0].credits > cr + 50);
});

test('buildOptions reports missing structures and why an item cannot be queued', () => {
  const world = createTestWorld();
  world.addBuilding('cyard', 0, 4, 4, { complete: true });
  const tank = world.buildOptions(0).find((o) => o.item === 'tank');
  assert.equal(tank.prerequisitesMet, false);
  assert.deepEqual(tank.missing, ['factory']);
  assert.equal(tank.canQueue, false);
  assert.equal(tank.blockedBy, 'prerequisites');
  const power = () => world.buildOptions(0).find((o) => o.item === 'power');
  assert.equal(power().canQueue, true);
  assert.equal(power().blockedBy, null);
  world.issue(0, { type: 'build', item: 'power' });
  assert.equal(power().prerequisitesMet, true);
  assert.equal(power().canQueue, false);
  assert.equal(power().blockedBy, 'structureInProgress');
});
