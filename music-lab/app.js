// Musik-Labor: Weboberfläche für den prozeduralen Musikgenerator von STELLAR DOMINION.
// Ein einziges Spec-Objekt im Speicher; Änderungen starten (entprellt) den Player neu, Intensität und Lautstärke wirken live.

import { TRACKS, TRACK_KEYS, DRUM_PATTERNS } from './src/music-tracks.js';
import { PRESETS, playNote } from './src/instruments.js';
import { SCALES, BASS_PATTERNS } from './src/music-theory.js';
import { LabPlayer } from './src/player.js';
import { renderTrack } from './src/render.js';
import { buildMaster } from './src/master.js';
import { encodeWav16, validateSpec, standardForm, timeline, LAYER_NAMES, ARP_PATTERNS, DRUM_VOICES } from './src/lab-utils.js';

const STORE_KEY = 'music-lab/state/1';
const WAVES = ['sine', 'triangle', 'sawtooth', 'square', 'pulse25'];
const FILTERS = ['lowpass', 'highpass', 'bandpass', 'notch'];
const LAYER_TITLES = { bass: 'Bass', pad: 'Pad', arp: 'Arpeggio', lead: 'Lead', drums: 'Schlagzeug' };
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const clone = (o) => structuredClone(o);
const noteName = (m) => `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

// ------------------------------------------------------------------ Zustand

/** @type {{template:string, seed:number, intensity:number, volume:number, spec:object, preset:string, drumPattern:string, exportMode:string, exportLoops:number}} */
let state;
const player = new LabPlayer();
let restartTimer = null;

function freshSpec(key) {
  const spec = clone(TRACKS[key]);
  spec.presets = clone(PRESETS);
  spec.drumPatterns = clone(DRUM_PATTERNS);
  return spec;
}

function initialState() {
  const key = 'lava';
  const spec = freshSpec(key);
  return { template: key, seed: 1, intensity: spec.intensity ?? 1, volume: 0.8, spec, preset: 'bassSaw', drumPattern: spec.layers.drums?.pattern ?? 'four', exportMode: 'full', exportLoops: 2, sampleRate: 44100 };
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY));
    if (raw && raw.spec && raw.spec.form) return { ...initialState(), ...raw };
  } catch { /* leerer oder defekter Speicher */ }
  return initialState();
}

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* Speicher voll oder gesperrt */ }
}

/** Spec ohne unveränderte Standard-Presets/-Muster (für JSON-Export). */
function strippedSpec() {
  const spec = clone(state.spec);
  spec.presets = Object.fromEntries(Object.entries(spec.presets || {}).filter(([k, v]) => !PRESETS[k] || JSON.stringify(v) !== JSON.stringify(PRESETS[k])));
  spec.drumPatterns = Object.fromEntries(Object.entries(spec.drumPatterns || {}).filter(([k, v]) => !DRUM_PATTERNS[k] || JSON.stringify(v) !== JSON.stringify(DRUM_PATTERNS[k])));
  if (!Object.keys(spec.presets).length) delete spec.presets;
  if (!Object.keys(spec.drumPatterns).length) delete spec.drumPatterns;
  return spec;
}

/** Nach einer Änderung: speichern, prüfen, (entprellt) neu starten. */
function touch({ restart = true } = {}) {
  save();
  const errors = validateSpec(state.spec);
  const box = document.getElementById('errors');
  box.hidden = errors.length === 0;
  box.textContent = errors.join(' · ');
  if (!restart || errors.length || !player.playing) return;
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => startPlayback(), 200);
}

function startPlayback() {
  if (validateSpec(state.spec).length) return;
  player.setVolume(state.volume);
  player.play(state.spec, { seed: state.seed, intensity: state.intensity, onEnd: () => renderBar() });
  renderBar();
}

// ------------------------------------------------------------------ DOM-Helfer

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

function field(label, ...inputs) {
  return h('label', { class: 'f' }, label, h('span', { class: 'in' }, ...inputs));
}

/** Regler + Zahlenfeld, die dasselbe Datum bearbeiten. `set(v)` schreibt in den Zustand. */
function slider(label, value, { min, max, step = 1, set, format }) {
  const range = h('input', { type: 'range', min, max, step, value });
  const num = h('input', { type: 'number', min, max, step, value });
  const out = format ? h('span', { class: 'note' }, format(value)) : null;
  const apply = (raw, from) => {
    let v = Number(raw);
    if (!Number.isFinite(v)) return;
    v = Math.min(max, Math.max(min, v));
    if (from !== range) range.value = v;
    if (from !== num) num.value = v;
    if (out) out.textContent = format(v);
    set(v);
  };
  range.addEventListener('input', () => apply(range.value, range));
  num.addEventListener('change', () => apply(num.value, num));
  return field(label, range, num, out);
}

function select(label, options, value, set) {
  const sel = h('select', {}, options.map((o) => {
    const [val, text] = Array.isArray(o) ? o : [o, o];
    return h('option', { value: val, selected: val === value }, text);
  }));
  sel.addEventListener('change', () => set(sel.value));
  return label == null ? sel : field(label, sel);
}

function checkbox(label, checked, set) {
  const c = h('input', { type: 'checkbox', checked });
  c.addEventListener('change', () => set(c.checked));
  return h('label', { class: 'chk' }, c, label);
}

// ------------------------------------------------------------------ Kopfzeile

const els = {};

function renderBar() {
  const bar = document.getElementById('bar');
  bar.replaceChildren();
  const tpl = select(null, TRACK_KEYS, state.template, (k) => {
    state.template = k;
    state.spec = freshSpec(k);
    state.intensity = state.spec.intensity ?? 1;
    state.drumPattern = state.spec.layers.drums?.pattern ?? 'four';
    touch();
    renderAll();
  });
  const play = h('button', { class: 'primary', onclick: () => { if (player.playing) { player.stop(); renderBar(); } else startPlayback(); } }, player.playing ? '■ Stopp' : '▶ Abspielen');
  const seed = h('input', { type: 'number', min: 1, step: 1, value: state.seed, title: 'Seed' });
  seed.addEventListener('change', () => { state.seed = Math.max(1, Math.floor(Number(seed.value)) || 1); touch(); });
  const dice = h('button', { title: 'Neuer zufälliger Seed, Musik neu erzeugen', onclick: () => { state.seed = 1 + Math.floor(Math.random() * 99999); touch(); renderBar(); if (player.playing) startPlayback(); } }, '🎲 Generieren');
  const inten = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: state.intensity, title: 'Intensität (Kampf-Schichten ab 0,6)' });
  inten.addEventListener('input', () => { state.intensity = Number(inten.value); player.setIntensity(state.intensity); save(); });
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: state.volume, title: 'Lautstärke' });
  vol.addEventListener('input', () => { state.volume = Number(vol.value); player.setVolume(state.volume); save(); });
  els.pos = h('span', { class: 'pos' });
  els.meter = h('span', { class: 'meter' }, h('i'));
  const mode = select(null, [['full', 'Ganzer Track'], ['loop', 'Nahtlose Schleife']], state.exportMode, (v) => { state.exportMode = v; save(); });
  const loops = h('input', { type: 'number', min: 1, max: 8, value: state.exportLoops, title: 'Durchläufe der Schleife (nur „Ganzer Track“)' });
  loops.addEventListener('change', () => { state.exportLoops = Math.min(8, Math.max(1, Math.floor(Number(loops.value)) || 1)); save(); });
  const rate = select(null, [['44100', '44,1 kHz'], ['32000', '32 kHz'], ['22050', '22,05 kHz (schneller)']], String(state.sampleRate), (v) => { state.sampleRate = Number(v); save(); });
  els.wavBtn = h('button', { onclick: exportWav }, '⬇ WAV');
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  file.addEventListener('change', () => importJson(file));
  bar.append(
    h('strong', {}, 'MUSIK-LABOR'), tpl, play,
    field('Seed', seed, dice), field('Intensität', inten), field('Lautstärke', vol),
    els.meter, els.pos,
    h('span', { class: 'row' }, mode, loops, rate, els.wavBtn,
      h('button', { onclick: exportJson }, '⬇ JSON'),
      h('button', { onclick: () => file.click() }, '⬆ JSON laden'), file,
      h('button', { class: 'danger', onclick: () => { state.spec = freshSpec(state.template); state.intensity = state.spec.intensity ?? 1; touch(); renderAll(); } }, 'Vorlage zurücksetzen')),
  );
}

function frame() {
  if (els.meter) els.meter.firstChild.style.width = `${Math.round(player.level() * 100)}%`;
  if (els.pos) {
    const p = player.position;
    if (!p) els.pos.textContent = 'angehalten';
    else {
      const form = state.spec.form;
      const s = Math.min(p.section, form.length - 1);
      els.pos.textContent = `Sektion ${s + 1}/${form.length} · Takt ${p.barInSection + 1}/${form[s].bars} · gesamt ${p.bar}`;
    }
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ Export / Import

function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

async function exportWav() {
  const errors = validateSpec(state.spec);
  if (errors.length) return;
  const btn = els.wavBtn;
  btn.disabled = true;
  btn.textContent = '… rendert';
  try {
    const r = await renderTrack(state.spec, { seed: state.seed, intensity: state.intensity, mode: state.exportMode, loops: state.exportLoops, sampleRate: state.sampleRate });
    const wav = encodeWav16(r.channels, r.sampleRate);
    download(`${state.template}-seed${state.seed}.wav`, new Blob([wav], { type: 'audio/wav' }));
    btn.textContent = `⬇ WAV (${r.seconds.toFixed(1)} s, Spitze ${r.peak.toFixed(2)})`;
  } catch (err) {
    document.getElementById('errors').hidden = false;
    document.getElementById('errors').textContent = `WAV-Export fehlgeschlagen: ${err.message}`;
    btn.textContent = '⬇ WAV';
  } finally {
    btn.disabled = false;
  }
}

function exportJson() {
  const data = { format: 'music-lab/1', template: state.template, seed: state.seed, intensity: state.intensity, spec: strippedSpec() };
  download(`${state.template}-seed${state.seed}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
}

