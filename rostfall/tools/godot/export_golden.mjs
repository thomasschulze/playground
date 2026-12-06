// Brückenwerkzeug: erzeugt Golden-Dumps aus der JS-Version für die GDScript-Tests (godot/tests/golden/*.json).
// Aufruf (in rostfall/): node tools/godot/export_golden.mjs
// Läuft in Node ohne Browser und ist deterministisch (UIDs und Zeitstempel werden nie ausgegeben).
// Dateien:
//   (alle *.json werden als *.json.gz abgelegt)
//   rng.json        mulberry32 (next/int/float/chance/pick/weighted/shuffle) für mehrere Seeds
//   noise.json      hash2 / vnoise / fbm (auch negative und gebrochene Koordinaten)
//   misc.json       xpForLevel, tierFor
//   levels_<seed>.json, levels_<seed>_bossdead.json   alle Level (Gelände, Props, Lichter, Akteure …)
//   grid.json       line / hasLOS / fov (Besuchsreihenfolge) / findPath / bfs auf generierten Leveln
//   loot.json       makeItem / randomGear / rollLoot (mit RNG-Zustand je Schritt)
//   playthrough_<klasse>.json   Kommando-Skript + Snapshot nach jedem Kommando (inkl. RNG-Zustand)
//   save_<klasse>.txt           Export-Code (Base64) des Endzustands, für den optionalen Import
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

Date.now = () => 1700000000000; // UIDs (nextUid) und Standard-Seed werden deterministisch
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { RNG, hash2 } from '../../src/core/rng.js';
import { vnoise, fbm } from '../../src/core/noise.js';
import { line, hasLOS, fov, findPath, bfs } from '../../src/core/grid.js';
import { xpForLevel } from '../../src/data/classes.js';
import { DUNGEONS } from '../../src/data/dungeons.js';
import { BASES } from '../../src/data/items.js';
import { PROP_DEFS } from '../../src/data/tiles.js';
import { SKILLS } from '../../src/data/skills.js';
import { CLASSES } from '../../src/data/classes.js';
import { generateLevel } from '../../src/world/gen/index.js';
import { makeItem, randomGear, rollLoot, tierFor } from '../../src/game/loot.js';
import { Game } from '../../src/game/game.js';
import { Services } from '../../src/game/services.js';
import { recalcPlayer } from '../../src/game/stats.js';
import { canUseSkill, validTargets } from '../../src/game/skillbook.js';
import { serializeGame, encodeSave } from '../../src/game/saveload.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'godot', 'tests', 'golden');
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (/\.(json|json\.gz|txt)$/.test(f)) rmSync(join(out, f));
// JSON-Dateien werden gzip-komprimiert abgelegt (*.json.gz, in Godot per PackedByteArray.decompress_dynamic lesbar).
const write = (name, data) => {
  const text = typeof data === 'string' ? data : JSON.stringify(data) + '\n';
  if (typeof data === 'string') writeFileSync(join(out, name), text);
  else writeFileSync(join(out, name + '.gz'), gzipSync(text, { level: 9 }));
  console.log(name.padEnd(34), (text.length / 1024).toFixed(0).padStart(6), 'KB');
};

// ------------------------------------------------------------------ RNG
{
  const SEEDS = [1, 777, 1234, 0xFFFFFF, 0, 4294967295];
  const res = { seeds: {} };
  for (const seed of SEEDS) {
    const r = {};
    let g = new RNG(seed);
    r.state0 = g.s;
    r.next = Array.from({ length: 1000 }, () => g.next());
    r.stateAfter = g.s;
    g = new RNG(seed); r.int = Array.from({ length: 200 }, () => g.int(-5, 20));
    g = new RNG(seed); r.float = Array.from({ length: 100 }, () => g.float(2, 9));
    g = new RNG(seed); r.chance = Array.from({ length: 100 }, () => (g.chance(0.3) ? 1 : 0));
    g = new RNG(seed); r.pick = Array.from({ length: 100 }, () => g.pick(['a', 'b', 'c', 'd', 'e', 'f', 'g']));
    g = new RNG(seed); r.weighted = Array.from({ length: 100 }, () => g.weighted([['a', 1], ['b', 3], ['c', 0.5], ['d', 0]]));
    g = new RNG(seed);
    r.shuffle = [];
    for (let i = 0; i < 20; i++) r.shuffle.push(g.shuffle(Array.from({ length: 10 }, (_, k) => k)));
    for (let i = 0; i < 5; i++) r.shuffle.push(g.shuffle(Array.from({ length: 31 }, (_, k) => k)));
    r.shuffleState = g.s;
    res.seeds[seed] = r;
  }
  write('rng.json', res);
}

