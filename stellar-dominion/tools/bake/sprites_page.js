// Im Browser: erzeugt alle statischen Sprites über die echte SpriteBank des JS-Spiels.
import { SpriteBank, VEHICLE_FACINGS, INFANTRY_FACINGS } from '/stellar-dominion-js/src/gfx/sprites/SpriteBank.js';
import { HEAD_MODELS, VEHICLE_MODELS } from '/stellar-dominion-js/src/gfx/sprites/vehicleModels.js';
import { UNITS } from '/stellar-dominion-js/src/data/units.js';
import { BUILDINGS } from '/stellar-dominion-js/src/data/buildings.js';
import { TEAM_RAMPS, CRYSTAL_RAMPS, BIOME_PALETTES, RAMPS } from '/stellar-dominion-js/src/gfx/palette.js';
import { packAtlas } from './atlas.js';

const TEAMS = Object.keys(TEAM_RAMPS);
const CRYSTALS = Object.keys(CRYSTAL_RAMPS);
const BIOMES = Object.keys(BIOME_PALETTES);

/** Entfernt Duplikate (gleiche Pixel) und liefert { atlases, count, unique }. */
function build(entries) {
  const seen = new Map();
  const unique = [];
  const alias = {};
  for (const e of entries) {
    if (!e.sprite) continue;
    const sig = e.sprite.canvas.toDataURL() + '|' + e.sprite.ox + '|' + e.sprite.oy + '|' + JSON.stringify(e.sprite.meta || null);
    if (seen.has(sig)) alias[e.key] = seen.get(sig);
    else { seen.set(sig, e.key); unique.push(e); }
  }
  const atlases = packAtlas(unique);
  // Alias-Schlüssel zeigen auf denselben Rahmen
  for (const a of atlases) for (const [k, target] of Object.entries(alias)) if (a.frames[target]) a.frames[k] = a.frames[target];
  return { atlases, count: entries.length, unique: unique.length };
}

export function bakeUnits() {
  const bank = new SpriteBank();
  const out = [];
  for (const [type, def] of Object.entries(UNITS)) {
    if (def.move === 'beast' || def.special === 'beast') continue;
    if (def.move === 'foot') {
      for (const team of TEAMS) for (let d = 0; d < INFANTRY_FACINGS; d++) for (let fr = 0; fr < 6; fr++) {
        out.push({ key: `i/${type}/${team}/${d}/${fr}`, sprite: bank.infantry(type, team, d, fr) });
      }
      continue;
    }
    const variants = type === 'harvester' ? [0, 1, 2, 3] : [0];
    for (const team of TEAMS) for (let f = 0; f < VEHICLE_FACINGS; f++) for (let fr = 0; fr < 3; fr++) for (const v of variants) {
      const crystals = v > 0 ? CRYSTALS : ['cyan'];
      for (const c of crystals) out.push({ key: `v/${type}/${team}/${f}/${fr}/${v}${v > 0 ? '/' + c : ''}`, sprite: bank.vehicle(type, team, f, fr, v, c) });
    }
    if (bank.hasTurret(type)) for (const team of TEAMS) for (let f = 0; f < VEHICLE_FACINGS; f++) out.push({ key: `t/${type}/${team}/${f}`, sprite: bank.turret(type, team, f) });
    if (def.move === 'air') for (let f = 0; f < VEHICLE_FACINGS; f++) out.push({ key: `as/${type}/${f}`, sprite: bank.airShadow(type, f) });
  }
  const meta = { turretLift: {}, hasTurret: {} };
  for (const type of Object.keys(UNITS)) { meta.turretLift[type] = bank.turretLift(type); meta.hasTurret[type] = bank.hasTurret(type); }
  return { ...build(out), meta };
}

export function bakeBuildings() {
  const bank = new SpriteBank();
  const out = [];
  for (const [type, def] of Object.entries(BUILDINGS)) {
    if (def.wall) {
      for (const team of TEAMS) for (let mask = 0; mask < 16; mask++) for (const dmg of [false, true]) out.push({ key: `w/${team}/${mask}/${dmg ? 1 : 0}`, sprite: bank.wall(team, mask, dmg) });
      continue;
    }
    for (const team of TEAMS) for (const dmg of [false, true]) for (const pw of [true, false]) {
      for (const c of CRYSTALS) out.push({ key: `b/${type}/${team}/${dmg ? 1 : 0}/${pw ? 1 : 0}/${c}`, sprite: bank.building(type, team, { damaged: dmg, powered: pw, crystal: c }) });
    }
  }
  for (const type of Object.keys(HEAD_MODELS)) for (const team of TEAMS) for (let f = 0; f < VEHICLE_FACINGS; f++) out.push({ key: `h/${type}/${team}/${f}`, sprite: bank.head(type, team, f) });
  return build(out);
}

export function bakeFx() {
  const bank = new SpriteBank();
  const out = [];
  for (const c of CRYSTALS) {
    for (let level = 1; level <= 3; level++) for (let v = 0; v < 4; v++) out.push({ key: `c/${c}/${level}/${v}`, sprite: bank.crystal(c, level, v) });
    out.push({ key: `s/${c}`, sprite: bank.spring(c) });
  }
  for (const t of ['shell', 'rocket', 'missile', 'plasma']) for (let f = 0; f < 16; f++) out.push({ key: `p/${t}/${f}`, sprite: bank.projectile(t, f) });
  for (let size = 1; size <= 4; size++) bank.explosion(size).forEach((s, i) => out.push({ key: `e/${size}/${i}`, sprite: s }));
  const tones = { smoke: RAMPS.smoke, concrete: RAMPS.concrete };
  for (const b of BIOMES) tones['dust_' + b] = BIOME_PALETTES[b].ground.slice(1, 7);
  for (const [tone, ramp] of Object.entries(tones)) {
    bank.registerRamp(tone, ramp);
    for (let r = 1; r <= 10; r++) out.push({ key: `sm/${r}/${tone}`, sprite: bank.smoke(r, tone) });
  }
  for (let r = 3; r <= 12; r++) for (let s = 0; s < 4; s++) out.push({ key: `sc/${r}/${s}`, sprite: bank.scorch(r, s) });
  for (let f = 0; f < 4; f++) { out.push({ key: `bh/${f}`, sprite: bank.beastHead(f) }); out.push({ key: `bm/${f}`, sprite: bank.beastMound(f) }); }
  for (const r of [6, 7, 9]) out.push({ key: `bs/${r}`, sprite: bank.beastSegment(r) });
  return build(out);
}
