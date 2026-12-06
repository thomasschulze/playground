import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/data/missions.js';
import { BIOMES } from '../src/data/biomes.js';
import { BUILDINGS } from '../src/data/buildings.js';
import { UNITS } from '../src/data/units.js';
import { createWorld } from '../src/sim/index.js';
import { Pathfinder } from '../src/sim/path/Pathfinder.js';

for (const m of MISSIONS) {
  test(`mission ${m.id} (${m.planet}) map is valid and connected`, () => {
    assert.ok(BIOMES[m.biome], 'known biome');
    const world = createWorld(m, { difficulty: 'normal' });
    const map = world.map;
    assert.equal(map.w, m.mapSize);
    assert.equal(map.zones.length, 1 + m.enemies.length);
    const pf = new Pathfinder(map);
    const labels = pf.labelComponents('track');
    const base = labels[map.idx(map.zones[0].x, map.zones[0].y)];
    assert.ok(base > 0, 'player zone passable');
    for (const z of map.zones) {
      assert.equal(labels[map.idx(z.x, z.y)], base, 'every start zone reachable by tracked vehicles');
    }
    // crystals near every zone
    for (const z of map.zones) {
      let sum = 0;
      for (let y = Math.max(0, z.y - 16); y < Math.min(map.h, z.y + 16); y++) {
        for (let x = Math.max(0, z.x - 16); x < Math.min(map.w, z.x + 16); x++) {
          const i = map.idx(x, y);
          if (labels[i] === base) sum += map.resource[i];
        }
      }
      assert.ok(sum > 5000, `reachable crystals near zone (${sum})`);
    }
    assert.ok(map.decor.length > 10, 'decor placed');
  });

  test(`mission ${m.id} pre-built layouts are fully placed`, () => {
    const world = createWorld(m, { difficulty: 'normal' });
    const expect = (owner, layout) => {
      const placed = world.buildings.filter((b) => b.owner === owner).length;
      assert.equal(placed, (layout || []).length, `player ${owner} placed ${placed}/${(layout || []).length}`);
    };
    expect(0, m.preBuilt);
    m.enemies.forEach((e, k) => expect(k + 1, e.preBuilt));
  });

  test(`mission ${m.id} data references are valid`, () => {
    for (const t of m.tech) assert.ok(BUILDINGS[t] || UNITS[t], `tech ${t}`);
    for (const t of m.startUnits || []) assert.ok(UNITS[t], `start unit ${t}`);
    for (const e of m.enemies) for (const t of e.units || []) assert.ok(UNITS[t], `enemy unit ${t}`);
    assert.ok(m.briefing.length >= 3 && m.title && m.planet);
    assert.ok(m.galaxy.x >= 0 && m.galaxy.x <= 1 && m.galaxy.y >= 0 && m.galaxy.y <= 1);
  });
}

test('missions are deterministic for a given seed and difficulty', () => {
  const snapshot = () => {
    const world = createWorld(MISSIONS[1], { difficulty: 'normal', aiForHuman: true });
    for (let i = 0; i < 60 * 90; i++) world.step();
    return JSON.stringify({
      units: world.units.map((u) => [u.id, u.type, u.owner, u.x.toFixed(3), u.y.toFixed(3), Math.round(u.hp)]),
      credits: world.players.map((p) => Math.round(p.credits)),
    });
  };
  assert.equal(snapshot(), snapshot());
});
