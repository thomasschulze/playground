// Web-Build im headless Chromium laden: node tools/web_smoke.mjs [build/web_artifact] [out.png] [--click]
// Scheitert bei Konsolen-/Seitenfehlern. Ein statischer Server liefert den Ordner (Wasm-MIME), WebGL über SwiftShader.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dir = path.resolve(args[0] || 'build/web_artifact');
const out = args[1] || '/tmp/web_smoke.png';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.png': 'image/png', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const file = path.join(dir, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(dir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
await page.goto(url);
await page.waitForSelector('canvas', { timeout: 60000 });
await page.waitForTimeout(8000);
if (process.argv.includes('--click')) { await page.mouse.click(640, 360); await page.waitForTimeout(3000); }
// --play: Neue Kampagne → Galaxie → Briefing → Landung → Spiel (Klicks in Fensterkoordinaten 1280×720, Faktor 2)
const shots = [];
if (process.argv.includes('--play')) {
  const step = async (name, x, y, wait = 2500) => { await page.mouse.click(x, y); await page.waitForTimeout(wait); const f = out.replace(/\.png$/, `_${name}.png`); await page.screenshot({ path: f }); shots.push(f); };
  await step('start', 640, 369, 3000);      // erster Klick schaltet Audio frei und löst die Szene aus
  await step('galaxy', 640, 369, 5000);
  await step('briefing', 1135, 683, 4000);  // Einsatzbesprechung
  await page.waitForTimeout(8000);          // Lauftext
  await step('landing', 1120, 685, 8000);   // Landung starten
  await step('game', 640, 180, 15000);      // Landung überspringen → Spiel
  await step('game2', 900, 500, 4000);
}
await page.screenshot({ path: out });
await browser.close();
server.close();
const real = problems.filter((p) => !/AudioContext|autoplay|gesture|GL Driver Message/i.test(p));
console.log(`Screenshot: ${out}`);
if (real.length) { console.error(real.join('\n')); process.exit(1); }
console.log('Web-Smoke: keine Konsolenfehler.');
