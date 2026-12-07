import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalNote, noteToMidi, midiToNote, SCALE_TYPES, SCALES, scaleTypeLabel, isScaleType, rootMidi, degreeToMidi, chordDegrees, chordLabel, scalePool, sanitizeKey,
} from '../src/domain/theory.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { STEPS_PER_CYCLE, CYCLE_BEATS, cycleSeconds, clampBpm, MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { createNoteEvent, DEFAULT_VELOCITY } from '../src/domain/note-event.js';
import { createRng, randomInt, pick, pickWeighted, chance, randomSeed } from '../src/domain/rng.js';
import { clamp, finiteOr } from '../src/domain/math.js';
import { STEP_NOTATION } from '../src/audio/player.js';
import { shiftNote } from '../src/domain/evolve.js';
import { DIVISIONS, REVERB_LENGTHS, syncedSeconds, syncedDecaySeconds, MAX_REVERB_SECONDS, MIN_REVERB_SECONDS } from '../src/domain/tempo-sync.js';
import { audibleChannels } from '../src/domain/mixer-state.js';
import { SYNTH_PARAMS, BASIC_SYNTH_PARAMS, ADVANCED_SYNTH_PARAMS, defaultSynthParams, sanitizeSynthParams } from '../src/domain/synth-params.js';
import { FX_PARAMS, defaultFxParams, sanitizeFxParams } from '../src/domain/fx-params.js';
import { sanitizeValue, toUnit, fromUnit } from '../src/domain/param-def.js';
import {
  INSTRUMENT_IDS, defaultInstrument, hydrateInstrument, serializeInstrument, sanitizeMixer, sanitizeEvolve,
} from '../src/domain/instrument-defaults.js';

const KEY = { root: 'C', scaleType: 'aeolian' };
const SONG = { key: KEY, progression: [0, 5, 2, 6] };

test('rng: deterministic, in range, helpers behave', () => {
  const a = Array.from({ length: 50 }, createRng(42));
  assert.deepEqual(a, Array.from({ length: 50 }, createRng(42)));
  assert.notDeepEqual(a, Array.from({ length: 50 }, createRng(43)));
  assert.ok(a.every((x) => x >= 0 && x < 1));
  const rng = createRng(1);
  for (let i = 0; i < 100; i++) assert.ok([3, 4, 5].includes(randomInt(rng, 3, 5)));
  assert.ok(['a', 'b'].includes(pick(rng, ['a', 'b'])));
  assert.equal(pickWeighted(rng, ['x', 'y'], [0, 1]), 'y');
  assert.equal(chance(() => 0.1, 0.5), true);
  assert.ok(Number.isInteger(randomSeed()) && randomSeed() > 0);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(finiteOr(NaN, 2), 2);
  assert.equal(finiteOr('3', 2), 2);
});

