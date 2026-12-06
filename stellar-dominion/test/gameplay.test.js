import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestWorld, run } from './helpers.js';

test('harvester mines crystals and delivers credits to the refinery', () => {
  const world = createTestWorld({ credits: 0 });
  const map = world.map;
  for (let y = 14; y < 18; y++) for (let x = 14; x < 18; x++) map.resource[map.idx(x, y)] = 800;
  world.addBuilding('cyard', 0, 2, 2, { complete: true });
  const ref = world.addBuilding('refinery', 0, 8, 8, { complete: false });
  run(world, 2); // construction completes → free harvester
  const harv = world.units.find((u) => u.type === 'harvester');
  assert.ok(harv, 'free harvester spawned');
  run(world, 90);
  assert.ok(world.stats[0].harvested >= 700, `harvested ${world.stats[0].harvested}`);
  assert.ok(world.players[0].credits >= 700);
  assert.ok(world.drainEvents().some((e) => e.type === 'harvestUnloaded'));
  assert.ok(ref.docked === null || ref.docked === harv.id);
});

test('credits are capped by storage and silosNeeded is emitted', () => {
  const world = createTestWorld({ credits: 0 });
  const map = world.map;
  for (let y = 12; y < 16; y++) for (let x = 12; x < 16; x++) map.resource[map.idx(x, y)] = 1000;
  world.addBuilding('refinery', 0, 8, 8, { complete: false });
  run(world, 2);
  world.players[0].credits = 1990; // storage 2000
  run(world, 90);
  assert.ok(world.players[0].credits <= 2000.5);
  assert.ok(world.drainEvents().some((e) => e.type === 'silosNeeded'));
});

test('tanks destroy infantry and buildings, events are emitted', () => {
  const world = createTestWorld();
  const tank = world.addUnit('tank', 0, 5.5, 5.5);
  const inf = world.addUnit('infantry', 1, 8.5, 5.5);
  run(world, 1);
  assert.equal(tank.targetId, inf.id, 'auto-acquired target');
  run(world, 30);
  assert.ok(inf.dead, 'infantry destroyed');
  const b = world.addBuilding('power', 1, 12, 4, { complete: true });
  world.issue(0, { type: 'attack', ids: [tank.id], targetId: b.id });
  run(world, 60);
  assert.ok(b.dead, 'building destroyed');
  const types = new Set(world.drainEvents().map((e) => e.type));
  for (const t of ['weaponFired', 'weaponImpacted', 'unitDied', 'buildingDestroyed', 'exploded']) assert.ok(types.has(t), t);
  assert.equal(world.stats[0].unitsKilled, 1);
  assert.equal(world.stats[0].buildingsKilled, 1);
});

test('squad size shrinks with damage; air units ignore cannons', () => {
  const world = createTestWorld();
  const inf = world.addUnit('infantry', 1, 10.5, 10.5);
  inf.hp = 60;
  world.combat.update(0);
  const tank = world.addUnit('tank', 0, 10.5, 12.5);
  run(world, 3);
  assert.ok(inf.dead || inf.squad < 3);
  const gun = world.addUnit('gunship', 1, 20.5, 20.5);
  const tank2 = world.addUnit('tank', 0, 20.5, 22.5);
  run(world, 3);
  assert.notEqual(tank2.targetId, gun.id, 'cannon cannot target aircraft');
  void tank;
});

test('turrets defend automatically', () => {
  const world = createTestWorld();
  world.addBuilding('power', 0, 2, 2, { complete: true });
  const turret = world.addBuilding('turret', 0, 6, 6, { complete: true });
  const scout = world.addUnit('scout', 1, 9.5, 6.5);
  run(world, 15);
  assert.ok(scout.dead, 'turret destroyed the scout');
  assert.ok(turret.hp > 0);
});

test('engineer captures damaged buildings and sabotages healthy ones', () => {
  const world = createTestWorld();
  const b1 = world.addBuilding('barracks', 1, 10, 10, { complete: true });
  b1.hp = b1.maxHp * 0.3;
  const eng = world.addUnit('engineer', 0, 6.5, 10.5);
  world.issue(0, { type: 'enter', ids: [eng.id], targetId: b1.id });
  run(world, 15);
  assert.equal(b1.owner, 0, 'captured');
  assert.ok(eng.dead);
  assert.ok(world.drainEvents().some((e) => e.type === 'captured' && e.owner === 0 && e.previousOwner === 1));
  const b2 = world.addBuilding('power', 1, 20, 10, { complete: true });
  const eng2 = world.addUnit('engineer', 0, 16.5, 10.5);
  world.issue(0, { type: 'attack', ids: [eng2.id], targetId: b2.id });
  run(world, 15);
  assert.equal(b2.owner, 1);
  assert.ok(b2.hp < b2.maxHp * 0.75, 'sabotaged');
});

