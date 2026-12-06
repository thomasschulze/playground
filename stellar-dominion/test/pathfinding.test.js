import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestWorld, paint } from './helpers.js';
import { Terrain } from '../src/data/terrain.js';

test('straight path on open ground', () => {
  const world = createTestWorld();
  const m = world.map;
  const path = world.pathfinder.findPath(m.idx(2, 2), m.idx(10, 2), 'track');
  assert.equal(path.length, 8);
  assert.equal(path[path.length - 1], m.idx(10, 2));
});

test('path goes around a mountain wall and never cuts corners', () => {
  const world = createTestWorld();
  const m = world.map;
  paint(world, 8, 0, 8, 20, Terrain.MOUNTAIN);
  const path = world.pathfinder.findPath(m.idx(4, 5), m.idx(12, 5), 'track');
  assert.ok(path.length > 0);
  assert.equal(path[path.length - 1], m.idx(12, 5));
  let prev = m.idx(4, 5);
  for (const i of path) {
    assert.ok(m.isPassable(i, 'track'), 'path tile must be passable');
    const dx = (i % m.w) - (prev % m.w);
    const dy = ((i / m.w) | 0) - ((prev / m.w) | 0);
    if (dx !== 0 && dy !== 0) {
      assert.ok(m.isPassable(prev + dx, 'track') && m.isPassable(prev + dy * m.w, 'track'), 'no corner cutting');
    }
    prev = i;
  }
  assert.ok(path.some((i) => ((i / m.w) | 0) > 20), 'detours below the wall');
});

test('infantry may cross mountains, vehicles may not', () => {
  const world = createTestWorld();
  const m = world.map;
  paint(world, 8, 0, 8, m.h - 1, Terrain.MOUNTAIN);
  const foot = world.pathfinder.findPath(m.idx(4, 5), m.idx(12, 5), 'foot');
  assert.equal(foot[foot.length - 1], m.idx(12, 5));
  const track = world.pathfinder.findPath(m.idx(4, 5), m.idx(12, 5), 'track');
  const end = track.length ? track[track.length - 1] : m.idx(4, 5);
  assert.ok((end % m.w) < 8, 'vehicle ends on its own side of the ridge');
  assert.notEqual(world.pathfinder.componentOf('track', m.idx(4, 5)), world.pathfinder.componentOf('track', m.idx(12, 5)));
});

test('buildings block paths dynamically', () => {
  const world = createTestWorld();
  const m = world.map;
  world.addBuilding('power', 0, 6, 4, { complete: true });
  const path = world.pathfinder.findPath(m.idx(4, 5), m.idx(10, 5), 'track');
  for (const i of path) assert.equal(m.buildingAt[i], 0);
  assert.equal(path[path.length - 1], m.idx(10, 5));
});
