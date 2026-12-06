// Referenzbilder aus dem JS-Original (nur lesend): Titel, Galaxie, Briefing, Spiel mit Seitenleiste.
// Aufruf: node tools/compare/js_shots.mjs <pfad/zu/dist/index.html> <ausgabeordner>
// Playwright muss auflösbar sein (NODE_PATH=/opt/node-tools/node_modules).
import { createRequire } from 'node:module';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [html, out] = [process.argv[2], process.argv[3] || '/tmp/js_shots'];
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
const sleep = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.locator('#screen').screenshot({ path: path.join(out, name + '.png') }); console.log('shot', name); };
const click = async (x, y) => { await page.mouse.move(x, y); await sleep(40); await page.mouse.down(); await sleep(40); await page.mouse.up(); await sleep(80); };
const waitScene = async (n) => { await page.waitForFunction((s) => window.__sd && window.__sd.scene === s, n, { timeout: 8000 }); await sleep(300); };
const sd = (fn, arg) => page.evaluate(fn, arg);

await page.goto('file://' + path.resolve(html));
await sleep(800);
await click(320, 200); // Start-Sperre
await sleep(2000);
await shot('title');
await click(320, 185); // Neue Kampagne
await waitScene('galaxy');
await sleep(1500);
await shot('galaxy');
await click(569, 342);
await waitScene('briefing');
await sleep(6000);
await shot('briefing');
await sd(() => window.__sd.startMission(1));
await waitScene('game');
await sd(() => window.__sd.fastForward(840));
await sleep(300);
const mcv = await sd(() => { const u = window.__sd.world.units.find((u) => u.type === 'mcv' && u.owner === 0); return { x: u.x, y: u.y }; });
await sd(([x, y]) => window.__sd.centerOn(x, y), [mcv.x, mcv.y]);
await sleep(200);
const s = await sd(([x, y]) => { const c = window.__sd.camera; return { x: x * 24 - Math.round(c.x), y: y * 24 - Math.round(c.y) }; }, [mcv.x, mcv.y]);
await click(s.x, s.y);
await click(s.x, s.y);
await sd(() => window.__sd.fastForward(240));
await click(539, 176);
await sd(() => window.__sd.fastForward(900));
await page.mouse.move(520, 200);
await sleep(300);
await shot('game');
await browser.close();
