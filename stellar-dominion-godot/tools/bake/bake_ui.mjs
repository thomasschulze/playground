// Backt Icons, Cursor, Font, Sternenfelder, Planeten-Referenzen: node tools/bake/bake_ui.mjs
import path from 'node:path';
import { openPage, writeDataUrl, writeJson, GODOT } from './harness.mjs';

const h = await openPage('stellar-dominion-godot/tools/bake/page.html');
await h.page.waitForFunction(() => window.__ready === true);
const call = (fn) => h.page.evaluate(async (f) => (await import('./ui_page.js'))[f](), fn);
const writeAtlas = (name, atlases, dir = 'assets/sprites') => {
  const index = { pages: [], frames: {} };
  atlases.forEach((a, i) => {
    writeDataUrl(path.join(GODOT, dir, `${name}_${i}.png`), a.png);
    index.pages.push({ file: `${name}_${i}.png`, w: a.w, h: a.h });
    for (const [k, f] of Object.entries(a.frames)) index.frames[k] = [i, ...f];
  });
  writeJson(path.join(GODOT, dir, `${name}.json`), index);
  console.log(name, Object.keys(index.frames).length, 'Rahmen');
};
writeAtlas('icons', await call('bakeIcons'));
writeAtlas('cursors', await call('bakeCursors'));
const font = await call('bakeFont');
writeDataUrl(path.join(GODOT, 'assets/fonts/pixel_font.png'), font.png);
delete font.png;
writeJson(path.join(GODOT, 'assets/fonts/pixel_font.json'), font);
console.log('font', Object.keys(font.glyphs).length, 'Glyphen');
const stars = await call('bakeStarfields');
const starMeta = {};
for (const [seed, s] of Object.entries(stars)) { writeDataUrl(path.join(GODOT, 'assets/backdrops', `star_${seed}.png`), s.png); starMeta[seed] = s.tint; }
writeJson(path.join(GODOT, 'assets/backdrops/meta.json'), starMeta);
const refs = await call('bakePlanetRefs');
for (const [biome, url] of Object.entries(refs)) writeDataUrl(path.join(GODOT, 'tests/golden/planets', `${biome}_64.png`), url);
if (h.logs.length) console.log(h.logs.join('\n'));
await h.close();
