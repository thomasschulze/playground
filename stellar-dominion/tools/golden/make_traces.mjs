// Erzeugt tests/golden/mission_<n>.json aus der JS-Sim (Orakel für den Godot-Port).
//   node tools/golden/make_traces.mjs [missionId|all] [ticks=10800]
// Format siehe tests/golden/README.md. Hash = FNV-1a (32 Bit) über kanonische Bytes.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SD = resolve(ROOT, '../stellar-dominion-js/src');
const imp = (f) => import(pathToFileURL(resolve(SD, f)).href);
const { createWorld } = await imp('sim/index.js');
const { MISSIONS } = await imp('data/missions.js');

const SAMPLE_EVERY = 60;

export function fnv1a(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
const enc = new TextEncoder();
const hashStr = (s) => fnv1a(enc.encode(s));
/** Zahl → ganze Zahl in 1e-4-Einheiten (JS-Math.round: .5 nach +∞). */
export const fx = (v) => Math.round(v * 10000);
const hex = (h) => h.toString(16).padStart(8, '0');

export function mapHashes(map) {
  const res16 = new Uint8Array(map.resource.length * 2);
  map.resource.forEach((v, i) => { res16[2 * i] = v & 255; res16[2 * i + 1] = v >> 8; });
  return {
    terrain: hex(fnv1a(map.terrain)),
    resource: hex(fnv1a(res16)),
    springs: hex(hashStr(map.springs.map((s) => `${s.x},${s.y};`).join(''))),
    decor: hex(hashStr(map.decor.map((d) => `${d.kind},${fx(d.x)},${fx(d.y)},${d.variant};`).join(''))),
    zones: hex(hashStr(map.zones.map((z) => `${fx(z.x)},${fx(z.y)},${fx(z.radius ?? 0)};`).join(''))),
  };
}

/** Kanonischer Zustandsstring: Units/Buildings nach id sortiert, Credits aller Spieler. */
export function stateString(w) {
  const units = [...w.units].sort((a, b) => a.id - b.id)
    .map((u) => `u${u.id},${u.type},${u.owner},${fx(u.x)},${fx(u.y)},${fx(u.hp)}`);
  const blds = [...w.buildings].sort((a, b) => a.id - b.id)
    .map((b) => `b${b.id},${b.type},${b.owner},${fx(b.hp)}`);
  const cr = w.players.map((p) => fx(p.credits));
  return `${w.tick}|${units.join(';')}|${blds.join(';')}|${cr.join(',')}`;
}

export function runMission(mission, ticks) {
  const w = createWorld(mission, { difficulty: 'normal', aiForHuman: true });
  const result = { id: mission.id, map: mapHashes(w.map), ticks, every: SAMPLE_EVERY, samples: [], events: {}, end: null };
  for (let i = 1; i <= ticks; i++) {
    w.step();
    for (const e of w.drainEvents()) result.events[e.type] = (result.events[e.type] || 0) + 1;
    if (i % SAMPLE_EVERY === 0) {
      result.samples.push({ tick: w.tick, hash: hex(hashStr(stateString(w))), units: w.units.length, buildings: w.buildings.length });
    }
    if (w.mission.status !== 'running') {
      result.end = { tick: w.tick, status: w.mission.status };
      result.ticks = w.tick;
      break;
    }
  }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const which = process.argv[2] || 'all';
  const ticks = Number(process.argv[3] || 10800);
  mkdirSync(resolve(ROOT, 'tests/golden'), { recursive: true });
  for (const m of MISSIONS.filter((x) => which === 'all' || String(x.id) === which)) {
    const a = runMission(m, ticks);
    const b = runMission(m, ticks);
    if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`Mission ${m.id}: JS-Sim nicht deterministisch`);
    writeFileSync(resolve(ROOT, `tests/golden/mission_${m.id}.json`), JSON.stringify(a));
    console.log(`M${m.id}: ${a.samples.length} Samples, Ende ${a.end ? a.end.status + '@' + a.end.tick : 'offen'}, Karte ${a.map.terrain}`);
  }
}