async function importJson(input) {
  const f = input.files[0];
  if (!f) return;
  try {
    const raw = JSON.parse(await f.text());
    const spec = raw.spec ?? raw;
    const merged = { ...spec, presets: { ...clone(PRESETS), ...(spec.presets || {}) }, drumPatterns: { ...clone(DRUM_PATTERNS), ...(spec.drumPatterns || {}) } };
    const errors = validateSpec(merged);
    if (errors.length) throw new Error(errors.join(', '));
    state.spec = merged;
    state.template = raw.template && TRACKS[raw.template] ? raw.template : state.template;
    state.seed = Math.max(1, Math.floor(raw.seed ?? state.seed));
    state.intensity = raw.intensity ?? merged.intensity ?? 1;
    state.drumPattern = merged.layers.drums?.pattern ?? state.drumPattern;
    touch();
    renderAll();
  } catch (err) {
    document.getElementById('errors').hidden = false;
    document.getElementById('errors').textContent = `JSON konnte nicht geladen werden: ${err.message}`;
  }
  input.value = '';
}

// ------------------------------------------------------------------ Abschnitte

function sectionTrack() {
  const spec = state.spec;
  const prog = h('span', { class: 'row' });
  const drawProg = () => {
    prog.replaceChildren(...spec.progression.map((d, i) => {
      const n = h('input', { type: 'number', min: -7, max: 14, step: 1, value: d, title: `Takt ${i + 1}: Akkordstufe` });
      n.addEventListener('change', () => { spec.progression[i] = Math.floor(Number(n.value)) || 0; touch(); });
      return n;
    }),
    h('button', { title: 'Akkord hinzufügen', onclick: () => { if (spec.progression.length < 8) { spec.progression.push(0); drawProg(); touch(); } } }, '+'),
    h('button', { title: 'Letzten Akkord entfernen', onclick: () => { if (spec.progression.length > 1) { spec.progression.pop(); drawProg(); touch(); } } }, '−'));
  };
  drawProg();
  const echo = (spec.echo ??= { beats: 0.75, feedback: 0.35, mix: 0.3 });
  return h('section', { class: 'card' }, h('h2', {}, 'Track'),
    h('div', { class: 'grid' },
      slider('Tempo (BPM)', spec.bpm, { min: 50, max: 160, set: (v) => { spec.bpm = v; touch(); } }),
      slider('Grundton (MIDI)', spec.root, { min: 36, max: 64, set: (v) => { spec.root = v; touch(); }, format: noteName }),
      select('Tonleiter', Object.keys(SCALES), spec.scale, (v) => { spec.scale = v; touch(); }),
      field('Akkordfolge (Stufen je Takt)', prog),
      slider('Pegel', spec.level ?? 0.5, { min: 0.2, max: 0.9, step: 0.01, set: (v) => { spec.level = v; touch(); } }),
      slider('Echo: Länge (Schläge)', echo.beats, { min: 0.25, max: 2, step: 0.25, set: (v) => { echo.beats = v; touch(); } }),
      slider('Echo: Rückkopplung', echo.feedback, { min: 0, max: 0.8, step: 0.05, set: (v) => { echo.feedback = v; touch(); } }),
      slider('Echo: Anteil', echo.mix, { min: 0, max: 0.8, step: 0.05, set: (v) => { echo.mix = v; touch(); } }),
      field('Wiedergabe', checkbox('Schleife', spec.loop !== false, (c) => { spec.loop = c; touch(); }),
        slider('ab Sektion', spec.loopFrom ?? 0, { min: 0, max: Math.max(0, spec.form.length - 1), set: (v) => { spec.loopFrom = v; touch(); } }))));
}

