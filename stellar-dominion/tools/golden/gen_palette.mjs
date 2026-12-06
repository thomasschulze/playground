// Erzeugt scripts/gfx/kit/palette.gd aus stellar-dominion-js/src/gfx/palette.js: node tools/golden/gen_palette.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const { RAMPS, TEAM_RAMPS, CRYSTAL_RAMPS, UI_COLORS, BIOME_PALETTES } = await import(path.join(root, 'stellar-dominion-js/src/gfx/palette.js'));
const arr = (a) => '[' + a.map((c) => '"' + c + '"').join(', ') + ']';
const dict = (o) => '{\n' + Object.entries(o).map(([k, v]) => '\t"' + k + '": ' + (Array.isArray(v) ? arr(v) : '"' + v + '"') + ',').join('\n') + '\n}';
let s = '# GENERIERT von tools/golden/gen_palette.mjs aus stellar-dominion-js/src/gfx/palette.js – nicht von Hand ändern.\nclass_name GfxPalette\nextends RefCounted\n## Farbrampen (dunkel → hell) und UI-Farben als Hex-Strings.\n\n';
s += 'const OUTLINE := "#0a0b10"\n\n';
const keep = Object.fromEntries(['smoke', 'fire', 'energy', 'plasma', 'metal', 'concrete'].map((k) => [k, RAMPS[k]]));
s += 'const RAMPS := ' + dict(keep) + '\n\n';
s += 'const TEAM_RAMPS := ' + dict(TEAM_RAMPS) + '\n\n';
s += 'const CRYSTAL_RAMPS := ' + dict(CRYSTAL_RAMPS) + '\n\n';
const nested = '{\n' + Object.entries(BIOME_PALETTES).map(([k, v]) => '\t"' + k + '": {\n' + Object.entries(v).map(([kk, vv]) => '\t\t"' + kk + '": ' + (Array.isArray(vv) ? arr(vv) : '"' + vv + '"') + ',').join('\n') + '\n\t},').join('\n') + '\n}';
s += 'const BIOME_PALETTES := ' + nested + '\n\n';
s += 'const UI := ' + dict(UI_COLORS) + '\n\n';
s += '\n## Mittelton einer Teamfarbe (Minimap-Pixel, Beschriftungen).\nstatic func team_color(key: String, shade: int = 4) -> Color:\n\tvar ramp: Array = TEAM_RAMPS.get(key, TEAM_RAMPS["blue"])\n\treturn Color(String(ramp[mini(ramp.size() - 1, shade)]))\n';
fs.writeFileSync(path.join(here, '../../scripts/gfx/kit/palette.gd'), s);