// ------------------------------------------------------------------ Noise
{
  const g = new RNG(31337);
  const h = [];
  for (const s of [0, 1, 777, -3, 123456, 2147483647]) {
    for (let y = -6; y <= 12; y += 3) for (let x = -6; x <= 20; x += 2) h.push([x, y, s, hash2(x, y, s)]);
  }
  for (let i = 0; i < 300; i++) { const x = g.int(-100000, 100000), y = g.int(-100000, 100000), s = g.int(-50, 5000); h.push([x, y, s, hash2(x, y, s)]); }
  const vn = [], fb = [];
  for (let i = 0; i < 400; i++) {
    const x = g.float(-40, 80), y = g.float(-40, 80), scale = [3, 4, 5, 6, 7, 9, 11][g.int(0, 6)], seed = g.int(0, 4000);
    vn.push([x, y, scale, seed, vnoise(x, y, scale, seed)]);
    fb.push([x, y, scale, seed, fbm(x, y, scale, seed)]);
  }
  for (let y = -3; y < 20; y++) for (let x = -3; x < 20; x++) { vn.push([x, y, 6, 0, vnoise(x, y, 6, 0)]); fb.push([x, y, 6, 777, fbm(x, y, 6, 777)]); }
  write('noise.json', { hash2: h, vnoise: vn, fbm: fb });
}

// ------------------------------------------------------------------ Verschiedenes
write('misc.json', {
  xpForLevel: Array.from({ length: 25 }, (_, i) => xpForLevel(i + 1)),
  tierFor: Array.from({ length: 24 }, (_, i) => [i + 1, tierFor(i + 1)]),
});

// ------------------------------------------------------------------ Level
const LEVEL_IDS = ['lager', 'ruinen:0', 'ruinen:1', 'ruinen:2', 'fabrik:0', 'fabrik:1', 'fabrik:2', 'kern:0', 'kern:1'];
const ACTOR_KEYS = ['kind', 'tpl', 'npc', 'name', 'sprite', 'x', 'y', 'level', 'hp', 'maxHp', 'speed', 'energy', 'armor', 'acc', 'dodge', 'dmg', 'range',
  'robot', 'flying', 'boss', 'big', 'element', 'state', 'facing', 'home', 'aiCd', 'minions', 'color'];