function defaultLayer(name) {
  const presetFor = { bass: 'bassSaw', pad: 'padWarm', arp: 'arpPluck', lead: 'leadBrass' };
  switch (name) {
    case 'bass': return { preset: presetFor.bass, pattern: 'eighths', octave: -1 };
    case 'pad': return { preset: presetFor.pad, octave: 0 };
    case 'arp': return { preset: presetFor.arp, pattern: 'up16', octave: 1 };
    case 'lead': return { preset: presetFor.lead, octave: 1, density: 0.4, low: 0, high: 9, minIntensity: 0.6 };
    default: return { pattern: Object.keys(state.spec.drumPatterns)[0] ?? 'four', gain: 0.8 };
  }
}

function layerCard(name) {
  const spec = state.spec;
  const layer = spec.layers[name];
  const presetNames = Object.keys(spec.presets);
  const head = h('h3', {}, checkbox(LAYER_TITLES[name], !!layer, (on) => {
    if (on) spec.layers[name] = defaultLayer(name);
    else {
      delete spec.layers[name];
      for (const s of spec.form) s.layers = s.layers.filter((n) => n !== name);
    }
    touch();
    renderAll();
  }));
  const body = [];
  if (layer) {
    if (name !== 'drums') body.push(select('Instrument', presetNames, layer.preset, (v) => { layer.preset = v; state.preset = v; touch(); renderInstrument(); }));
    if (name === 'bass') body.push(select('Muster', Object.keys(BASS_PATTERNS), layer.pattern, (v) => { layer.pattern = v; touch(); }));
    if (name === 'arp') body.push(select('Muster', ARP_PATTERNS, layer.pattern, (v) => { layer.pattern = v; touch(); }));
    if (name !== 'drums') body.push(slider('Oktave', layer.octave ?? 0, { min: -3, max: 3, set: (v) => { layer.octave = v; touch(); } }));
    if (name === 'lead') {
      if (layer.melody) {
        body.push(h('span', { class: 'note' }, `Feste Melodie (${layer.melody.length} Noten) – kein Zufall. `,
          h('button', { onclick: () => { delete layer.melody; layer.density ??= 0.4; layer.low ??= 0; layer.high ??= 9; touch(); renderAll(); } }, 'Generativ machen')));
      } else {
        body.push(slider('Dichte', layer.density ?? 0.5, { min: 0.1, max: 1, step: 0.05, set: (v) => { layer.density = v; touch(); } }),
          slider('tiefste Stufe', layer.low ?? 0, { min: -7, max: 14, set: (v) => { layer.low = v; touch(); } }),
          slider('höchste Stufe', layer.high ?? 9, { min: -7, max: 21, set: (v) => { layer.high = v; touch(); } }));
      }
    }
    if (name === 'drums') {
      const all = Object.keys(spec.drumPatterns);
      body.push(select('Muster', all, layer.pattern, (v) => { layer.pattern = v; state.drumPattern = v; touch(); renderDrums(); }),
        select('Ruhe-Muster (Intensität < 0,6)', [['', '– keins –'], ...all], layer.calmPattern ?? '', (v) => { if (v) layer.calmPattern = v; else delete layer.calmPattern; touch(); }),
        slider('Lautstärke', layer.gain ?? 0.8, { min: 0.1, max: 1, step: 0.05, set: (v) => { layer.gain = v; touch(); } }));
    }
    body.push(slider('Nur ab Intensität', layer.minIntensity ?? 0, { min: 0, max: 1, step: 0.05, set: (v) => { if (v > 0) layer.minIntensity = v; else delete layer.minIntensity; touch(); } }));
  }
  return h('div', { class: `layer${layer ? '' : ' off'}` }, head, ...body);
}

