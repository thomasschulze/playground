// Brückenwerkzeug: backt die prozedurale Pixel-Art in PNG-Atlanten + manifest.json (Phase-A-Grafik für Godot).
// Aufruf (in rostfall/): node tools/godot/bake_art.mjs
// Ausgabe: godot/assets/generated/art/{tiles,props,actors,icons}.png, manifest.json,
//          godot/tests/golden/hero/*.png + hero_combos.json (Referenz für den Held-Generator, Phase 7)
// Deterministisch: zweimaliges Backen ergibt bitgleiche Dateien.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const artOut = join(root, 'godot', 'assets', 'generated', 'art');
const heroOut = join(root, 'godot', 'tests', 'golden', 'hero');
mkdirSync(artOut, { recursive: true });
mkdirSync(heroOut, { recursive: true });

// Die Art-Module exportieren ihre Schlüsseltabellen nicht. Ein esbuild-Plugin hängt die Exporte nur im Bundle an
// (die Quelldateien bleiben unverändert).
const EXTRA = { 'icons.js': 'export { ITEM, SK };' };
const exposeTables = {
  name: 'expose-tables',
  setup(b) {
    b.onResolve({ filter: /\?exports$/ }, (a) => ({ path: join(dirname(a.importer), a.path.replace(/\?exports$/, '')), namespace: 'expose' }));
    b.onLoad({ filter: /.*/, namespace: 'expose' }, (a) => {
      const extra = EXTRA[a.path.split('/').pop()];
      return { contents: readFileSync(a.path, 'utf8') + '\n' + extra, loader: 'js', resolveDir: dirname(a.path) };
    });
  },
};
const bundle = await build({
  entryPoints: [join(root, 'tools', 'godot', 'bake_entry.js')],
  bundle: true, write: false, format: 'iife', target: 'es2022', plugins: [exposeTables], logLevel: 'error',
});

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const problems = [];
page.on('pageerror', (e) => problems.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
await page.setContent('<!doctype html><html><body></body></html>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const res = await page.evaluate(() => window.bakeAll());
await browser.close();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const png = (url) => Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64');
for (const f of readdirSync(artOut)) rmSync(join(artOut, f));
for (const [name, url] of Object.entries(res.atlases)) writeFileSync(join(artOut, name), png(url));
writeFileSync(join(artOut, 'manifest.json'), JSON.stringify(res.manifest, null, 1) + '\n');
for (const f of readdirSync(heroOut)) rmSync(join(heroOut, f));
for (const h of res.heroRefs) writeFileSync(join(heroOut, h.name + '.png'), png(h.png));
writeFileSync(join(heroOut, 'hero_combos.json'), JSON.stringify(res.heroRefs.map(({ png: _p, ...rest }) => rest), null, 1) + '\n');
const m = res.manifest;
console.log(`Atlanten: ${Object.keys(res.atlases).join(', ')}`);
console.log(`Böden ${Object.keys(m.floors).length}, Fronten ${Object.keys(m.fronts).length}, Oberseiten ${Object.keys(m.tops).length}, Props ${Object.keys(m.props).length}, Akteure ${Object.keys(m.actors).length}, Icons ${Object.keys(m.icons).length}, Helden-Referenzen ${res.heroRefs.length}`);