test('MCV deploys into a construction yard, fails on bad ground', async () => {
  const { Terrain } = await import('../src/data/terrain.js');
  const world = createTestWorld();
  const mcv = world.addUnit('mcv', 0, 10.5, 10.5);
  assert.ok(world.canDeploy(mcv.id));
  assert.ok(world.issue(0, { type: 'deploy', id: mcv.id }));
  run(world, 2);
  const cy = world.buildings.find((b) => b.type === 'cyard');
  assert.ok(cy && cy.owner === 0 && cy.tx === 9 && cy.ty === 9 && cy.complete);
  assert.ok(mcv.dead);
  const mcv2 = world.addUnit('mcv', 0, 20.5, 20.5);
  world.map.terrain[world.map.idx(21, 21)] = Terrain.LIQUID;
  assert.equal(world.canDeploy(mcv2.id), false);
  assert.equal(world.issue(0, { type: 'deploy', id: mcv2.id }), false);
  assert.ok(world.drainEvents().some((e) => e.type === 'deployFailed'));
});

test('group move spreads units over distinct tiles', () => {
  const world = createTestWorld();
  const ids = [];
  for (let i = 0; i < 9; i++) ids.push(world.addUnit('tank', 0, 3.5 + (i % 3), 3.5 + Math.floor(i / 3)).id);
  world.issue(0, { type: 'move', ids, x: 20.5, y: 20.5 });
  run(world, 30);
  const tiles = new Set(ids.map((id) => world.getEntity(id).tile));
  assert.equal(tiles.size, 9);
  for (const id of ids) {
    const u = world.getEntity(id);
    assert.ok(Math.hypot(u.x - 20.5, u.y - 20.5) < 4, 'arrived near destination');
    assert.equal(u.order, null);
  }
});

test('repair pad heals vehicles parked on it', () => {
  const world = createTestWorld();
  world.addBuilding('power', 0, 2, 2, { complete: true });
  const pad = world.addBuilding('repairpad', 0, 10, 10, { complete: true });
  const tank = world.addUnit('tank', 0, 5.5, 10.5);
  tank.hp = 100;
  world.issue(0, { type: 'enter', ids: [tank.id], targetId: pad.id });
  run(world, 20);
  assert.ok(tank.hp > 300, `healed to ${tank.hp}`);
});

test('vehicle drops its repair-pad order when the pad is captured on the way (OO-021)', () => {
  const world = createTestWorld();
  world.addBuilding('power', 0, 2, 2, { complete: true });
  const pad = world.addBuilding('repairpad', 0, 20, 20, { complete: true });
  const tank = world.addUnit('tank', 0, 5.5, 20.5);
  tank.hp = 100;
  world.issue(0, { type: 'enter', ids: [tank.id], targetId: pad.id });
  run(world, 1);
  assert.equal(tank.order?.type, 'enter', 'heading to the pad');
  pad.owner = 1; // captured by the enemy while the tank is still driving
  run(world, 0.5);
  assert.equal(tank.order, null, 'order cleared once the pad is hostile');
});

test('dropship lands and unloads its cargo', () => {
  const world = createTestWorld();
  world.dropships.launch(0, 16, 16, ['tank', 'infantry']);
  assert.equal(world.dropships.pendingCargo(0), 2);
  run(world, 25);
  assert.equal(world.dropships.pendingCargo(0), 0);
  assert.equal(world.units.filter((u) => u.owner === 0 && u.type !== 'dropship').length, 2);
  const types = new Set(world.drainEvents().map((e) => e.type));
  for (const t of ['dropshipArrived', 'dropshipLanded', 'dropshipDeparted', 'unitSpawned']) assert.ok(types.has(t), t);
});

test('fog of war reveals around own units only', () => {
  const world = createTestWorld();
  for (const p of world.players) p.fog.explored.fill(0);
  world.addUnit('scout', 0, 5.5, 5.5);
  world.fog.recompute();
  assert.ok(world.isVisible(0, 5, 5));
  assert.ok(world.isVisible(0, 9, 5));
  assert.equal(world.isVisible(0, 25, 25), false);
  assert.equal(world.isVisible(1, 5, 5), false);
  assert.ok(world.players[0].fog.version > 0);
});
