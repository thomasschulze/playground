// Rendert die JS-Referenz (gfx-preview/sheet_units.js) als PNG: node tools/bake/js_sheet.mjs <out.png>
import { openPage, writeDataUrl } from './harness.mjs';
const h = await openPage('stellar-dominion-godot/tools/bake/js_sheet.html');
await h.page.waitForFunction(() => window.__done === true, null, { timeout: 60000 });
writeDataUrl(process.argv[2], await h.page.evaluate(() => document.getElementById('c').toDataURL('image/png')));
if (h.logs.length) console.log(h.logs.join('\n'));
await h.close();
