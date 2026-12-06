import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/dsp.js';
import { SCALES, BASS_PATTERNS, STEPS_PER_BAR, generatePhrase, varyPhrase, arpeggioBar, parsePattern } from '../src/music-theory.js';
import { TRACKS, TRACK_KEYS, DRUM_PATTERNS } from '../src/music-tracks.js';
import { PRESETS } from '../src/instruments.js';
import { timeline, standardForm, encodeWav16, peakOf, validateSpec, ARP_PATTERNS } from '../src/lab-utils.js';

test('alle 13 Original-Tracks sind gültig', () => {
  assert.equal(TRACK_KEYS.length, 13);
  for (const key of TRACK_KEYS) {
    assert.deepEqual(validateSpec(TRACKS[key]), [], key);
  }
});

test('Zeitleiste: Intro, Schleife und Stinger', () => {
  const lava = timeline(TRACKS.lava);
  assert.equal(lava.totalBars, 32);
  assert.equal(lava.introBars, 4);
  assert.equal(lava.loopBars, 28);
  assert.ok(Math.abs(lava.barSec - (60 / 126) * 4) < 1e-9);
  const victory = timeline(TRACKS.victory);
  assert.equal(victory.looping, false);
  assert.equal(victory.loopBars, 0);
  assert.equal(victory.totalBars, 5);
});

test('standardForm hat 4/8/8/4/8 Takte', () => {
  assert.deepEqual(standardForm().map((s) => s.bars), [4, 8, 8, 4, 8]);
  assert.deepEqual(standardForm(['drums'])[3].layers, ['pad', 'arp', 'drums']);
});

test('Melodie ist pro Seed deterministisch und bleibt im Bereich', () => {
  const prog = [0, 5, 3, 4];
  const opts = { density: 0.5, low: 0, high: 9 };
  const a = generatePhrase(createRng(7), prog, opts);
  const b = generatePhrase(createRng(7), prog, opts);
  const c = generatePhrase(createRng(8), prog, opts);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const n of a) {
    assert.ok(n.degree >= opts.low && n.degree <= opts.high, `Stufe ${n.degree}`);
    assert.ok(n.step >= 0 && n.step < prog.length * STEPS_PER_BAR);
  }
  const v = varyPhrase(createRng(3), a, prog, opts);
  assert.notDeepEqual(v, a);
});

test('Arpeggio-Muster liefern Noten', () => {
  for (const p of ARP_PATTERNS) assert.ok(arpeggioBar(p, createRng(1)).length > 0, p);
});

test('Muster, Tonleitern und Presets sind vollständig', () => {
  assert.equal(Object.keys(SCALES).length, 10);
  assert.equal(Object.keys(BASS_PATTERNS).length, 8);
  assert.equal(Object.keys(PRESETS).length, 14);
  for (const [name, voices] of Object.entries(DRUM_PATTERNS)) {
    for (const steps of Object.values(voices)) assert.equal(steps.length, 16, name);
  }
  assert.deepEqual(parsePattern('x.X.').map((h) => h.step), [0, 2]);
});

test('validateSpec meldet Fehler verständlich', () => {
  const bad = { ...TRACKS.lava, bpm: 5, scale: 'nope', layers: { ...TRACKS.lava.layers, bass: { preset: 'gibtEsNicht', pattern: 'whole' } } };
  const errors = validateSpec(bad);
  assert.ok(errors.some((e) => e.includes('BPM')));
  assert.ok(errors.some((e) => e.includes('nope')));
  assert.ok(errors.some((e) => e.includes('gibtEsNicht')));
});

test('eigene Presets und Drum-Muster im Spec gelten als bekannt', () => {
  const spec = {
    ...TRACKS.lava,
    presets: { meinBass: { ...PRESETS.bassSaw } },
    drumPatterns: { meins: { kick: 'x...x...x...x...' } },
    layers: { ...TRACKS.lava.layers, bass: { preset: 'meinBass', pattern: 'whole', octave: -1 }, drums: { pattern: 'meins', gain: 0.8 } },
  };
  assert.deepEqual(validateSpec(spec), []);
});

test('WAV-Encoder: RIFF-Kopf, Länge und Klemmen', () => {
  const ch = [new Float32Array([0, 0.5, -0.5, 2, -2]), new Float32Array([0, 0, 0, 0, 0])];
  const wav = encodeWav16(ch, 44100);
  const dv = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
  assert.equal(wav.length, 44 + 5 * 2 * 2);
  assert.equal(dv.getUint16(22, true), 2);
  assert.equal(dv.getUint32(24, true), 44100);
  assert.equal(dv.getInt16(44 + 3 * 4, true), 32767);
  assert.equal(dv.getInt16(44 + 4 * 4, true), -32768);
  assert.equal(peakOf(ch), 2);
});
