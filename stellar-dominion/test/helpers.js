import { GameMap } from '../src/sim/map/GameMap.js';
import { World } from '../src/sim/World.js';
import { Terrain } from '../src/data/terrain.js';

/**
 * Flat all-ground test world with two hostile players and fully explored fog.
 * @param {{w?:number,h?:number,credits?:number}} [opts]
 */
export function createTestWorld(opts = {}) {
  const w = opts.w ?? 32;
  const h = opts.h ?? 32;
  const map = new GameMap(w, h, 'desert', 1);
  map.terrain.fill(Terrain.GROUND);
  map.zones = [{ x: 5, y: 5, radius: 4 }, { x: w - 6, y: h - 6, radius: 4 }];
  const world = new World(map, { seed: 42 });
  world.addPlayer({ name: 'A', faction: 'alliance', color: 'blue', isHuman: true, team: 0, credits: opts.credits ?? 10000 });
  world.addPlayer({ name: 'B', faction: 'vorg', color: 'red', team: 1, credits: opts.credits ?? 10000 });
  for (const p of world.players) p.fog.explored.fill(1);
  return world;
}

/** Runs the world for `seconds` of game time. */
export function run(world, seconds) {
  const ticks = Math.round(seconds * 60);
  for (let i = 0; i < ticks; i++) world.step();
}

/** Paints a rectangle of terrain. */
export function paint(world, x0, y0, x1, y1, terrain) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) world.map.terrain[world.map.idx(x, y)] = terrain;
  world.pathfinder.rebuildComponents();
}