const pickKeys = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
const stripUid = (it) => { const { uid, ...rest } = it; return rest; };
export function dumpLevel(L) {
  return {
    id: L.id, name: L.name, biome: L.biome, w: L.w, h: L.h, depth: L.depth, seed: L.seed, areaLevel: L.areaLevel, floorName: L.floorName ?? null,
    nextId: L.nextId, spawn: L.spawn, stairs: L.stairs, zones: L.zones, meta: L.meta ?? null,
    tiles: Array.from(L.tiles), variant: Array.from(L.variant),
    props: L.props.map((p) => ({ ...p })), lights: L.lights.map((l) => ({ ...l })), items: L.items.map((g) => ({ x: g.x, y: g.y, item: stripUid(g.item) })),
    actors: L.actors.map((a) => ({ id: a.id, ...pickKeys(a, ACTOR_KEYS) })),
  };
}
const makeCtx = (seed, rngSeed) => ({ seed, rng: new RNG(rngSeed), bossKilled: {} });
const levelsBySeed = {};
for (const seed of [777, 1234]) {
  const ctx = makeCtx(seed, seed);
  const dump = { seed, rngSeed: seed, levels: {} };
  const built = {};
  for (const id of LEVEL_IDS) { const L = generateLevel(id, ctx); built[id] = L; dump.levels[id] = dumpLevel(L); dump.rngAfter = ctx.rng.s; }
  levelsBySeed[seed] = built;
  write(`levels_${seed}.json`, dump);
}
{ // Bosse bereits besiegt: letzte Ebenen ohne Boss
  const seed = 777, ctx = makeCtx(seed, seed + 1);
  ctx.bossKilled = { boss_abriss: true, boss_werk: true, boss_mama: true };
  const dump = { seed, rngSeed: seed + 1, bossKilled: ctx.bossKilled, levels: {} };
  for (const id of ['ruinen:2', 'fabrik:2', 'kern:1']) dump.levels[id] = dumpLevel(generateLevel(id, ctx));
  write('levels_777_bossdead.json', dump);
}

// ------------------------------------------------------------------ Raster: line / LOS / FOV / Pfade / BFS
{
  const g = new RNG(2024);
  const res = { levels: {} };
  const picks = [[777, 'lager'], [777, 'ruinen:0'], [777, 'fabrik:1'], [1234, 'kern:1']];
  for (const [seed, id] of picks) {
    const L = levelsBySeed[seed][id];
    const walk = [];
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.isWalkable(x, y)) walk.push({ x, y });
    const rp = () => walk[g.int(0, walk.length - 1)];
    const entry = { seed, id, lines: [], los: [], fov: [], paths: [], bfs: [] };
    for (let i = 0; i < 30; i++) { const a = rp(), b = { x: g.int(0, L.w - 1), y: g.int(0, L.h - 1) }; entry.lines.push({ a, b, pts: line(a.x, a.y, b.x, b.y).map((p) => [p.x, p.y]) }); }
    for (let i = 0; i < 40; i++) { const a = rp(), b = rp(); entry.los.push({ a, b, r: hasLOS(L, a.x, a.y, b.x, b.y) }); }
    for (const [o, r] of [[L.spawn, 10], [rp(), 10], [rp(), 10], [rp(), 6], [rp(), 3], [rp(), 12]]) {
      const order = [];
      fov(L, o.x, o.y, r, (x, y) => order.push(y * L.w + x));
      entry.fov.push({ o: { x: o.x, y: o.y }, r, order });
    }
    const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
    const enc = (p) => (p ? p.map((q) => [q.x, q.y]) : null);
    for (let i = 0; i < 14; i++) {
      const a = rp(), b = rp();
      const mode = i % 4;
      const opts = mode === 1 ? { goalAdjacent: true, maxNodes: 4000 } : mode === 2 ? { maxNodes: 60 } : mode === 3 ? { allowGoal: true } : {};
      const target = mode === 3 ? { x: g.int(0, L.w - 1), y: g.int(0, L.h - 1) } : b; // mode 3: Ziel evtl. blockiert
      entry.paths.push({ a, b: target, opts, path: enc(findPath(L, a.x, a.y, target.x, target.y, pass, opts)) });
    }
    for (const [o, maxDist] of [[L.spawn, 999], [rp(), 12], [rp(), 5]]) {
      const d = bfs(L, o.x, o.y, (x, y) => L.isWalkable(x, y), maxDist);
      entry.bfs.push({ o: { x: o.x, y: o.y }, maxDist, dist: Array.from(d) });
    }
    res.levels[`${seed}/${id}`] = entry;
  }
  write('grid.json', res);
}

