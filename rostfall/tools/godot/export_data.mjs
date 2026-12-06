// Brückenwerkzeug: src/data/*.js → godot/scripts/data/*.gd (const-Dictionaries).
// Aufruf (in rostfall/): node tools/godot/export_data.mjs
// Ganzzahlen werden zu int, Nicht-Ganzzahlen zu float. Funktionen (xpForLevel) werden von Hand in
// godot/scripts/core/ übertragen und hier übersprungen. Läuft deterministisch (zweiter Lauf ändert nichts).
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'godot', 'scripts', 'data');
mkdirSync(outDir, { recursive: true });

const MODULES = ['classes', 'skills', 'status', 'enemies', 'items', 'tiles', 'dungeons', 'quests', 'difficulties'];

const str = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"';
const num = (n) => {
  if (Number.isInteger(n)) return String(n);
  if (!Number.isFinite(n)) throw new Error('nicht endlich: ' + n);
  const s = String(n);
  if (/e/i.test(s)) throw new Error('Exponent-Schreibweise nicht unterstützt: ' + s);
  return s;
};
const isIntKey = (k) => /^(0|[1-9]\d*)$/.test(k);

function gd(v, ind) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return str(v);
  if (typeof v === 'number') return num(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  const pad = '\t'.repeat(ind + 1), end = '\t'.repeat(ind);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    const items = v.map((x) => gd(x, ind + 1));
    const flat = '[' + items.join(', ') + ']';
    if (flat.length <= 110 && !flat.includes('\n')) return flat;
    return '[\n' + items.map((x) => pad + x).join(',\n') + '\n' + end + ']';
  }
  if (typeof v === 'object') {
    const keys = Object.keys(v);
    if (!keys.length) return '{}';
    const items = keys.map((k) => (isIntKey(k) ? k : str(k)) + ': ' + gd(v[k], ind + 1));
    const flat = '{' + items.join(', ') + '}';
    if (flat.length <= 110 && !flat.includes('\n')) return flat;
    return '{\n' + items.map((x) => pad + x).join(',\n') + '\n' + end + '}';
  }
  throw new Error('Typ nicht unterstützt: ' + typeof v);
}

const written = [];
for (const name of MODULES) {
  const mod = await import(join(root, 'src', 'data', name + '.js'));
  let out = `# GENERIERT aus src/data/${name}.js durch tools/godot/export_data.mjs – nicht von Hand ändern!\n`;
  out += '# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).\n';
  out += 'extends RefCounted\n\n';
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function') { out += `# ${key}(): Funktion, von Hand in scripts/core übertragen.\n\n`; continue; }
    out += `const ${key} = ${gd(val, 0)}\n\n`;
  }
  const file = join(outDir, name + '.gd');
  writeFileSync(file, out.replace(/\n+$/, '\n'));
  written.push(name + '.gd');
}
console.log('geschrieben:', written.join(', '));
