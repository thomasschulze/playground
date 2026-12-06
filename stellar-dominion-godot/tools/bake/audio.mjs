// Audio-Bake (Phase 6): SFX, Musik-Stems und Stimmen-Chirps aus stellar-dominion/src/audio nach assets/audio.
//
//   node tools/bake/audio.mjs                 alles backen (assets/audio/**, manifest.json)
//   node tools/bake/audio.mjs --only=sfx      nur sfx | voice | music (das Manifest wird immer neu geschrieben,
//                                             fehlende Teile werden aus dem vorhandenen Manifest uebernommen)
//   node tools/bake/audio.mjs --verify        bakt in ein Temp-Verzeichnis und vergleicht bitgenau mit assets/audio
//
// SFX und Chirps sind reine DSP-Puffer (SampleBuffer) und werden direkt in Node gerendert: derselbe Code und dieselben
// Samples, die der Browser abspielt. Die Musik braucht Web Audio (Oszillatoren, Biquad, Delay) und laeuft deshalb per
// OfflineAudioContext in headless Chromium (Playwright). Alles ist deterministisch (feste Seeds, ffmpeg bitexact).

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { encodeOgg, decodeOgg, encodeLimited, levels, sha256, r4, fromBase64, PEAK_LIMIT } from './audio_encode.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GODOT = path.resolve(HERE, '../..');
const ROOT = path.resolve(GODOT, '..');
const SRC_AUDIO = path.join(ROOT, 'stellar-dominion/src/audio');
const DEFAULT_OUT = path.join(GODOT, 'assets/audio');

// ---------------------------------------------------------------- Parameter (Groessenbudget: alles <= 6 MiB)
const SFX_RATE = 24000;          // wie SFX_SAMPLE_RATE in sfx.js
const SFX_QUALITY = 0;
const SFX_VARIANTS = 3;
const VOICE_RATE = 22050;        // wie renderChirp()
const VOICE_QUALITY = 0;
const MUSIC_RATE = 24000;
const MUSIC_BITRATE = '20k';    // ABR: ~30 % kleiner als Qualitaetsmodus, genug fuer die Lo-Fi-Synthesizer
const MUSIC_WORKERS = 3;
/** Ab dieser Intensitaet spielen Kampf-Schlagzeug und minIntensity-Schichten (BATTLE_THRESHOLD in sequencer.js). */
const BATTLE_THRESHOLD = 0.6;
const CALM_INTENSITY = 0.35;
const GATE_FADE_SEC = 1.5;

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const only = flag('only');
const verify = args.includes('--verify');