function sectionLayers() {
  return h('section', { class: 'card' }, h('h2', {}, 'Schichten'), h('div', { class: 'layers' }, LAYER_NAMES.map(layerCard)));
}

function sectionForm() {
  const spec = state.spec;
  const t = timeline(spec);
  const rows = spec.form.map((s, i) => h('div', { class: 'form-row' },
    h('span', { class: 'n' }, `${i + 1}`),
    select(null, [1, 2, 4, 8, 12, 16].map((n) => [String(n), `${n} Takte`]), String(s.bars), (v) => { s.bars = Number(v); touch(); renderForm(); }),
    Object.keys(spec.layers).map((n) => checkbox(LAYER_TITLES[n], s.layers.includes(n), (on) => {
      s.layers = on ? [...s.layers.filter((x) => x !== n), n] : s.layers.filter((x) => x !== n);
      touch();
    })),
    h('button', { title: 'nach oben', onclick: () => { if (i > 0) { [spec.form[i - 1], spec.form[i]] = [spec.form[i], spec.form[i - 1]]; touch(); renderForm(); } } }, '↑'),
    h('button', { title: 'nach unten', onclick: () => { if (i < spec.form.length - 1) { [spec.form[i + 1], spec.form[i]] = [spec.form[i], spec.form[i + 1]]; touch(); renderForm(); } } }, '↓'),
    h('button', { class: 'danger', title: 'entfernen', onclick: () => { if (spec.form.length > 1) { spec.form.splice(i, 1); touch(); renderForm(); } } }, '✕')));
  return h('section', { class: 'card', id: 'form' }, h('h2', {}, 'Form'),
    h('p', { class: 'note' }, `${t.totalBars} Takte, ${(t.totalBars * t.barSec).toFixed(0)} s${t.looping ? `, Schleife ab Sektion ${(spec.loopFrom ?? 0) + 1} (${t.loopBars} Takte)` : ' (einmalig, ohne Schleife)'}.`),
    ...rows,
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { onclick: () => { spec.form.push({ bars: 4, layers: Object.keys(spec.layers).slice(0, 2) }); touch(); renderForm(); } }, '+ Sektion'),
      h('button', { onclick: () => { spec.form = standardForm(spec.layers.drums ? ['drums'] : []).map((s) => ({ ...s, layers: s.layers.filter((n) => spec.layers[n]) })); touch(); renderForm(); } }, 'Standardform (4/8/8/4/8)')));
}