test('theory: notes, the ten scales, degrees, chords, labels', () => {
  assert.equal(canonicalNote('Eb3'), 'D#3');
  assert.equal(canonicalNote('banana'), null);
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(midiToNote(61), 'C#4');
  assert.equal(midiToNote(999), 'G9');
  assert.deepEqual(SCALE_TYPES.map((s) => s.id), Object.keys(SCALES), 'every scale has a label and every label a scale');
  assert.equal(SCALE_TYPES.length, 10);
  assert.equal(scaleTypeLabel('aeolian'), 'Aeolian (minor)');
  assert.throws(() => scaleTypeLabel('nope'), RangeError);
  assert.ok(isScaleType('dorian') && isScaleType('phrygianDominant') && !isScaleType('nope') && !isScaleType('toString'));
  assert.deepEqual(sanitizeKey({ root: 'H', scaleType: 'nope' }), { root: 'C', scaleType: 'aeolian' });
  assert.deepEqual(sanitizeKey({ root: 'D', scaleType: 'dorian' }), { root: 'D', scaleType: 'dorian' });
  assert.equal(rootMidi('C'), 48);
  assert.equal(rootMidi('D'), 50);
  assert.throws(() => rootMidi('H'), RangeError);
  // degrees: Music Lab's semantics, negative degrees and degrees past the scale length wrap by octaves
  assert.equal(degreeToMidi(50, 'aeolian', 0), 50);
  assert.equal(degreeToMidi(50, 'aeolian', 2), 53);
  assert.equal(degreeToMidi(50, 'aeolian', 7), 62);
  assert.equal(degreeToMidi(50, 'aeolian', -1), 50 - 2);
  assert.equal(degreeToMidi(48, 'pentaMinor', 5), 60, 'a five-note scale wraps after five degrees');
  assert.equal(degreeToMidi(48, 'wholeTone', 6), 60);
  assert.throws(() => degreeToMidi(48, 'nope', 0), RangeError);
  assert.deepEqual(chordDegrees(5), [5, 7, 9]);
  assert.deepEqual(chordDegrees(0, 4), [0, 2, 4, 6]);
  assert.deepEqual([0, 5, 2, 6].map((d) => chordLabel('aeolian', d)), ['i', 'VI', 'III', 'VII']);
  assert.equal(chordLabel('aeolian', 1), 'ii°');
  assert.equal(chordLabel('ionian', 4), 'V');
  // the pool offers the key's notes, lowest first, around the instrument's octave
  const pool = scalePool({ root: 'C', scaleType: 'aeolian' }, 0);
  assert.equal(pool.length, 28);
  assert.ok(pool.includes('C3') && pool.includes('D#3') && pool.includes('C4'));
  assert.ok(pool.every((n, i) => i === 0 || noteToMidi(n) > noteToMidi(pool[i - 1])));
  assert.equal(scalePool({ root: 'C', scaleType: 'aeolian' }, 1)[7], 'C4', 'octave 1 moves the pool up an octave');
});

test('timing: one cycle is a whole note, so one step is Tone notation "16n"', () => {
  assert.equal(CYCLE_BEATS, 4, 'Tone "Nn" notation is 1/N of a whole note = 4 beats');
  assert.equal(STEP_NOTATION, '16n');
  assert.equal(cycleSeconds(120), 2);
  assert.equal(MAX_BPM, 200);
  assert.equal(clampBpm(9999), MAX_BPM);
  assert.equal(clampBpm(1), MIN_BPM);
  assert.throws(() => clampBpm('fast'), TypeError);
  assert.throws(() => clampBpm(NaN), TypeError);
});

test('createNoteEvent defaults non-finite fields so no NaN reaches the engine', () => {
  const e = createNoteEvent({ note: 'C2', start: 1, lengthCycles: 0.25, velocity: 2, accent: 5, slide: true });
  assert.deepEqual(e, { note: 'C2', start: 1, lengthCycles: 0.25, velocity: 1, accent: 1, slide: true });
  const bad = createNoteEvent({ note: 'C2', start: 0, lengthCycles: NaN, velocity: 'x', accent: NaN, slide: 'yes' });
  assert.equal(bad.velocity, DEFAULT_VELOCITY);
  assert.equal(bad.accent, 0);
  assert.equal(bad.slide, false, 'only a real true slides');
  assert.equal(bad.lengthCycles, 1 / STEPS_PER_CYCLE);
  assert.throws(() => createNoteEvent({ note: 'C2', start: NaN }), RangeError);
});

test('StepPattern: strict set, canonical notes, copies out, chaining', () => {
  const p = new StepPattern();
  assert.ok(p.isEmpty());
  assert.equal(p.set(0, { on: true, note: 'Eb2', accent: true }), p);
  assert.deepEqual(p.step(0), { on: true, note: 'D#2', accent: true, slide: false, len: 1 });
  p.step(0).accent = false;
  assert.equal(p.step(0).accent, true, 'step() returns a copy');
  assert.deepEqual(p.usedNotes(), ['D#2']);
  assert.equal(p.activeCount(), 1);
  p.set(0, { on: false });
  assert.equal(p.step(0).note, 'D#2', 'a step that is off remembers its note');
  assert.ok(p.isEmpty());
  assert.throws(() => p.set(16, { on: true }), RangeError, 'a one-bar pattern has 16 steps');
  assert.throws(() => p.set(0, { len: 17 }), RangeError);
  assert.throws(() => p.set(0, { len: 1.5 }), TypeError);
  assert.throws(() => p.step(-1), RangeError);
  assert.throws(() => p.set(0, { note: 'banana' }), TypeError);
  assert.throws(() => p.set(0, { note: 60 }), TypeError);
  assert.throws(() => p.set(0, { accent: 'yes' }), TypeError);
  assert.equal(p.step(0).accent, true, 'a rejected set leaves the step unchanged');
  const copy = p.clone().clear();
  assert.ok(copy.isEmpty());
  assert.equal(p.step(0).accent, true);
});

