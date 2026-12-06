// Usage: node tools/play.mjs <scriptfile.js> — führt Playwright-Skript gegen dist/index.html aus
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');
import { pathToFileURL } from 'url';
import { readFileSync } from 'fs';
const steps = process.argv[2] ? readFileSync(process.argv[2], 'utf8') : '';
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() !== 'log' || process.env.VERBOSE) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await page.goto(pathToFileURL('dist/index.html').href);
await page.waitForFunction('window.__done', null, { timeout: 15000 }).catch(() => logs.push('timeout __done'));
await page.waitForTimeout(600);
const fn = new Function('page', 'ctx', `return (async()=>{${steps}})()`);
try { await fn(page, {}); } catch (e) { logs.push('SCRIPTERR: ' + e.message); }
console.log([...new Set(logs)].slice(0, 25).join('\n') || 'no console output');
await b.close();
