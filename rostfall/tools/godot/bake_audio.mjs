// Brückenwerkzeug: backt SFX und Musikbausteine aus der WebAudio-Synthese (src/audio/audio.js) als WAV-Dateien.
// Aufruf (in rostfall/): node tools/godot/bake_audio.mjs
// Ausgabe: godot/assets/generated/audio/{sfx,music}/*.wav (16 Bit, mono) und audio_manifest.json.
// Deterministisch (Math.random wird pro Datei aus dem Namen geseedet).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'godot', 'assets', 'generated', 'audio');
for (const sub of ['sfx', 'music']) { mkdirSync(join(outDir, sub), { recursive: true }); for (const f of readdirSync(join(outDir, sub))) rmSync(join(outDir, sub, f)); }

const bundle = await build({ entryPoints: [join(root, 'tools', 'godot', 'bake_audio_entry.js')], bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'error' });
const browser = await chromium.launch();
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push('PAGEERROR: ' + e.message));
await page.setContent('<!doctype html><html><body></body></html>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const res = await page.evaluate(() => window.bakeAudio());
await browser.close();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

function wav({ rate, frames, b64 }) {
  const pcm = Buffer.from(b64, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
let total = 0;
for (const [name, d] of Object.entries(res.sfx)) { const b = wav(d); total += b.length; writeFileSync(join(outDir, 'sfx', name + '.wav'), b); }
for (const [name, d] of Object.entries(res.music)) { const b = wav(d); total += b.length; writeFileSync(join(outDir, 'music', name + '.wav'), b); }
writeFileSync(join(outDir, 'audio_manifest.json'), JSON.stringify(res.manifest, null, 1) + '\n');
console.log(`SFX ${Object.keys(res.sfx).length}, Musikbausteine ${Object.keys(res.music).length}, ${(total / 1048576).toFixed(1)} MB WAV`);