// ------------------------------------------------------------------ Loot
{
  const res = { items: [], gear: [], loot: [] };
  const g = new RNG(99);
  const bases = Object.keys(BASES);
  for (let i = 0; i < 80; i++) {
    const base = bases[g.int(0, bases.length - 1)], rarity = g.int(0, 4), tier = g.int(1, 4);
    const it = makeItem(base, { rng: g, rarity, qty: g.int(1, 3), tier });
    res.items.push({ base, rarity, tier, item: stripUid(it), rng: g.s });
  }
  for (let i = 0; i < 60; i++) {
    const tier = g.int(1, 4), opts = i % 3 === 0 ? { slot: ['weapon', 'head', 'body', 'ring', 'offhand'][g.int(0, 4)], minRarity: g.int(0, 3) } : {};
    const it = randomGear(g, tier, opts);
    res.gear.push({ tier, opts, item: it ? stripUid(it) : null, rng: g.s });
  }
  for (let i = 0; i < 60; i++) {
    const tier = g.int(1, 4), o = { robot: g.chance(0.5), boss: i % 10 === 9, boost: 1 };
    res.loot.push({ tier, opts: o, items: rollLoot(g, tier, o).map(stripUid), rng: g.s });
  }
  write('loot.json', res);
}

// ------------------------------------------------------------------ Skriptpartie
const hostiles = (g) => g.level.actors.filter((a) => a.kind === 'enemy' && a.alive);
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Führt ein Kommando aus und liefert dessen Ergebnis (für die Strategie). Die Godot-Seite spielt dieselben Kommandos nach. */
export function apply(g, svc, cmd) {
  const p = g.player;
  switch (cmd.c) {
    case 'cheat':
      if (cmd.level) { p.level = cmd.level; recalcPlayer(p); }
      if (cmd.gold !== undefined) p.gold = cmd.gold;
      if (cmd.hp) { p.hp = p.maxHp; }
      return true;
    case 'enter': g.enterLevel(cmd.id, cmd.arrive || 'spawn', cmd.from || null); return true;
    case 'teleport': p.x = cmd.x; p.y = cmd.y; g.updateVisibility(); return true;
    case 'step': return g.step(cmd.dx, cmd.dy);
    case 'explore': return g.exploreStep();
    case 'travel': { let ok = g.startTravel(cmd.x, cmd.y); for (let i = 0; i < 300 && g.nav.travel && g.mode === 'play'; i++) ok = g.travelStep() || ok; return ok; }
    case 'attack': { const a = g.level.actorAt(cmd.x, cmd.y); return a ? g.attack(a) : false; }
    case 'skill': return g.useSkill(cmd.id, cmd.x === undefined ? null : { x: cmd.x, y: cmd.y });
    case 'wait': return g.wait();
    case 'rest': return g.restStep();
    case 'quickheal': return g.quickHeal();
    case 'useitem': { const it = p.inventory[cmd.slot]; return it ? g.useItem(it.uid, cmd.x === undefined ? null : { x: cmd.x, y: cmd.y }) : false; }
    case 'equip': { const it = p.inventory[cmd.slot]; return it ? g.equip(it.uid) : false; }
    case 'unequip': return g.unequip(cmd.slot);
    case 'drop': { const it = p.inventory[cmd.slot]; return it ? g.dropItem(it.uid) : false; }
    case 'interact': return g.interact();
    case 'pickup': g.pickupHere(); return true;
    case 'point': return g.spendPoint(cmd.stat);
    case 'accept': return g.quests.accept(cmd.id);
    case 'turnin': return g.quests.turnIn(cmd.id);
    case 'buy': { const s = svc.stock(); const it = [...s.consumables, ...s.gear][cmd.idx]; return it ? svc.buy(it.uid) : false; }
    case 'sell': { const it = p.inventory[cmd.slot]; return it ? svc.sell(it.uid, cmd.qty || 1) : false; }
    case 'upgrade': return svc.upgrade(cmd.slot);
    case 'heal_service': return svc.heal();
    case 'rest_service': return svc.rest();
    case 'respawn': g.respawn(); return true;
    default: throw new Error('unbekanntes Kommando ' + cmd.c);
  }
}