test('StepPattern.fromJSON is an I/O boundary: repairs garbage and round-trips', () => {
  assert.ok(StepPattern.fromJSON('garbage').isEmpty());
  assert.ok(StepPattern.fromJSON(null).isEmpty());
  const p = StepPattern.fromJSON([{ on: true, note: 'Bb1', accent: 'x', slide: true }, null, 'bad', { on: 1, note: 'nope' }]);
  assert.deepEqual(p.step(0), { on: true, note: 'A#1', accent: false, slide: true, len: 1 });
  assert.deepEqual(p.step(3), { on: false, note: 'C2', accent: false, slide: false, len: 1 });
  assert.deepEqual(StepPattern.fromJSON(JSON.parse(JSON.stringify(p))).toJSON(), p.toJSON());
  assert.equal(StepPattern.fromJSON(Array.from({ length: 40 }, () => ({ on: true }))).bars, 3, 'a whole number of bars, the last one padded');
  assert.equal(StepPattern.fromJSON(Array.from({ length: 500 }, () => ({ on: true }))).bars, 8, 'at most eight bars');
  assert.equal(StepPattern.fromJSON([{ on: true, len: 99 }]).step(0).len, STEPS_PER_CYCLE);
  assert.equal(StepPattern.fromJSON([{ on: true, len: 'x' }]).step(0).len, 1);
});

test('StepPattern.glides: a slide counts only between two sounding steps, and a bar of slides keeps a start', () => {
  const p = new StepPattern();
  p.set(0, { on: true, slide: true }).set(1, { on: true, slide: true }).set(2, { on: true }).set(4, { on: true, slide: true });
  const g = p.glides();
  assert.deepEqual([g[0], g[1], g[2], g[4]], [true, true, false, false], 'step 4 slides into a rest: no glide');
  p.set(15, { on: true, slide: true });
  assert.equal(p.glides()[15], true, 'the bar wraps: step 15 glides into step 0');
  const all = new StepPattern();
  for (let i = 0; i < STEPS_PER_CYCLE; i++) all.set(i, { on: true, slide: true });
  const flags = all.glides();
  assert.equal(flags.filter(Boolean).length, STEPS_PER_CYCLE - 1);
  assert.equal(flags[STEPS_PER_CYCLE - 1], false);
});

test('tempo-sync: divisions at 120 BPM, dotted and triplet ratios, reverb lengths in bars, unknown ids throw', () => {
  assert.equal(syncedSeconds('1/4', 120), 0.5);
  assert.equal(syncedSeconds('1/8', 120), 0.25);
  assert.equal(syncedSeconds('1/16', 120), 0.125);
  assert.ok(Math.abs(syncedSeconds('1/8d', 120) - 0.25 * 1.5) < 1e-12);
  assert.ok(Math.abs(syncedSeconds('1/8t', 120) - 0.25 * (2 / 3)) < 1e-12);
  assert.ok(Math.abs(syncedSeconds('1/4d', 90) - syncedSeconds('1/4', 90) * 1.5) < 1e-12);
  assert.equal(syncedSeconds('1/8', 60), 0.5);
  assert.equal(syncedSeconds('1/8', 240), syncedSeconds('1/8', 120) / 2, 'doubling the tempo halves the time');
  assert.throws(() => syncedSeconds('1/7', 120), RangeError);
  assert.equal(syncedDecaySeconds('1bar', 120), 2);
  assert.equal(syncedDecaySeconds('2bars', 120), 4);
  assert.equal(syncedDecaySeconds('1/2bar', 120), 1);
  assert.equal(syncedDecaySeconds('4bars', 40), MAX_REVERB_SECONDS, 'capped to what a convolution reverb can generate');
  assert.equal(syncedDecaySeconds('1/2bar', 800), MIN_REVERB_SECONDS);
  assert.throws(() => syncedDecaySeconds('9bars', 120), RangeError);
  assert.ok(DIVISIONS.every((d) => d.beats > 0) && REVERB_LENGTHS.every((d) => d.beats > 0));
  assert.equal(new Set(DIVISIONS.map((d) => d.id)).size, DIVISIONS.length);
});

