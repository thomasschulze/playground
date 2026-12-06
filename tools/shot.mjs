// Usage: node tools/shot.mjs <html> <out.png> [width height] [waitFn]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');
import { pathToFileURL } from 'url';
const [html, out, w = 1280, h = 720] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const logs = [];
p.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
p.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await p.goto(pathToFileURL(html).href);
await p.waitForFunction('window.__done', null, { timeout: 15000 }).catch(() => logs.push('timeout waiting __done'));
await p.waitForTimeout(500);
await p.screenshot({ path: out, fullPage: true });
console.log(logs.join('\n'));
await b.close();
