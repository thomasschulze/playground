import { DUNGEONS } from '../../data/dungeons.js';
import { NPCS } from '../../data/quests.js';
import { T } from '../../data/tiles.js';
import { makeNpc } from '../entities.js';
import { generateTown } from './town.js';
import { generateCave } from './cave.js';
import { generateRooms } from './rooms.js';
import { populate } from './populate.js';
import { RNG } from '../../core/rng.js';

/** Erzeugt ein Level anhand seiner ID: 'lager' oder '<dungeon>:<etage>'. */
/** ctx = { seed, rng, bossKilled } – nur diese drei Werte braucht der Generator. */
export function generateLevel(id, ctx) {
  const game = ctx;
  if (id === 'lager') {
    const L = generateTown(game.seed);
    L.areaLevel = 1;
    for (const n of L.meta.npcs) L.addActor(makeNpc(n.id, NPCS[n.id], n.x, n.y));
    L.meta.safe = true;
    return L;
  }
  const [dk, fl] = id.split(':');
  const spec = DUNGEONS[dk];
  const floor = Number(fl);
  const last = floor === spec.floors - 1;
  const seed = (game.seed * 31 + dk.length * 977 + floor * 7919 + Math.floor(game.rng.next() * 1e6)) >>> 0;
  const name = spec.name;
  const common = { id, name, w: spec.w, h: spec.h, depth: floor, seed, biome: spec.ambient };
  let res;
  if (spec.gen === 'cave') res = generateCave(common);
  else {
    const kern = dk === 'kern';
    res = generateRooms({ ...common, floorTile: kern ? T.TECHBODEN : (floor === 1 ? T.GITTERROST : T.BETON), altFloor: kern ? T.FLIESEN : (floor === 1 ? T.BETON : T.GITTERROST),
      wallTile: kern ? T.SERVERWAND : T.METALLWAND, bossRoom: last });
  }
  const L = res.level;
  L.areaLevel = spec.base + floor;
  L.floorName = spec.floorNames[floor];
  L.name = spec.name;
  populate(L, res, { spec, dk, floor, last, game, rng: res.rng || new RNG(seed) });
  return L;
}