const rel = (p) => p.split(path.sep).join('/');
const write = (outDir, relPath, data) => {
  const file = path.join(outDir, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

/** Pegel/Pruefsumme einer geschriebenen OGG-Datei fuer das Manifest. */
function fileInfo(relPath, ogg, decoded, rate, scale) {
  const lv = levels(decoded, rate);
  return {
    path: relPath, bytes: ogg.length, sha256: sha256(ogg), scale,
    duration: r4(lv.duration), audible: r4(lv.audible), peak: r4(lv.peak), rms: r4(lv.rms),
  };
}

/**
 * OGG schreiben (dekodierte Spitze <= PEAK_LIMIT) und Pegel erfassen. `scale` < 1 heisst: die Quelle wurde abgesenkt,
 * die Laufzeit gleicht das per Verstaerkung 1/scale aus (SFX, Chirps).
 */
function bakeFile(outDir, relPath, samples, rate, quality) {
  const { ogg, decoded, scale } = encodeLimited(samples, rate, quality);
  write(outDir, relPath, ogg);
  return fileInfo(relPath, ogg, decoded, rate, scale);
}

// ---------------------------------------------------------------- SFX
async function bakeSfx(outDir) {
  const { SFX_RECIPES, SFX_NAMES } = await import(pathToFileURL(path.join(SRC_AUDIO, 'sfx-recipes.js')));
  const { SampleBuffer } = await import(pathToFileURL(path.join(SRC_AUDIO, 'dsp.js')));

  // Zufallsanteil der Rezepte = Rauschen/Knistern (feste Seeds). Varianten verschieben diese Seeds.
  let seedOffset = 0;
  let randomCalls = 0;
  for (const method of ['noise', 'crackle']) {
    const original = SampleBuffer.prototype[method];
    const fallback = method === 'noise' ? 7 : 3;
    SampleBuffer.prototype[method] = function patched(opts) {
      randomCalls++;
      return original.call(this, { ...opts, seed: (opts.seed ?? fallback) + seedOffset });
    };
  }

  const result = {};
  for (const name of SFX_NAMES) {
    const recipe = SFX_RECIPES[name];
    seedOffset = 0;
    randomCalls = 0;
    const first = recipe.render(SFX_RATE);
    const randomized = randomCalls > 0 && recipe.variation > 0;
    const count = randomized ? SFX_VARIANTS : 1;
    const files = [];
    for (let v = 0; v < count; v++) {
      seedOffset = v * 997;
      const buf = v === 0 ? first : recipe.render(SFX_RATE);
      const relPath = count === 1 ? `sfx/${name}.ogg` : `sfx/${name}_${v + 1}.ogg`;
      files.push(bakeFile(outDir, relPath, buf.data, SFX_RATE, SFX_QUALITY));
    }
    seedOffset = 0;
    result[name] = {
      gain: recipe.gain, max_voices: recipe.maxVoices, variation: recipe.variation, min_interval: recipe.minInterval,
      sample_rate: SFX_RATE, files,
    };
  }
  return result;
}

// ---------------------------------------------------------------- Stimme (gebackene Chirps)
async function bakeVoice(outDir) {
  const { VOICE_LINES, renderChirp } = await import(pathToFileURL(path.join(SRC_AUDIO, 'voice.js')));
  const result = {};
  for (const [key, line] of Object.entries(VOICE_LINES)) {
    const texts = Array.isArray(line.text) ? line.text : [line.text];
    const files = texts.map((text, i) => {
      const relPath = texts.length === 1 ? `voice/${key}.ogg` : `voice/${key}_${i + 1}.ogg`;
      return { text, ...bakeFile(outDir, relPath, renderChirp(text, VOICE_RATE).data, VOICE_RATE, VOICE_QUALITY) };
    });
    result[key] = { priority: line.priority, cooldown: line.cooldown ?? null, sample_rate: VOICE_RATE, files };
  }
  return result;
}

// ---------------------------------------------------------------- Musik
/** Stem-Plan eines Tracks: welche Schichten in welche Datei und ab welcher Intensitaet sie hoerbar sind. */
function planStems(spec) {
  const names = Object.keys(spec.layers);
  const gated = names.filter((n) => (spec.layers[n].minIntensity ?? 0) > 0);
  const splitDrums = !!spec.layers.drums?.calmPattern;
  const base = names.filter((n) => !gated.includes(n) && !(splitDrums && n === 'drums'));
  const stems = [{ name: spec.loop === false ? 'full' : 'base', layers: base, intensity: 1 }];
  if (splitDrums) {
    stems.push({ name: 'drums_calm', layers: ['drums'], intensity: CALM_INTENSITY, gate: { max: BATTLE_THRESHOLD } });
    stems.push({ name: 'drums_battle', layers: ['drums'], intensity: 1, gate: { min: BATTLE_THRESHOLD } });
  }
  for (const n of gated) stems.push({ name: n, layers: [n], intensity: 1, gate: { min: spec.layers[n].minIntensity } });
  return stems;
}

function startServer() {
  const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
  const bootPage = '<!DOCTYPE html><meta charset="utf-8"><script type="module">'
    + 'import * as bake from "/stellar-dominion-godot/tools/bake/audio_page.mjs"; window.__bake = bake; window.__ready = true;'
    + '</script>';
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/__audio_bake.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(bootPage); return; }
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/**
 * Kodiert alle Stems eines Tracks mit einem gemeinsamen Absenkfaktor, sodass jeder Stem und beide Gesamtmixe
 * (voll = alle Stems ausser dem ruhigen Schlagzeug, ruhig = ohne Kampf-Schichten) unter PEAK_LIMIT bleiben.
 */
function encodeTrack(jobs, rendered) {
  const mix = (decoded, pick) => {
    const parts = jobs.filter((j) => pick(j.stem)).map((j) => decoded.get(j.relPath));
    const sum = new Float32Array(Math.max(...parts.map((d) => d.length)));
    for (const d of parts) for (let i = 0; i < d.length; i++) sum[i] += d[i];
    return levels(sum, MUSIC_RATE);
  };
  let scale = 1;
  for (let pass = 0; ; pass++) {
    const encoded = new Map();
    for (const j of jobs) encoded.set(j.relPath, encodeLimited(rendered.get(j.relPath), MUSIC_RATE, MUSIC_BITRATE, 10, scale));
    const decoded = new Map([...encoded].map(([k, v]) => [k, v.decoded]));
    const battle = mix(decoded, (st) => !st.gate || st.gate.min !== undefined);
    const calm = mix(decoded, (st) => !st.gate || st.gate.max !== undefined);
    const stemPeak = Math.max(...jobs.map((j) => levels(decoded.get(j.relPath), MUSIC_RATE).peak));
    const peak = Math.max(battle.peak, calm.peak, stemPeak);
    if (peak <= PEAK_LIMIT || pass >= 4) {
      return {
        encoded, scale: Math.round(scale * 1e6) / 1e6,
        mixes: { battle: { peak: r4(battle.peak), rms: r4(battle.rms) }, calm: { peak: r4(calm.peak), rms: r4(calm.rms) } },
      };
    }
    scale *= (PEAK_LIMIT * 0.99) / peak;
  }
}

async function bakeMusic(outDir) {
  const { TRACKS } = await import(pathToFileURL(path.join(SRC_AUDIO, 'music-tracks.js')));
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await startServer();
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const errors = [];
  const openPage = async () => {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/__audio_bake.html`);
    await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
    return page;
  };

  // Auftraege: ein Stem pro Auftrag, mehrere Seiten rendern parallel (Ergebnis haengt nicht von der Reihenfolge ab).
  const keys = Object.keys(TRACKS);
  const jobs = [];
  keys.forEach((key, trackIndex) => planStems(TRACKS[key]).forEach((stem, s) => {
    jobs.push({ key, stem, seed: 101 + trackIndex * 16 + s, relPath: `music/${key}_${stem.name}.ogg` });
  }));
  const rendered = new Map();
  const workers = Math.max(1, Math.min(MUSIC_WORKERS, os.cpus().length - 1));
  let next = 0;
  let timeline = null;
  try {
    const pages = await Promise.all(Array.from({ length: workers }, openPage));
    timeline = Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await pages[0].evaluate((x) => window.__bake.timeline(x), k)])));
    await Promise.all(pages.map(async (page) => {
      while (next < jobs.length) {
        const job = jobs[next++];
        const r = await page.evaluate((o) => window.__bake.renderStem(o),
          { key: job.key, layers: job.stem.layers, intensity: job.stem.intensity, seed: job.seed, sampleRate: MUSIC_RATE });
        rendered.set(job.relPath, fromBase64(r.data));
        console.log(`  musik ${job.relPath.padEnd(30)} gerendert (${(r.frames / MUSIC_RATE).toFixed(1)} s)`);
      }
    }));
  } finally {
    await browser.close();
    server.close();
  }
  if (errors.length) throw new Error(`Browser-Fehler beim Musik-Bake: ${errors.slice(0, 3).join(' | ')}`);

  const meta = {};
  const files = {};
  for (const key of keys) {
    const spec = TRACKS[key];
    const t = timeline[key];
    const mine = jobs.filter((j) => j.key === key);
    const { encoded, scale, mixes } = encodeTrack(mine, rendered);
    mine.forEach((j) => write(outDir, j.relPath, encoded.get(j.relPath).ogg));
    meta[key] = {
      loop: t.looping, bpm: spec.bpm, bar_seconds: r4(t.barSec), bars: t.looping ? t.loopBars : t.totalBars,
      length_seconds: r4(rendered.get(mine[0].relPath).length / MUSIC_RATE), sample_rate: MUSIC_RATE,
      level: spec.level ?? 0.5, default_intensity: spec.intensity ?? 1, fade_seconds: GATE_FADE_SEC,
      stems: mine.map((j) => ({ name: j.stem.name, file: j.relPath, ...(j.stem.gate ? { gate: j.stem.gate } : {}) })),
    };
    files[key] = {
      scale,
      stems: Object.fromEntries(mine.map((j) => {
        const { ogg, decoded } = encoded.get(j.relPath);
        return [j.stem.name, { ...fileInfo(j.relPath, ogg, decoded, MUSIC_RATE, scale), seed: j.seed }];
      })),
      mix_battle: mixes.battle,
      mix_calm: mixes.calm,
    };
    const kib = mine.reduce((n, j) => n + encoded.get(j.relPath).ogg.length, 0) / 1024;
    console.log(`  musik ${key.padEnd(9)} ${mine.length} Stems ${kib.toFixed(0).padStart(5)} KiB  mix-spitze ${mixes.battle.peak} (scale ${scale})`);
  }
  write(outDir, 'music/music.json', JSON.stringify({ version: 1, tracks: meta }, null, 1) + '\n');
  return files;
}

// ---------------------------------------------------------------- Ablauf
async function bakeAll(outDir) {
  const manifestPath = path.join(outDir, 'manifest.json');
  const previous = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const want = (part) => !only || only === part;
  const manifest = {
    version: 1,
    generator: 'tools/bake/audio.mjs',
    note: 'Pegel (peak/rms) stammen aus den zurueckdekodierten OGG-Dateien (linear, 1.0 = Vollausschlag).',
    sfx: want('sfx') ? await bakeSfx(outDir) : previous.sfx ?? {},
    voice: want('voice') ? await bakeVoice(outDir) : previous.voice ?? {},
    music: want('music') ? await bakeMusic(outDir) : previous.music ?? {},
  };
  write(outDir, 'manifest.json', JSON.stringify(manifest, null, 1) + '\n');

  let total = 0;
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.ogg') || e.name.endsWith('.json')) total += fs.statSync(p).size;
  });
  walk(outDir);
  console.log(`audio: ${(total / 1024 / 1024).toFixed(2)} MiB in ${rel(path.relative(GODOT, outDir))}`);
}

function listFiles(dir) {
  const out = {};
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.ogg') || e.name === 'manifest.json' || e.name === 'music.json') out[rel(path.relative(dir, p))] = sha256(fs.readFileSync(p));
  });
  walk(dir);
  return out;
}

if (verify) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-audio-'));
  try {
    await bakeAll(tmp);
    const a = listFiles(DEFAULT_OUT);
    const b = listFiles(tmp);
    const diff = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
    if (diff.length) { console.error(`NICHT bitgleich (${diff.length}): ${diff.slice(0, 10).join(', ')}`); process.exitCode = 1; }
    else console.log(`bitgleich: ${Object.keys(a).length} Dateien`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
} else {
  await bakeAll(flag('out') ? path.resolve(flag('out')) : DEFAULT_OUT);
}
