// Backt das Gelände jeder Mission: node tools/bake/bake_terrain.mjs [1..8 ...]
import path from 'node:path';
import { openPage, writeDataUrl, writeJson, GODOT } from './harness.mjs';

const only = process.argv.slice(2).map(Number);
const h = await openPage('stellar-dominion-godot/tools/bake/page.html');
await h.page.waitForFunction(() => window.__ready === true);
for (let n = 1; n <= 8; n++) {
  if (only.length && !only.includes(n)) continue;
  const t0 = Date.now();
  const r = await h.page.evaluate(async (m) => (await import('./terrain_page.js')).bakeTerrain(m), n);
  const dir = path.join(GODOT, 'assets/terrain', `m${n}`);
  writeDataUrl(path.join(dir, 'base.png'), r.base);
  if (r.liquid) writeDataUrl(path.join(dir, 'liquid_mask.png'), r.liquid);
  writeDataUrl(path.join(dir, 'minimap.png'), r.minimap);
  writeJson(path.join(dir, 'meta.json'), r.meta);
  console.log(`M${n} ${r.meta.biome} ${r.meta.width_px}x${r.meta.height_px} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
if (!only.length) {
  const frames = await h.page.evaluate(async () => (await import('./terrain_page.js')).bakeLiquidFrames());
  for (const [kind, url] of Object.entries(frames)) writeDataUrl(path.join(GODOT, 'assets/terrain', `liquid_${kind}.png`), url);
}
if (h.logs.length) console.log(h.logs.join('\n'));
await h.close();
