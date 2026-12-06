// Erzeugt scripts/data/*.gd aus stellar-dominion-js/src/data/*.js (Namen und Werte identisch) und
// tests/golden/data_dump.json (Referenz für den Vollständigkeitstest).
//   node tools/golden/gen_data.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = resolve(ROOT, '../stellar-dominion-js/src/data');
const imp = (f) => import(pathToFileURL(resolve(SRC, f)).href);

const [units, buildings, weapons, terrain, biomes, factions, options, missions] = await Promise.all(
  ['units.js', 'buildings.js', 'weapons.js', 'terrain.js', 'biomes.js', 'factions.js', 'options.js', 'missions.js'].map(imp));

// Schlüssel, die in GDScript immer als float erscheinen sollen (Schutz vor Ganzzahldivision).
const FLOAT_KEYS = new Set(['speed', 'range', 'minRange', 'cooldown', 'splash', 'inaccuracy', 'aggression', 'fieldRichness', 'x', 'y']);
const FLOAT_ROOTS = new Set(['WARHEAD_VS_ARMOR', 'GAME_SPEEDS']);
// x/y sind in Layouts ganzzahlig (Tile-Offsets), in `galaxy` float: nur dort float erzwingen.
function lit(v, key = '', path = [], depth = 0) {
  const ind = '\t'.repeat(depth + 1);
  const end = '\t'.repeat(depth);
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') {
    const asFloat = FLOAT_KEYS.has(key) && !(['x', 'y'].includes(key) && !path.includes('galaxy'));
    if (Number.isInteger(v)) return asFloat || FLOAT_ROOTS.has(path[0]) || path.includes('speed') ? v.toFixed(1) : String(v);
    return String(v);
  }
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return '[]';
    const simple = v.every((e) => e === null || typeof e !== 'object');
    if (simple) return '[' + v.map((e) => lit(e, key, path, depth)).join(', ') + ']';
    return '[\n' + v.map((e) => ind + lit(e, key, path, depth + 1)).join(',\n') + ',\n' + end + ']';
  }
  const entries = Object.entries(v);
  if (entries.length === 0) return '{}';
  const flat = entries.every(([, e]) => e === null || typeof e !== 'object') && entries.length <= 4;
  const body = (k, e) => `${JSON.stringify(k)}: ${lit(e, k, [...path, k], depth + 1)}`;
  if (flat) return '{ ' + entries.map(([k, e]) => body(k, e)).join(', ') + ' }';
  return '{\n' + entries.map(([k, e]) => ind + body(k, e)).join(',\n') + ',\n' + end + '}';
}

const HEADER = (src, extra = '') => `# GENERIERT von tools/golden/gen_data.mjs aus stellar-dominion-js/src/data/${src} – nicht von Hand ändern.
# Schlüssel und Werte sind identisch zum JS-Original.${extra}
`;
const out = {};
const emit = (file, cls, src, body, extra = '') => {
  out[file] = HEADER(src, extra) + `class_name ${cls}\nextends RefCounted\n\n` + body;
};
const cst = (name, value) => `const ${name} := ${lit(value, name, [name])}\n`;

emit('units.gd', 'UnitDefs', 'units.js', cst('UNITS', units.UNITS));
emit('buildings.gd', 'BuildingDefs', 'buildings.js', cst('BUILDINGS', buildings.BUILDINGS) + '\n' + cst('PRODUCTION_CATEGORIES', buildings.PRODUCTION_CATEGORIES));
emit('weapons.gd', 'WeaponDefs',
  'weapons.js', `const INF := "inf"\nconst LIGHT := "light"\nconst HEAVY := "heavy"\nconst BUILDING := "building"\nconst AIR := "air"\n\n` +
  cst('WARHEAD_VS_ARMOR', weapons.WARHEAD_VS_ARMOR) + '\n' + cst('WEAPONS', weapons.WEAPONS), '\n# Armor-Werte oben entsprechen `Armor.*` im JS-Original.');
emit('terrain_defs.gd', 'TerrainDefs', 'terrain.js',
  `# Terrain-Ids (eine pro Kartenfeld)\nconst GROUND := 0\nconst ROUGH := 1\nconst ROCK := 2\nconst MOUNTAIN := 3\nconst LIQUID := 4\nconst FOREST := 5\n\n` +
  `# Bewegungsklassen\nconst FOOT := "foot"\nconst WHEEL := "wheel"\nconst TRACK := "track"\nconst AIR := "air"\n\n` +
  `const RESOURCE_MAX := ${terrain.RESOURCE_MAX}\n\n` + cst('TERRAIN_INFO', terrain.TERRAIN_INFO));
emit('biomes.gd', 'BiomeDefs', 'biomes.js', cst('BIOMES', biomes.BIOMES));
emit('factions.gd', 'FactionDefs', 'factions.js', cst('TEAM_COLORS', factions.TEAM_COLORS) + '\n' + cst('FACTIONS', factions.FACTIONS));
emit('options_defs.gd', 'OptionDefs', 'options.js',
  cst('GAME_SPEEDS', options.GAME_SPEEDS) + '\n' + cst('DIFFICULTIES', options.DIFFICULTIES) +
  `\n## Anzeigename pro Spieltempo.\nconst SPEED_LABELS := ${lit(Object.fromEntries(Object.entries(options.SPEED_LABELS).map(([k, v]) => [k, v])), 'SPEED_LABELS', ['SPEED_LABELS'])}\n`);
emit('missions.gd', 'MissionDefs', 'missions.js', cst('MISSIONS', missions.MISSIONS) + `

## Missionsdefinition per Id oder \`{}\`.
static func mission_by_id(id: int) -> Dictionary:
	for m: Dictionary in MISSIONS:
		if m["id"] == id:
			return m
	return {}
`);

const dir = resolve(ROOT, 'scripts/data');
mkdirSync(dir, { recursive: true });
for (const [f, text] of Object.entries(out)) writeFileSync(resolve(dir, f), text);

const dump = {
  UNITS: units.UNITS, BUILDINGS: buildings.BUILDINGS, PRODUCTION_CATEGORIES: buildings.PRODUCTION_CATEGORIES,
  WARHEAD_VS_ARMOR: weapons.WARHEAD_VS_ARMOR, WEAPONS: weapons.WEAPONS, TERRAIN_INFO: terrain.TERRAIN_INFO,
  RESOURCE_MAX: terrain.RESOURCE_MAX, BIOMES: biomes.BIOMES, TEAM_COLORS: factions.TEAM_COLORS, FACTIONS: factions.FACTIONS,
  GAME_SPEEDS: options.GAME_SPEEDS, DIFFICULTIES: options.DIFFICULTIES, SPEED_LABELS: options.SPEED_LABELS, MISSIONS: missions.MISSIONS,
};
mkdirSync(resolve(ROOT, 'tests/golden'), { recursive: true });
writeFileSync(resolve(ROOT, 'tests/golden/data_dump.json'), JSON.stringify(dump));
console.log('data: ' + Object.keys(out).length + ' Dateien, Dump ' + JSON.stringify(dump).length + ' Bytes');
