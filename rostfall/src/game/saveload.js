import { Level } from '../world/level.js';
import { Actor, Player } from './actor.js';
import { recalcPlayer } from './stats.js';
import { DIFFICULTIES } from '../data/difficulties.js';
import { RNG } from '../core/rng.js';

const VERSION = 3;

const serLevel = (l) => ({ ...l.serialize(), actors: l.actors.filter((a) => a.kind !== 'player').map((a) => ({ ...a })) });

/** Spielstand als einfaches JSON-Objekt. */
export function serializeGame(g) {
  return {
    v: VERSION, seed: g.seed, rngState: g.rng.s, turn: g.turn, diffId: g.diffId, stats: g.stats, flags: g.flags,
    quests: g.quests.serialize(), shop: g.shop,
    player: { ...g.player }, levelId: g.level.id,
    levels: [...g.levels.entries()].map(([id, l]) => [id, serLevel(l)]),
    logs: g.logs.slice(-40),
  };
}
export function loadGame(g, d) {
  if (!d || d.v !== VERSION) throw new Error('Spielstand-Version passt nicht.');
  g.seed = d.seed; g.rng = new RNG(1); g.rng.s = d.rngState;
  g.turn = d.turn; g.diffId = d.diffId; g.diff = DIFFICULTIES[d.diffId] || DIFFICULTIES.normal;
  g.stats = d.stats; g.flags = d.flags; g.shop = d.shop; g.logs = d.logs || [];
  g.quests.load(d.quests);
  g.levels = new Map();
  for (const [id, ld] of d.levels) {
    const L = Level.deserialize(ld);
    L.actors = ld.actors.map((a) => new Actor(a));
    L.areaLevel = ld.areaLevel; L.floorName = ld.floorName;
    g.levels.set(id, L);
  }
  const p = new Player(d.player);
  Object.assign(p, d.player);
  p.statuses = d.player.statuses || [];
  recalcPlayer(p);
  g.player = p;
  g.level = g.levels.get(d.levelId);
  g.level.actors.push(p);
  g.setMode('play');
  g.cancelTravel();
  g.prevHostiles = new Set();
  g.updateVisibility();
  g.emit('levelchanged', { level: g.level });
  g.emit('ui:update', {});
}
export const encodeSave = (d) => btoa(unescape(encodeURIComponent(JSON.stringify(d))));
export const decodeSave = (s) => JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