function renderForm() { document.getElementById('form').replaceWith(sectionForm()); }

function sectionDrums() {
  const spec = state.spec;
  const names = Object.keys(spec.drumPatterns);
  if (!spec.drumPatterns[state.drumPattern]) state.drumPattern = names[0];
  const pat = spec.drumPatterns[state.drumPattern];
  const grid = h('div', { class: 'drumgrid' });
  for (const voice of DRUM_VOICES) {
    grid.append(h('span', { class: 'vn' }, voice));
    const steps = (pat[voice] ?? '.'.repeat(16)).padEnd(16, '.').split('');
    for (let i = 0; i < 16; i++) {
      const cell = h('button', { class: `cell ${steps[i] === '.' ? '' : steps[i]}${i % 4 === 0 ? ' beat' : ''}`, title: `${voice}, Schritt ${i + 1}` });
      cell.addEventListener('click', () => {
        steps[i] = steps[i] === '.' ? 'x' : steps[i] === 'x' ? 'X' : '.';
        const s = steps.join('');
        if (/^\.+$/.test(s)) delete pat[voice]; else pat[voice] = s;
        cell.className = `cell ${steps[i] === '.' ? '' : steps[i]}${i % 4 === 0 ? ' beat' : ''}`;
        touch();
      });
      grid.append(cell);
    }
  }
  return h('section', { class: 'card', id: 'drums' }, h('h2', {}, 'Schlagzeug-Raster'),
    h('div', { class: 'row', style: 'margin-bottom:8px' },
      select('Muster bearbeiten', names, state.drumPattern, (v) => { state.drumPattern = v; renderDrums(); }),
      h('button', { onclick: () => {
        const name = (prompt('Name des neuen Musters (Kopie des aktuellen):', `${state.drumPattern}Neu`) || '').trim();
        if (!name || spec.drumPatterns[name]) return;
        spec.drumPatterns[name] = clone(pat);
        state.drumPattern = name;
        if (spec.layers.drums) spec.layers.drums.pattern = name;
        touch();
        renderAll();
      } }, 'Kopie anlegen'),
      h('button', { onclick: () => { if (spec.layers.drums) { spec.layers.drums.pattern = state.drumPattern; touch(); renderAll(); } } }, 'Dem Schlagzeug zuweisen'),
      h('span', { class: 'note' }, 'Klick: Schlag → Akzent → leer.')),
    grid);
}

