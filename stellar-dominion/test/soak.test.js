import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/data/missions.js';
import { createWorld } from '../src/sim/index.js';
import { createMissionWorld } from '../src/sim/setup/MissionSetup.js';
import { nearestFreeTile } from '../src/sim/systems/navigation.js';
import { isEventType } from '../src/data/protocol.js';

const SOAK_MINUTES = 15;

for (const m of MISSIONS) {
  test(`soak: mission ${m.id} ${m.planet} runs ${SOAK_MINUTES} game minutes AI vs AI`, () => {
    const world = createWorld(m, { difficulty: 'normal', aiForHuman: true });
    const ticks = SOAK_MINUTES * 60 * 60;
    let maxUnits = 0;
    let events = 0;
    const unknown = new Set();
    const t0 = performance.now();
    for (let i = 0; i < ticks; i++) {
      world.step();
      const batch = world.drainEvents();
      events += batch.length;
      for (const e of batch) if (!isEventType(e.type)) unknown.add(e.type);
      if (world.units.length > maxUnits) maxUnits = world.units.length;
    }
    const avg = (performance.now() - t0) / ticks;
    assert.deepEqual([...unknown], [], 'every emitted event type is declared in data/protocol.js');
    // invariants
    for (const u of world.units) {
      assert.ok(Number.isFinite(u.x) && Number.isFinite(u.y), 'finite positions');
      assert.ok(u.hp > 0 && u.hp <= u.maxHp + 1e-6, 'hp in range');
      if (u.occupiesGrid && u.tile >= 0) assert.equal(world.map.unitAt[u.tile], u.id, 'grid reservation consistent');
    }
    for (const p of world.players) assert.ok(Number.isFinite(p.credits) && p.credits >= -1e-6, 'credits valid');
    const s = world.players.map((p) => `P${p.index}${p.defeated ? 'x' : ''}:${world.units.filter((u) => u.owner === p.index).length}u/${world.buildings.filter((b) => b.owner === p.index).length}b/${Math.round(p.credits)}cr`).join(' ');
    console.log(`# M${m.id} status=${world.mission.status} avgStep=${avg.toFixed(3)}ms maxUnits=${maxUnits} events=${events} ${s}`);
    assert.ok(avg < 2, `average step ${avg.toFixed(3)} ms`);
  });
}

test('performance: ~150 fighting units stay well under 2 ms per step', () => {
  const world = createMissionWorld(MISSIONS[7], { difficulty: 'normal' }); // internal World: the test spawns units directly
  const map = world.map;
  const types = ['tank', 'infantry', 'rocketeer', 'heavytank', 'scout', 'artillery'];
  for (let k = 0; k < 150; k++) {
    const owner = k % 2;
    const cx = owner === 0 ? 24 : 48;
    const tile = nearestFreeTile(world, cx + (k % 10), 30 + Math.floor(k / 10), 'track', 8, (i) => map.buildingAt[i] !== 0);
    if (tile >= 0) world.addUnit(types[k % types.length], owner, map.tileCenter(tile).x, map.tileCenter(tile).y);
  }
  for (const u of world.units) if (u.owner === 0 && u.weapon) world.issue(0, { type: 'attackMove', ids: [u.id], x: 50, y: 34 });
  const before = world.units.length;
  const ticks = 60 * 60;
  const t0 = performance.now();
  for (let i = 0; i < ticks; i++) {
    world.step();
    world.drainEvents();
  }
  const avg = (performance.now() - t0) / ticks;
  console.log(`# perf: ${before} units at start, ${world.units.length} after 60 s, avg step ${avg.toFixed(3)} ms`);
  assert.ok(before >= 150);
  assert.ok(avg < 2, `average step ${avg.toFixed(3)} ms`);
});