const itemSnap = (it) => [it.base, it.qty, it.rarity, it.name, it.plus || 0];
export function snapshot(g, newLogs) {
  const p = g.player, L = g.level;
  return {
    t: g.turn, m: g.mode, L: L.id, rng: g.rng.s,
    p: [p.x, p.y, p.hp, p.maxHp, p.energy, p.xp, p.level, p.gold, p.shield, p.points],
    cd: Object.fromEntries(Object.entries(p.cooldowns).filter(([, v]) => v > 0)),
    st: p.statuses.map((s) => [s.id, s.turns, s.power]),
    inv: p.inventory.map(itemSnap),
    eq: Object.fromEntries(Object.entries(p.equipment).map(([k, v]) => [k, itemSnap(v)])),
    en: L.actors.filter((a) => a.kind === 'enemy').map((a) => [a.tpl, a.x, a.y, a.hp, a.state, a.energy, a.statuses.length, a.pending ? a.pending.tiles.length : 0]),
    gi: L.items.length,
    ks: g.stats.kills,
    q: Object.fromEntries(Object.entries(g.quests.state).map(([k, v]) => [k, [v.status, g.quests.status(k)]])),
    log: newLogs,
  };
}

/** Strategie: wählt das nächste Kommando anhand des aktuellen Zustands (liest nur, verändert nichts). */
function nextCommand(g, d, ctx) {
  const p = g.player, L = g.level;
  if (g.mode === 'dead') return { c: 'respawn' };
  const foes = g.hostilesVisible(true);
  const hasHeal = p.inventory.some((i) => BASES[i.base].use?.heal);
  if (p.hp < p.maxHp * 0.45 && hasHeal && d.chance(0.85)) return { c: 'quickheal' };
  if (p.points > 0) return { c: 'point', stat: ['str', 'agi', 'int', 'vit'][(ctx.pointNo++) % 4 === 0 ? ({ brecher: 0, spaeher: 1, hacker: 2 })[p.classId] : 3] };
  // Gefahrenfelder verlassen
  const danger = new Set();
  for (const a of L.actors) if (a.pending) for (const t of a.pending.tiles) danger.add(t.x + ',' + t.y);
  if (danger.has(p.x + ',' + p.y)) {
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].filter(([dx, dy]) => g.canStep(p, dx, dy) && L.isFree(p.x + dx, p.y + dy) && !danger.has((p.x + dx) + ',' + (p.y + dy)));
    if (opts.length) { const [dx, dy] = opts[d.int(0, opts.length - 1)]; return { c: 'step', dx, dy }; }
  }
  if (foes.length) {
    const near = [...foes].sort((a, b) => dist(a, p) - dist(b, p) || a.id - b.id)[0];
    // Wurfgegenstand
    const th = p.inventory.findIndex((i) => BASES[i.base].use?.throw);
    if (th >= 0 && dist(near, p) <= 5 && dist(near, p) > 1 && d.chance(0.5)) return { c: 'useitem', slot: th, x: near.x, y: near.y };
    const buff = p.inventory.findIndex((i) => BASES[i.base].use?.status);
    if (buff >= 0 && d.chance(0.1)) return { c: 'useitem', slot: buff };
    // Fertigkeit
    if (d.chance(0.6)) {
      const ids = CLASSES[p.classId].skills.filter((id) => canUseSkill(g, id).ok);
      if (ids.length) {
        const id = ids[d.int(0, ids.length - 1)], def = SKILLS[id], vt = validTargets(g, id);
        if (def.target === 'self') { if (vt.length) return { c: 'skill', id }; }
        else if (def.target === 'enemy') { const v = vt.find((t) => t.x === near.x && t.y === near.y); if (v) return { c: 'skill', id, x: v.x, y: v.y }; }
        else if (vt.length) { const v = def.target === 'line' || id === 'rueckzug' || id === 'phasensprung' ? vt[d.int(0, vt.length - 1)] : (vt.find((t) => t.x === near.x && t.y === near.y) || vt[d.int(0, vt.length - 1)]); return { c: 'skill', id, x: v.x, y: v.y }; }
      }
    }
    if (g.canAttack(near)) return { c: 'attack', x: near.x, y: near.y };
    const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
    const path = findPath(L, p.x, p.y, near.x, near.y, pass, { goalAdjacent: true, maxNodes: 3000 });
    if (path && path.length) return { c: 'step', dx: path[0].x - p.x, dy: path[0].y - p.y };
    return { c: 'wait' };
  }
  // Ruhe
  if (g.canRest() && d.chance(0.5)) return { c: 'rest' };
  const r = d.next();
  if (r < 0.03) return { c: 'wait' };
  if (r < 0.07) { const dir = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]][d.int(0, 7)]; return { c: 'step', dx: dir[0], dy: dir[1] }; }
  if (r < 0.10) { const i = p.inventory.findIndex((it) => it.slot && (!p.equipment[it.slot] || it.rarity > (p.equipment[it.slot].rarity || 0))); if (i >= 0) return { c: 'equip', slot: i }; }
  if (r < 0.11 && p.inventory.length > 6) return { c: 'drop', slot: d.int(0, p.inventory.length - 1) };
  if (r < 0.14 && ctx.travelTo) return { c: 'travel', x: ctx.travelTo.x, y: ctx.travelTo.y };
  if (d.chance(0.3)) { // Kisten, Fässer und Truhen aufsuchen und anrempeln
    const targets = L.props.filter((q) => !q.dead && (PROP_DEFS[q.type].breakable || PROP_DEFS[q.type].interact === 'chest') && L.explored[q.y * L.w + q.x] && dist(q, p) <= 14)
      .sort((a, b) => dist(a, p) - dist(b, p) || a.id - b.id);
    if (targets.length) {
      const q = targets[0];
      if (dist(q, p) === 1 && g.canStep(p, q.x - p.x, q.y - p.y)) return { c: 'step', dx: q.x - p.x, dy: q.y - p.y };
      const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
      const path = findPath(L, p.x, p.y, q.x, q.y, pass, { goalAdjacent: true, maxNodes: 3000 });
      if (path && path.length) return { c: 'step', dx: path[0].x - p.x, dy: path[0].y - p.y };
    }
  }
  if (ctx.exploredOut) {
    const st = Object.entries(L.stairs).find(([, s]) => s.to === ctx.nextId);
    if (st) {
      const [x, y] = st[0].split(',').map(Number);
      if (p.x === x && p.y === y) return { c: 'interact' };
      return { c: 'travel', x, y };
    }
  }
  return { c: 'explore' };
}

