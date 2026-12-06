// JS-Referenz zum Godot-Shot: node tools/bake/js_world_shot.mjs <out.png> [mission] [tick]
import { openPage, writeDataUrl } from './harness.mjs';
const [out, mission = '1', tick = '600'] = process.argv.slice(2);
const h = await openPage(`stellar-dominion-godot/tools/bake/js_world_shot.html?mission=${mission}&tick=${tick}`);
await h.page.waitForFunction(() => window.__done === true, null, { timeout: 120000 });
writeDataUrl(out, await h.page.evaluate(() => document.getElementById('c').toDataURL('image/png')));
if (h.logs.length) console.log(h.logs.join('\n'));
await h.close();
