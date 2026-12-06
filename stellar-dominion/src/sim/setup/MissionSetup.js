import { BUILDINGS } from '../../data/buildings.js';
import { UNITS } from '../../data/units.js';
import { FACTIONS } from '../../data/factions.js';
import { NEUTRAL } from '../../data/constants.js';
import { MapGenerator } from '../map/MapGenerator.js';
import { zoneCenter } from '../map/zones.js';
import { World } from '../World.js';
import { mixSeed } from '../core/rng.js';
import { ringSearch } from '../core/geometry.js';
import { MissionSystem } from '../systems/MissionSystem.js';
import { AIController } from '../ai/AIController.js';
import { aiProfile } from '../ai/profile.js';
import { spawnUnitNear } from '../systems/spawning.js';
import { EVENT, MESSAGE_KIND } from '../../data/protocol.js';

const DIFFICULTY_SEED = { easy: 11, normal: 23, hard: 37 };
const HUMAN_CREDIT_BONUS = { easy: 1500, normal: 0, hard: -500 };

/**
 * Builds a ready-to-run World from a mission definition.
 * @param {object} def mission (src/data/missions.js)
 * @param {{difficulty?:'easy'|'normal'|'hard', aiForHuman?:boolean}} [opts]
 */
export function createMissionWorld(def, opts = {}) {
  const difficulty = opts.difficulty || 'normal';
  const size = def.mapSize;
  const zoneSpecs = [
    { corner: def.playerStart, radius: def.playerZoneRadius ?? 7.5 },
    ...def.enemies.map((e) => ({ corner: e.startCorner, radius: e.zoneRadius ?? 7.5 })),
  ];
  const zones = zoneSpecs.map((z) => ({ ...zoneCenter(z.corner, size, size, Math.ceil(z.radius) + 2), radius: z.radius }));
  const map = new MapGenerator({
    w: size, h: size, biome: def.biome, seed: def.seed, zones,
    extraFields: def.extraFields, fieldRichness: def.fieldRichness,
  }).generate();

  const world = new World(map, { seed: mixSeed(def.seed, DIFFICULTY_SEED[difficulty] || 1), difficulty });
  world.addPlayer({
    name: FACTIONS.alliance.name, faction: 'alliance', color: FACTIONS.alliance.color, isHuman: true, team: 0,
    credits: Math.max(1000, def.startCredits + (HUMAN_CREDIT_BONUS[difficulty] || 0)), tech: def.tech || null,
  });
  def.enemies.forEach((e) => {
    world.addPlayer({
      name: FACTIONS[e.faction].name, faction: e.faction, color: e.color || FACTIONS[e.faction].color,
      team: e.team ?? 1, credits: e.credits, tech: e.tech || null,
      incomeMul: aiProfile(difficulty, e.aggression).income,
    });
  });

  placeLayout(world, 0, map.zones[0], def.preBuilt || []);
  spawnGroup(world, 0, map.zones[0], def.playerUnits || []);
  def.enemies.forEach((e, k) => {
    placeLayout(world, k + 1, map.zones[k + 1], e.preBuilt || []);
    spawnGroup(world, k + 1, map.zones[k + 1], e.units || []);
  });
  if (def.startUnits && def.startUnits.length) {
    const z = map.zones[0];
    world.dropships.launch(0, z.x + 0.5, z.y + 0.5, def.startUnits);
  }
  spawnBeasts(world, def.beasts || 0);

  world.missionSystem = new MissionSystem(world, def);
  def.enemies.forEach((e, k) => world.controllers.push(new AIController(world, k + 1, { difficulty, aggression: e.aggression })));
  if (opts.aiForHuman) {
    // a cautious stand-in for the human: builds up, defends, attacks only with a large force
    const overrides = { firstWave: 420, waveSize: 10, waveGrowth: 2, maxWave: 18, turrets: 4, maxArmy: 30 };
    world.controllers.push(new AIController(world, 0, { difficulty: 'normal', aggression: 0.4, overrides }));
  }
  world.economy.updatePower();
  world.fog.recompute();
  for (const objective of world.mission.objectives) world.emit(EVENT.MESSAGE_POSTED, { text: objective.text, kind: MESSAGE_KIND.OBJECTIVE });
  return world;
}

/** Places pre-built (complete) structures around a zone centre, nudging blocked ones. */
function placeLayout(world, owner, zone, layout) {
  for (const item of layout) {
    const def = BUILDINGS[item.type];
    const spot = findFreeFootprint(world, zone.x + item.x, zone.y + item.y, def.size[0], def.size[1]);
    if (!spot) continue;
    const b = world.addBuilding(item.type, owner, spot.tx, spot.ty, { complete: true });
    if (def.freeUnit) world.production.spawnFromBuilding(b, def.freeUnit);
  }
}

/** Nearest top-left within 3 tiles of (tx,ty) where a w×h structure fits on empty buildable ground. */
function findFreeFootprint(world, tx, ty, w, h) {
  return ringSearch(tx, ty, 3, (x, y) => (world.map.footprintFree(x, y, w, h) ? { tx: x, ty: y } : null));
}

/** Starting army of a zone, spread in a ring around its centre (air units hover, ground units find free tiles). */
function spawnGroup(world, owner, zone, types) {
  const map = world.map;
  types.forEach((type, k) => {
    const a = (k / Math.max(1, types.length)) * Math.PI * 2;
    const air = UNITS[type].move === 'air';
    const r = air ? 3 : 4;
    const c = air ? 0 : 0.5;
    spawnUnitNear(world, type, owner, zone.x + c + Math.cos(a) * r, zone.y + c + Math.sin(a) * r,
      { radius: 6, reject: (i) => map.buildingAt[i] !== 0 });
  });
}

function spawnBeasts(world, count) {
  const map = world.map;
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < count; tries++) {
    const x = world.rng.int(2, map.w - 3);
    const y = world.rng.int(2, map.h - 3);
    const i = map.idx(x, y);
    if (!map.isPassable(i, 'beast')) continue;
    if (map.zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.radius + 8)) continue;
    world.addUnit('beast', NEUTRAL, x + 0.5, y + 0.5);
    placed++;
  }
}
