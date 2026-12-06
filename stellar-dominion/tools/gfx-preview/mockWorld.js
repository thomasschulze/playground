// Dev-only mock of the simulation read-model (CONTRACT §1) for graphics previews.
import { Terrain, RESOURCE_MAX } from '../../src/data/terrain.js';
import { BIOMES } from '../../src/data/biomes.js';
import { BUILDINGS } from '../../src/data/buildings.js';
import { UNITS } from '../../src/data/units.js';
import { fbm, makeRng } from '../../src/gfx/core/noise.js';

export function mockWorld(biome = 'desert', w = 48, h = 48, seed = 3) {
  const terrain = new Uint8Array(w * h);
  const resource = new Uint16Array(w * h);
  const bio = BIOMES[biome];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = fbm(x / 9, y / 9, seed, 4), m = fbm(x / 6 + 50, y / 6, seed + 9, 3);
    const nearBase = Math.hypot(x - 12, y - 12) < 9;
    let t = Terrain.GROUND;
    if (e > 0.66 && !nearBase) t = Terrain.MOUNTAIN;
    else if (e > 0.56 || nearBase) t = Terrain.ROCK;
    else if (e < 0.3 && bio.liquid && !nearBase) t = Terrain.LIQUID;
    else if (m > 0.6 && bio.forest && !nearBase) t = Terrain.FOREST;
    else if (m < 0.38) t = Terrain.ROUGH;
    terrain[y * w + x] = t;
  }
  const rng = makeRng(seed);
  for (const [cx, cy] of [[26, 14], [14, 28], [34, 34]]) {
    for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (terrain[i] !== Terrain.GROUND && terrain[i] !== Terrain.ROUGH) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d < 4.2 && rng() > d / 6) resource[i] = Math.round(RESOURCE_MAX * (1 - d / 5) * (0.6 + rng() * 0.4));
    }
  }
  const decor = [];
  for (let i = 0; i < 26; i++) {
    const x = rng() * w, y = rng() * h;
    const t = terrain[Math.floor(y) * w + Math.floor(x)];
    if (t === Terrain.LIQUID || t === Terrain.MOUNTAIN || t === Terrain.FOREST) continue;
    const kinds = biome === 'desert' ? ['boulder', 'crater', 'bones', 'wreck', 'boulder'] : biome === 'moon' ? ['crater', 'crater', 'boulder', 'ruin'] : ['boulder', 'crater', 'wreck', 'ruin'];
    decor.push({ kind: kinds[i % kinds.length], x, y, variant: i });
  }
  const fogFor = (full) => {
    const explored = new Uint8Array(w * h), visible = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - 15, y - 14);
      if (full || d < 19) explored[y * w + x] = 1;
      if (full || d < 13) visible[y * w + x] = 1;
    }
    return { explored, visible, version: 1 };
  };
  const world = {
    tick: 0, time: 0,
    map: { w, h, biome, seed, terrain, resource, resourceVersion: 1, initialResource: resource.slice(), springs: [{ x: 33.5, y: 33.5 }], decor },
    players: [
      { index: 0, name: 'Spieler', faction: 'alliance', color: 'blue', isHuman: true, team: 0, credits: 2500, storage: 4000, powerProduced: 200, powerUsed: 120, hasRadar: true, defeated: false, fog: fogFor(false) },
      { index: 1, name: 'Vorg', faction: 'vorg', color: 'red', isHuman: false, team: 1, credits: 2500, storage: 4000, powerProduced: 200, powerUsed: 120, hasRadar: true, defeated: false, fog: fogFor(true) },
    ],
    units: [], buildings: [], projectiles: [],
    mission: { id: 'm', title: 'Test', objectives: [], timer: null, progress: null, status: 'running' },
  };
  let id = 1;
  world.addBuilding = (type, owner, tx, ty, extra = {}) => {
    const def = BUILDINGS[type];
    const b = { id: id++, kind: 'building', type, owner, tx, ty, w: def.size[0], h: def.size[1], hp: def.hp, maxHp: def.hp, buildProgress: 1, turretFacing: 2.3, fireFlash: 0, producing: true, powered: true, repairing: false, docked: null, ...extra };
    world.buildings.push(b);
    return b;
  };
  world.addUnit = (type, owner, x, y, extra = {}) => {
    const def = UNITS[type];
    const u = { id: id++, type, owner, x, y, z: 0, facing: 0, turretFacing: 0, hp: def.hp, maxHp: def.hp, moving: false, animTime: 0, fireFlash: 0, squad: def.squad, kind: 'unit', cargoFill: 0, harvesting: false, submerged: false, state: 'idle', rank: 0, ...extra };
    world.units.push(u);
    return u;
  };
  return world;
}