test('mixer-state: mute, solo, several solos, solo overrides mute', () => {
  const ch = (mute = false, solo = false) => ({ mute, solo });
  assert.deepEqual(audibleChannels([ch(), ch(), ch()]), [true, true, true]);
  assert.deepEqual(audibleChannels([ch(true), ch(), ch()]), [false, true, true]);
  assert.deepEqual(audibleChannels([ch(false, true), ch(), ch()]), [true, false, false]);
  assert.deepEqual(audibleChannels([ch(false, true), ch(false, true), ch()]), [true, true, false], 'several solos are allowed');
  assert.deepEqual(audibleChannels([ch(true, true), ch(), ch()]), [true, false, false], 'solo overrides the same channel\'s mute');
  assert.deepEqual(audibleChannels([ch(true), ch(true), ch(true)]), [false, false, false]);
  assert.deepEqual(audibleChannels([]), []);
});

test('param-def: sanitising, knob mapping is symmetric for linear and log', () => {
  const lin = { kind: 'range', min: 0, max: 10, default: 5 };
  const log = { kind: 'range', min: 100, max: 10000, default: 1000, scale: 'log' };
  assert.equal(sanitizeValue(lin, 99), 10);
  assert.equal(sanitizeValue(lin, 'x'), 5);
  assert.equal(sanitizeValue({ kind: 'select', options: ['a', 'b'], default: 'a' }, 'z'), 'a');
  assert.equal(sanitizeValue({ kind: 'toggle', default: true }, 'no'), true);
  assert.equal(toUnit(log, 1000), 0.5);
  assert.ok(Math.abs(fromUnit(log, 0.5) - 1000) < 1e-9);
  for (const def of [lin, log]) for (const u of [0, 0.25, 1]) assert.ok(Math.abs(toUnit(def, fromUnit(def, u)) - u) < 1e-9);
  assert.equal(fromUnit(lin, 2), 10);
});

test('synth params: eight basic 303 controls, the rest advanced, sanitising', () => {
  assert.deepEqual(BASIC_SYNTH_PARAMS.map((d) => d.key), ['waveform', 'tuning', 'cutoff', 'resonance', 'envMod', 'decay', 'accent', 'slide']);
  assert.ok(ADVANCED_SYNTH_PARAMS.length > 5 && ADVANCED_SYNTH_PARAMS.every((d) => d.advanced));
  const d = defaultSynthParams();
  assert.deepEqual(sanitizeSynthParams(d), d);
  const s = sanitizeSynthParams({ cutoff: 1e9, waveform: 'noise', resonance: NaN, extra: 1, filterRolloff: -6 });
  assert.equal(s.cutoff, 10000);
  assert.equal(s.waveform, 'sawtooth');
  assert.equal(s.resonance, 0.6);
  assert.equal(s.filterRolloff, -24);
  assert.ok(!('extra' in s));
  assert.deepEqual(sanitizeSynthParams(null), d);
  assert.ok(SYNTH_PARAMS.every((p) => p.kind !== 'range' || (p.default >= p.min && p.default <= p.max)));
});

test('fx params: defaults valid, select options are tempo-sync ids', () => {
  const d = defaultFxParams();
  assert.deepEqual(sanitizeFxParams(d), d);
  assert.equal(sanitizeFxParams({ delayDivision: '1/7' }).delayDivision, d.delayDivision);
  assert.equal(sanitizeFxParams({ reverbLength: '3bars' }).reverbLength, d.reverbLength);
  assert.equal(sanitizeFxParams({ delayFeedback: 5 }).delayFeedback, 0.92);
  assert.ok(FX_PARAMS.every((p) => p.kind !== 'range' || (p.default >= p.min && p.default <= p.max)));
});

// ---------- instruments