function renderDrums() { document.getElementById('drums').replaceWith(sectionDrums()); }

// ------------------------------------------------------------------ Instrument-Editor

function sectionInstrument() {
  const spec = state.spec;
  const names = Object.keys(spec.presets);
  if (!spec.presets[state.preset]) state.preset = names[0];
  const p = spec.presets[state.preset];
  p.env ??= { a: 0.01, d: 0.2, s: 0.6, r: 0.1 };
  p.filter ??= { type: 'lowpass', freq: 1500, q: 1 };
  const oscs = h('div', {});
  const drawOscs = () => {
    oscs.replaceChildren(...p.osc.map((o, i) => h('div', { class: 'osc' },
      select('Welle', WAVES, o.wave, (v) => { o.wave = v; touch(); }),
      slider('Verstimmung (Cent)', o.detune ?? 0, { min: -50, max: 50, set: (v) => { o.detune = v; touch(); } }),
      slider('Oktave', o.octave ?? 0, { min: -3, max: 3, set: (v) => { o.octave = v; touch(); } }),
      slider('Gain', o.gain ?? 1, { min: 0, max: 1, step: 0.05, set: (v) => { o.gain = v; touch(); } }),
      h('button', { class: 'danger', onclick: () => { if (p.osc.length > 1) { p.osc.splice(i, 1); drawOscs(); touch(); } } }, '✕'))),
    h('button', { onclick: () => { if (p.osc.length < 4) { p.osc.push({ wave: 'sawtooth' }); drawOscs(); touch(); } } }, '+ Oszillator'));
  };
  drawOscs();
  const vib = p.vibrato;
  return h('section', { class: 'card', id: 'instrument' }, h('h2', {}, 'Instrumente'),
    h('div', { class: 'row', style: 'margin-bottom:8px' },
      select('Instrument bearbeiten', names, state.preset, (v) => { state.preset = v; renderInstrument(); }),
      h('button', { onclick: () => {
        const name = (prompt('Name des neuen Instruments (Kopie):', `${state.preset}Neu`) || '').trim();
        if (!name || spec.presets[name]) return;
        spec.presets[name] = clone(p);
        state.preset = name;
        save();
        renderAll();
      } }, 'Kopie anlegen'),
      h('button', { onclick: () => { if (PRESETS[state.preset]) { spec.presets[state.preset] = clone(PRESETS[state.preset]); touch(); renderInstrument(); } } }, 'Auf Original zurücksetzen'),
      h('button', { class: 'primary', onclick: () => audition(p) }, '♪ Anspielen')),
    h('div', { class: 'grid' },
      slider('Gain', p.gain, { min: 0.05, max: 1, step: 0.05, set: (v) => { p.gain = v; touch(); } }),
      slider('Echo-Anteil', p.echo ?? 0, { min: 0, max: 1, step: 0.05, set: (v) => { if (v > 0) p.echo = v; else delete p.echo; touch(); } }),
      slider('Hüllkurve: Anstieg (s)', p.env.a, { min: 0.001, max: 2, step: 0.001, set: (v) => { p.env.a = v; touch(); } }),
      slider('Hüllkurve: Abfall (s)', p.env.d, { min: 0.01, max: 2, step: 0.01, set: (v) => { p.env.d = v; touch(); } }),
      slider('Hüllkurve: Halten', p.env.s, { min: 0, max: 1, step: 0.05, set: (v) => { p.env.s = v; touch(); } }),
      slider('Hüllkurve: Ausklang (s)', p.env.r, { min: 0.01, max: 3, step: 0.01, set: (v) => { p.env.r = v; touch(); } }),
      select('Filter', FILTERS, p.filter.type, (v) => { p.filter.type = v; touch(); }),
      slider('Filter: Frequenz (Hz)', p.filter.freq, { min: 60, max: 12000, step: 10, set: (v) => { p.filter.freq = v; touch(); } }),
      slider('Filter: Güte (Q)', p.filter.q, { min: 0.1, max: 20, step: 0.1, set: (v) => { p.filter.q = v; touch(); } }),
      slider('Filter: Anschlag-Öffnung (Hz)', p.filter.env ?? 0, { min: 0, max: 8000, step: 50, set: (v) => { if (v > 0) p.filter.env = v; else delete p.filter.env; touch(); } }),
      slider('Filter: Tastenfolge', p.filter.keyTrack ?? 0, { min: 0, max: 2, step: 0.05, set: (v) => { if (v > 0) p.filter.keyTrack = v; else delete p.filter.keyTrack; touch(); } }),
      slider('Vibrato: Tempo (Hz)', vib?.rate ?? 0, { min: 0, max: 10, step: 0.1, set: (v) => { if (v > 0) { p.vibrato = { rate: v, depth: p.vibrato?.depth ?? 10 }; } else delete p.vibrato; touch(); } }),
      slider('Vibrato: Tiefe (Cent)', vib?.depth ?? 0, { min: 0, max: 60, step: 1, set: (v) => { if (p.vibrato) p.vibrato.depth = v; touch(); } })),
    h('h3', { style: 'margin:12px 0 4px' }, 'Oszillatoren'), oscs);
}

function renderInstrument() { document.getElementById('instrument').replaceWith(sectionInstrument()); }

/** Spielt einen kurzen Akkord-Lauf mit dem Preset (eigener Kontext, unabhängig vom Player). */
let auditionCtx = null;
function audition(preset) {
  auditionCtx ??= new AudioContext();
  auditionCtx.resume();
  const ctx = auditionCtx;
  const master = buildMaster(ctx, { master: state.volume });
  const t0 = ctx.currentTime + 0.05;
  [0, 3, 7, 12, 7, 3].forEach((n, i) => playNote(ctx, master.input, null, t0 + i * 0.28, state.spec.root + 12 + n, 0.24, preset, 0.9));
}

// ------------------------------------------------------------------ Start

function renderAll() {
  renderBar();
  const main = document.getElementById('main');
  main.replaceChildren(sectionTrack(), sectionLayers(), sectionForm(), sectionDrums(), sectionInstrument());
}

state = load();
renderAll();
touch({ restart: false });
requestAnimationFrame(frame);
window.__lab = { get state() { return state; }, player, renderTrack, validateSpec, strippedSpec };