function playthrough(classId, seed, difficulty) {
  const g = new Game();
  const svc = new Services(g);
  const d = new RNG(seed ^ 0x5eed);
  const script = [], snaps = [];
  let fresh = [];
  g.bus.on('log', (e) => fresh.push(e.text));
  const run = (cmd) => {
    fresh = [];
    const res = apply(g, svc, cmd);
    const logs = fresh;
    script.push(cmd);
    snaps.push(snapshot(g, logs));
    return res;
  };
  g.newGame({ classId, name: 'Golden', difficulty, seed });
  snaps.push(snapshot(g, fresh)); // Snapshot 0 = Zustand direkt nach newGame
  script.push({ c: 'newgame', classId, name: 'Golden', difficulty, seed });

  const lagerServices = (lvl) => {
    run({ c: 'cheat', gold: 600 });
    run({ c: 'accept', id: 'erstkontakt' });
    run({ c: 'buy', idx: 0 }); run({ c: 'buy', idx: 3 }); run({ c: 'buy', idx: 8 }); run({ c: 'buy', idx: 12 });
    run({ c: 'sell', slot: 1, qty: 1 });
    run({ c: 'upgrade', slot: 'weapon' }); run({ c: 'upgrade', slot: 'body' }); run({ c: 'upgrade', slot: 'weapon' });
    for (let i = 0; i < 6; i++) if (g.player.inventory.some((it) => it.slot)) run({ c: 'equip', slot: g.player.inventory.findIndex((it) => it.slot) });
    run({ c: 'heal_service' }); run({ c: 'rest_service' });
    for (const id of ['erstkontakt', 'prozessoren', 'schwarzbrot']) {
      if (g.quests.status(id) === 'ready') run({ c: 'turnin', id });
      if (g.quests.available(id)) run({ c: 'accept', id });
    }
    run({ c: 'interact' });
    run({ c: 'wait' }); run({ c: 'step', dx: 1, dy: 0 }); run({ c: 'step', dx: 0, dy: 1 });
  };
  const dungeon = (id, ticks, o = {}) => {
    run({ c: 'enter', id, arrive: o.arrive || 'stairs', from: o.from || 'lager' });
    const ctx = { pointNo: 0, exploredOut: false, nextId: o.nextId || null, travelTo: null };
    for (let i = 0; i < ticks && g.mode !== 'victory'; i++) {
      if (o.cheatLevel && i === 0) run({ c: 'cheat', level: o.cheatLevel, hp: true });
      if (o.teleport && i === o.teleportAt) run({ c: 'teleport', x: o.teleport.x, y: o.teleport.y });
      if (o.heal && g.mode === 'play' && g.player.hp < 100) run({ c: 'cheat', hp: true });
      ctx.exploredOut = i > ticks * 0.6;
      const cmd = nextCommand(g, d, ctx);
      run(cmd);
      if (g.level.id !== id) break;
    }
  };

  lagerServices();
  dungeon('ruinen:0', 260, { nextId: 'ruinen:1' });
  if (g.mode === 'dead') run({ c: 'respawn' });
  run({ c: 'enter', id: 'lager', arrive: 'stairs', from: 'ruinen:0' });
  lagerServices();
  dungeon('ruinen:2', 140, { arrive: 'spawn', cheatLevel: 6, heal: true });
  // Bossraum Abrissmeister
  { const L = g.level; if (L.meta?.bossAt) dungeon(L.id, 160, { arrive: 'spawn', teleport: { x: L.meta.bossAt.x - 2, y: L.meta.bossAt.y }, teleportAt: 0, cheatLevel: 9, heal: true }); }
  run({ c: 'enter', id: 'lager', arrive: 'stairs', from: 'ruinen:2' });
  dungeon('fabrik:0', 180, { cheatLevel: 10, heal: true, nextId: 'fabrik:1' });
  dungeon('fabrik:2', 160, { arrive: 'spawn', cheatLevel: 14, heal: true });
  { const L = g.level; if (L.meta?.bossAt) dungeon(L.id, 200, { arrive: 'spawn', teleport: { x: L.meta.bossAt.x - 2, y: L.meta.bossAt.y }, teleportAt: 0, cheatLevel: 16, heal: true }); }
  dungeon('kern:1', 260, { arrive: 'spawn', cheatLevel: 20, heal: true });
  { const L = g.level; if (L.meta?.bossAt && g.mode !== 'victory') dungeon(L.id, 300, { arrive: 'spawn', teleport: { x: L.meta.bossAt.x - 2, y: L.meta.bossAt.y }, teleportAt: 0, cheatLevel: 20, heal: true }); }
  write(`save_${classId}.txt`, encodeSave(serializeGame(g)) + '\n');
  return { classId, seed, difficulty, commands: script, snapshots: snaps };
}

for (const [classId, seed, diff] of [['brecher', 777, 'normal'], ['spaeher', 1234, 'hart'], ['hacker', 4242, 'entspannt']]) {
  const r = playthrough(classId, seed, diff);
  const last = r.snapshots[r.snapshots.length - 1];
  console.log(`  ${classId}: ${r.commands.length} Kommandos, Züge ${last.t}, Level ${last.p[6]}, Kills ${last.ks}, Modus ${last.m}`);
  write(`playthrough_${classId}.json`, r);
}
