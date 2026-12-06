// Backt Einheiten-, Gebäude- und Effekt-Atlanten: node tools/bake/bake_sprites.mjs [units|buildings|fx ...]
import path from 'node:path';
import { openPage, writeDataUrl, writeJson, GODOT } from './harness.mjs';

const which = process.argv.slice(2);
const jobs = { units: 'bakeUnits', buildings: 'bakeBuildings', fx: 'bakeFx' };
const h = await openPage('stellar-dominion-godot/tools/bake/page.html');
await h.page.waitForFunction(() => window.__ready === true);
for (const [name, fn] of Object.entries(jobs)) {
  if (which.length && !which.includes(name)) continue;
  const t0 = Date.now();
  const r = await h.page.evaluate(async (f) => {
    const m = await import('./sprites_page.js');
    return m[f]();
  }, fn);
  const index = { pages: [], frames: {}, meta: r.meta || {} };
  r.atlases.forEach((a, i) => {
    writeDataUrl(path.join(GODOT, 'assets/sprites', `${name}_${i}.png`), a.png);
    index.pages.push({ file: `${name}_${i}.png`, w: a.w, h: a.h });
    for (const [k, f] of Object.entries(a.frames)) index.frames[k] = [i, ...f];
  });
  writeJson(path.join(GODOT, 'assets/sprites', `${name}.json`), index);
  console.log(name, `${r.count} Sprites, ${r.unique} eindeutig, ${r.atlases.length} Seiten, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
if (h.logs.length) console.log(h.logs.join('\n'));
await h.close();
