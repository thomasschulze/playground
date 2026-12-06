// Usage: node shoot.cjs <entry.js> <out.png> [width] [height] [scale]
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
(async () => {
  const [entry, out, w = '1280', h = '900', scale = '1', hash = ''] = process.argv.slice(2);
  const root = path.resolve(__dirname, '../..');
  const bundle = path.join(__dirname, 'out', path.basename(entry, '.js') + '.bundle.js');
  execSync(`${root}/node_modules/.bin/esbuild ${path.join(__dirname, entry)} --bundle --format=iife --outfile=${bundle} --log-level=warning`, { stdio: 'inherit' });
  const html = path.join(__dirname, 'out', path.basename(entry, '.js') + '.html');
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#111"><canvas id="c"></canvas><script src="${path.basename(bundle)}"></script></body></html>`);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  await page.goto('file://' + html + (hash ? '#' + hash : ''));
  await page.waitForFunction(() => window.__done === true, null, { timeout: 120000 }).catch(() => logs.push('timeout'));
  await page.screenshot({ path: out, fullPage: true });
  const result = await page.evaluate(() => window.__result || null);
  console.log(logs.join('\n'));
  if (result) console.log(JSON.stringify(result, null, 1));
  await browser.close();
})();