test('default instruments: three distinct voices, panning and effects, all valid', () => {
  assert.deepEqual(INSTRUMENT_IDS, ['bass', 'lead', 'arp']);
  const states = INSTRUMENT_IDS.map((id) => defaultInstrument(id));
  assert.deepEqual(states.map((s) => s.name), ['Bass', 'Lead', 'Arp']);
  assert.deepEqual(states.map((s) => s.params.waveform), ['sawtooth', 'square', 'sawtooth']);
  assert.deepEqual(states.map((s) => s.generator.mode), ['pattern', 'phrase', 'arpeggio']);
  assert.deepEqual(states.map((s) => s.mixer.pan), [-0.2, 0, 0.2]);
  assert.ok(states[0].params.cutoff < states[1].params.cutoff && states[1].params.cutoff < states[2].params.cutoff);
  assert.ok(states[2].params.decay < states[1].params.decay);
  assert.equal(new Set(states.map((s) => s.colour)).size, 3);
  for (const s of states) {
    assert.ok(!s.pattern.isEmpty());
    assert.equal(s.advanced, false);
    assert.equal(s.face, 'sequencer');
    assert.equal(s.source, 'steps');
  }
  assert.throws(() => defaultInstrument('kazoo'), RangeError);
  const mean = (state) => { const notes = state.pattern.usedNotes().map(noteToMidi); return notes.reduce((a, b) => a + b, 0) / notes.length; };
  assert.ok(mean(states[0]) + 12 < mean(states[2]) && mean(states[2]) < mean(states[1]) + 12, 'bass below arp, arp below the lead region');
  assert.deepEqual(states.map((s) => s.minIntensity), [0, 0.6, 0.3], 'the lead and then the arp drop out when the intensity falls');
  assert.ok(states.every((s) => s.linked && s.pattern.bars === 4 && s.edited.length === 4), 'linked to the song, one bar per bar of its progression');
});

test('instrument state round-trips through JSON and repairs garbage', () => {
  const state = defaultInstrument('lead');
  const back = hydrateInstrument('lead', JSON.parse(JSON.stringify(serializeInstrument(state))), SONG);
  assert.deepEqual(serializeInstrument(back), serializeInstrument(state));
  assert.deepEqual(hydrateInstrument('lead', undefined, SONG).params, state.params);
  const repaired = hydrateInstrument('arp', { params: { cutoff: -5 }, advanced: 'yes', source: 'tape', face: 'x', pattern: 'nope', locked: true,
    evolve: { enabled: true, everyBars: 3, probability: 9 }, mixer: { volumeDb: -999, pan: 7, mute: 1 }, code: 5 }, SONG);
  assert.equal(repaired.params.cutoff, 60);
  assert.equal(repaired.advanced, false);
  assert.equal(repaired.source, 'steps');
  assert.equal(repaired.face, 'sequencer');
  assert.equal(repaired.locked, true);
  assert.deepEqual(repaired.evolve, { enabled: true, everyBars: 2, probability: 1 });
  assert.deepEqual(repaired.mixer, { volumeDb: -60, pan: 1, mute: false, solo: false });
  assert.ok(!repaired.pattern.isEmpty());
  assert.equal(typeof repaired.code, 'string');
  assert.deepEqual(sanitizeMixer(undefined), { volumeDb: 0, pan: 0, mute: false, solo: false });
  assert.equal(sanitizeEvolve(undefined).enabled, false);
});

test('shiftNote moves one scale note up or down, and copes with notes outside the key and with the ends of the pool', () => {
  const pool = ['C2', 'D2', 'D#2', 'F2', 'G2'];
  assert.equal(shiftNote(pool, 'D2', 1), 'D#2');
  assert.equal(shiftNote(pool, 'D2', -1), 'C2');
  assert.equal(shiftNote(pool, 'G2', 1), 'G2', 'stays at the top');
  assert.equal(shiftNote(pool, 'C2', -1), 'C2', 'stays at the bottom');
  assert.equal(shiftNote(pool, 'E2', 1), 'F2', 'outside the key: nearest above');
  assert.equal(shiftNote(pool, 'E2', -1), 'D#2', 'outside the key: nearest below');
  assert.equal(shiftNote(pool, 'C5', -1), 'G2');
  assert.equal(shiftNote(pool, 'C1', 1), 'C2');
});
