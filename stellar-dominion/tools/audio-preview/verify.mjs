// Headless verification of the audio layer in Chromium (dev only).
// Usage: node tools/audio-preview/verify.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('file://' + path.join(here, 'index.html'));

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failures++; };

// Offline renders of effects through a real AudioContext.
const names = await page.evaluate(() => window.__audioTest.SFX_NAMES);
for (const name of names) {
  const r = await page.evaluate((n) => window.__audioTest.renderSfx(n), name);
  check(r.peak > 0.2 && r.peak <= 1.0 && r.audibleSec > 0.01 && r.audibleSec < 3.5,
    `sfx ${name.padEnd(20)} peak=${r.peak.toFixed(2)} rms=${r.rms.toFixed(3)} len=${r.audibleSec.toFixed(2)}s`);
}

// Offline renders of every music track (pre-limiter mix levels).
const tracks = await page.evaluate(() => window.__audioTest.TRACK_KEYS);
for (const key of tracks) {
  const r = await page.evaluate((k) => window.__audioTest.renderTrack(k, 16), key);
  check(r.peak > 0.1 && r.peak <= 1.0 && r.rms > 0.01, `track ${key.padEnd(9)} peak=${r.peak.toFixed(2)} rms=${r.rms.toFixed(3)}`);
}

// Realtime: unlock, run music scheduling for a while, fire all effects and voice lines.
await page.click('#start');
const realtime = await page.evaluate(async () => {
  const { audio } = window.__audioTest;
  audio.music.play('menu');
  await new Promise((r) => setTimeout(r, 2500));
  audio.music.play('lava', { fade: 1 });
  audio.music.setIntensity(1);
  for (const n of window.__audioTest.SFX_NAMES) audio.sfx(n, { volume: 0.5, pan: -0.5 });
  for (const k of window.__audioTest.VOICE_KEYS) audio.voice.say(k);
  const director = audio.createDirector({ player: 0, getViewTiles: () => ({ x: 0, y: 0, w: 20, h: 15 }) });
  for (let i = 0; i < 50; i++) director.handleEvent({ type: 'weaponFired', weapon: 'rifle', x: 5, y: 5, owner: 1 });
  director.handleEvent({ type: 'exploded', size: 4, x: 5, y: 5 });
  director.handleEvent({ type: 'missionWon' });
  await new Promise((r) => setTimeout(r, 3500));
  return { unlocked: audio.unlocked, current: audio.music.current };
});
check(realtime.unlocked, 'audio context unlocked');
check(realtime.current === 'victory', `music switched to stinger (current=${realtime.current})`);
check(errors.length === 0, `no console errors ${errors.length ? JSON.stringify(errors.slice(0, 5)) : ''}`);

await browser.close();
console.log(failures ? `${failures} check(s) failed` : 'ALL AUDIO CHECKS PASSED');
process.exit(failures ? 1 : 0);
