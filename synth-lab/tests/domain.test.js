import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scaleRange, canonicalNote, noteToMidi, midiToNote, chordNotes, chordSymbols, describeChord, pitchClass,
  SCALE_TYPES, CHORD_TYPES, scaleTypeLabel, isScaleType, isChordType, progressionTemplates, PROGRESSION_MODES,
} from '../src/domain/theory.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { STEPS_PER_CYCLE, CYCLE_BEATS, cycleSeconds, clampBpm, MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { STEP_NOTATION } from '../src/audio/player.js';
import { presetParams } from '../src/domain/presets.js';
import { createNoteEvent, DEFAULT_VELOCITY } from '../src/domain/note-event.js';
import {
  generateMelody, generateBassline, generateArpeggio, generateEuclid, generatePattern, euclideanRhythm,
  evolvePattern, sanitizeGeneratorOptions, generatorUsesOption, generatorPool, GENERATOR_KINDS, DEFAULT_GENERATOR_OPTIONS,
} from '../src/domain/generators.js';
import { generateProgression } from '../src/domain/progression.js';
import { createRng, randomSeed } from '../src/domain/rng.js';
import { clamp } from '../src/domain/math.js';
import { SOURCE_IDS, SOURCE_ID_LIST, SOURCE_LABELS } from '../src/domain/source-ids.js';

const options = { root: 'C', scaleType: 'minor', lowOctave: 3, octaves: 2, density: 0.6, seed: 5 };
const onsetCount = (pattern) => pattern.activeStepCount();
const allNotes = (pattern) => pattern.usedNotes();

test('rng is deterministic and in [0,1); randomSeed is a positive integer', () => {
  const a = createRng(42); const b = createRng(42);
  const xs = Array.from({ length: 50 }, a);
  assert.deepEqual(xs, Array.from({ length: 50 }, b));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.notDeepEqual(xs, Array.from({ length: 50 }, createRng(43)));
  assert.ok(Number.isInteger(randomSeed()) && randomSeed() > 0);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
});

test('timing: one cycle is a whole note, so one step is Tone notation "16n"', () => {
  assert.equal(CYCLE_BEATS, 4, 'Tone "Nn" notation is 1/N of a whole note = 4 beats');
  assert.equal(STEP_NOTATION, `${STEPS_PER_CYCLE}n`);
  assert.equal(STEP_NOTATION, '16n');
  assert.equal(cycleSeconds(120), 2);
  assert.equal(clampBpm(9999), MAX_BPM);
  assert.equal(clampBpm(1), MIN_BPM);
  assert.throws(() => clampBpm('fast'), TypeError);
  assert.throws(() => clampBpm(NaN), TypeError);
  assert.deepEqual(SOURCE_ID_LIST, [SOURCE_IDS.SEQUENCER, SOURCE_IDS.STRUDEL]);
});

test('theory: scale ranges, note conversion, chords, registries', () => {
  assert.deepEqual(scaleRange('C', 'minor', 3, 1), ['C3', 'D3', 'D#3', 'F3', 'G3', 'G#3', 'A#3', 'C4']);
  assert.equal(scaleRange('A', 'major pentatonic', 2, 2).length, 11);
  assert.equal(canonicalNote('Bb2'), 'A#2');
  assert.equal(canonicalNote('banana'), null);
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(midiToNote(61), 'C#4');
  assert.equal(pitchClass('C#4'), 'C#');
  assert.deepEqual(chordNotes('C', 'm7', 3), ['C3', 'D#3', 'G3', 'A#3']);
  assert.deepEqual(chordSymbols('C', ['I', 'vi', 'IV', 'V']), ['C', 'Am', 'F', 'G']);
  assert.equal(describeChord('Am7').root, 'A');
  assert.ok(SCALE_TYPES.every((s) => s.id && s.label) && CHORD_TYPES.every((c) => c.id && c.label));
  assert.equal(scaleTypeLabel('minor'), 'Natural minor');
  assert.ok(isScaleType('dorian') && !isScaleType('Dorian'));
  assert.ok(isChordType('m7') && !isChordType('banana'));
});

test('error policy: programmer errors throw, note parsers return null', () => {
  assert.throws(() => scaleRange('C', 'nonsense', 3, 1), RangeError);
  assert.throws(() => chordNotes('C', 'nonsense', 3), RangeError);
  assert.throws(() => scaleTypeLabel('nope'), RangeError);
  assert.throws(() => progressionTemplates('dorian'), RangeError);
  assert.throws(() => describeChord('H#nope'), RangeError);
  assert.throws(() => generatePattern('polka', options), RangeError);
  assert.throws(() => generateProgression({ mode: 'lydian' }), RangeError);
  assert.ok(PROGRESSION_MODES.includes('minor'));
  assert.equal(noteToMidi('nope'), null);
});

test('createNoteEvent: sensible defaults, no NaN, start must be finite', () => {
  const e = createNoteEvent({ note: 'C3', start: 1, lengthCycles: 0.25, velocity: 2 });
  assert.deepEqual(e, { note: 'C3', start: 1, lengthCycles: 0.25, velocity: 1 });
  const bad = createNoteEvent({ note: 'C3', start: 0, lengthCycles: NaN, velocity: 'abc' });
  assert.equal(bad.velocity, DEFAULT_VELOCITY);
  assert.equal(bad.lengthCycles, 1 / STEPS_PER_CYCLE);
  assert.equal(createNoteEvent({ note: 'C3', start: 0, lengthCycles: -3 }).lengthCycles, 0);
  assert.throws(() => createNoteEvent({ note: 'C3', start: NaN }), RangeError);
});

test('StepPattern: add, toggle, remove, canonical names, bounds, mutators chain', () => {
  const p = new StepPattern();
  assert.ok(p.isEmpty());
  assert.equal(p.toggle(0, 'C3'), p, 'toggle returns the pattern like every mutator');
  assert.ok(p.has(0, 'C3'));
  p.toggle(0, 'C3');
  assert.ok(!p.has(0, 'C3'));
  p.add(4, 'E3', { velocity: 1, lengthSteps: 3 }).add(4, 'G3');
  assert.deepEqual(p.notesAt(4).map((n) => n.note), ['E3', 'G3']);
  assert.equal(p.notesAt(4)[0].velocity, 1);
  assert.equal(p.notesAt(4)[0].lengthSteps, 3);
  assert.equal(p.activeStepCount(), 1);
  p.add(7, 'Bb2');
  assert.deepEqual(p.notesAt(7).map((n) => n.note), ['A#2']);
  assert.ok(p.has(7, 'Bb2') && p.has(7, 'A#2'));
  assert.deepEqual(StepPattern.fromJSON(JSON.parse(JSON.stringify(p))).toJSON(), p.toJSON());
  assert.throws(() => p.notesAt(16), RangeError);
  assert.throws(() => p.add(-1, 'C3'), RangeError);
  assert.throws(() => p.add(0, 'banana'), TypeError);
  assert.throws(() => p.add(0, 60), TypeError);
  assert.throws(() => p.has(0, null), TypeError);
  // add is strict: bad numbers are programmer errors, only fromJSON repairs them
  for (const bad of [{ velocity: NaN }, { velocity: 2 }, { velocity: -0.1 }, { velocity: '0.5' }, { lengthSteps: NaN }, { lengthSteps: 0 }, { lengthSteps: 1.5 }, { lengthSteps: 17 }]) {
    assert.throws(() => p.add(1, 'C3', bad), RangeError, JSON.stringify(bad));
  }
  assert.ok(!p.has(1, 'C3'), 'a rejected add leaves the pattern unchanged');
  const copy = p.clone(); copy.clear();
  assert.ok(!p.isEmpty());
});

test('StepPattern.fromJSON is an I/O boundary: drops garbage, accepts the old `length` field', () => {
  assert.ok(StepPattern.fromJSON('garbage').isEmpty());
  assert.ok(StepPattern.fromJSON(null).isEmpty());
  const p = StepPattern.fromJSON([[{ note: 'C3', length: 4 }, { note: 'nope' }, null, { velocity: 1 }], 'bad', [{ note: 'Eb3', lengthSteps: 2 }]]);
  assert.deepEqual(p.notesAt(0), [{ note: 'C3', velocity: 0.8, lengthSteps: 4 }]);
  assert.deepEqual(p.notesAt(2).map((n) => n.note), ['D#3']);
  assert.equal(p.activeStepCount(), 2);
  const repaired = StepPattern.fromJSON([[{ note: 'C3', velocity: NaN, lengthSteps: 99 }, { note: 'D3', velocity: -4, lengthSteps: 'x' }, { note: 'E3', velocity: 7, lengthSteps: 0 }]]).notesAt(0);
  assert.deepEqual(repaired, [
    { note: 'C3', velocity: 0.8, lengthSteps: 16 },
    { note: 'D3', velocity: 0, lengthSteps: 1 },
    { note: 'E3', velocity: 1, lengthSteps: 1 },
  ]);
});

test('generators: every kind stays in its scale / chord and is deterministic per seed', () => {
  const scale = new Set(scaleRange('C', 'minor', 3, 2));
  for (const kind of ['melody', 'euclid']) {
    const pattern = generatePattern(kind, options);
    assert.ok(allNotes(pattern).length > 0, kind);
    assert.ok(allNotes(pattern).every((n) => scale.has(n)), `${kind} notes in scale`);
    assert.deepEqual(generatePattern(kind, options).toJSON(), pattern.toJSON(), `${kind} same seed`);
    assert.notDeepEqual(generatePattern(kind, { ...options, seed: 6 }).toJSON(), pattern.toJSON(), `${kind} other seed`);
  }
  const bass = generateBassline(options);
  assert.ok(allNotes(bass).every((n) => new Set(scaleRange('C', 'minor', 3, 1)).has(n)));
  assert.equal(bass.notesAt(0)[0].note, 'C3');
  const arp = generateArpeggio({ ...options, density: 1, chordType: 'm7', octaves: 1 });
  assert.deepEqual(allNotes(arp).sort(), ['A#3', 'C3', 'D#3', 'G3']);
  assert.deepEqual(generateArpeggio(options).toJSON(), generateArpeggio(options).toJSON());
  assert.notDeepEqual(generateArpeggio({ ...options, direction: 'random', seed: 1 }).toJSON(), generateArpeggio({ ...options, direction: 'random', seed: 2 }).toJSON());
});

test('generators: density is roughly respected', () => {
  const average = (fn, density) => {
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) total += onsetCount(fn({ ...options, density, seed }));
    return total / 60;
  };
  for (const fn of [generateMelody, generateBassline, generateArpeggio]) {
    const low = average(fn, 0.25); const mid = average(fn, 0.5); const high = average(fn, 0.9);
    assert.ok(low < mid && mid < high, `${fn.name}: ${low} < ${mid} < ${high}`);
    assert.ok(Math.abs(mid - 8) < 2.5, `${fn.name} mid density ~8 onsets, got ${mid}`);
  }
  assert.equal(onsetCount(generateMelody({ ...options, density: 0 })), 0);
  assert.equal(onsetCount(generateArpeggio({ ...options, density: 1 })), STEPS_PER_CYCLE);
});

test('arpeggio directions order the chord tones', () => {
  const base = { ...options, density: 1, chordType: 'M', octaves: 1, root: 'C' };
  const seq = (direction) => Array.from({ length: 6 }, (_, i) => generateArpeggio({ ...base, direction }).notesAt(i)[0].note);
  assert.deepEqual(seq('up'), ['C3', 'E3', 'G3', 'C3', 'E3', 'G3']);
  assert.deepEqual(seq('down'), ['G3', 'E3', 'C3', 'G3', 'E3', 'C3']);
  assert.deepEqual(seq('updown'), ['C3', 'E3', 'G3', 'E3', 'C3', 'E3']);
});

test('euclidean rhythm spreads pulses and euclid generator uses it', () => {
  assert.equal(euclideanRhythm(4, 16).filter(Boolean).length, 4);
  assert.deepEqual(euclideanRhythm(4, 16).map(Number).join(''), '1000100010001000');
  assert.equal(euclideanRhythm(0, 16).some(Boolean), false);
  assert.equal(onsetCount(generateEuclid({ ...options, density: 0.5 })), 8);
});

test('generator registry drives kinds, option sanitising and option visibility', () => {
  assert.deepEqual([...GENERATOR_KINDS], ['melody', 'bassline', 'arpeggio', 'euclid']);
  assert.ok(generatorUsesOption('arpeggio', 'chordType'));
  assert.ok(!generatorUsesOption('melody', 'chordType'));
  assert.ok(!generatorUsesOption('arpeggio', 'scaleType'));
  assert.ok(!generatorUsesOption('bassline', 'octaves'));
  assert.ok(GENERATOR_KINDS.every((kind) => generatorUsesOption(kind, 'seed') && generatorUsesOption(kind, 'density')));
  assert.throws(() => generatorUsesOption('polka', 'seed'), RangeError);
  const o = sanitizeGeneratorOptions({ root: 'H', density: 4, octaves: 9, lowOctave: -3, direction: 'sideways', scaleType: 'nope', extra: 1 });
  assert.deepEqual(o, { ...DEFAULT_GENERATOR_OPTIONS, density: 1, octaves: 3, lowOctave: 1 });
  assert.deepEqual(sanitizeGeneratorOptions(), DEFAULT_GENERATOR_OPTIONS);
  assert.deepEqual(sanitizeGeneratorOptions(sanitizeGeneratorOptions(options)), sanitizeGeneratorOptions(options));
  assert.deepEqual(generatorPool(options), scaleRange('C', 'minor', 3, 2));
});

test('evolvePattern is deterministic, stays in the pool and changes something', () => {
  const pool = generatorPool(options);
  const source = generateMelody(options);
  const a = evolvePattern(source, { pool, seed: 3, probability: 0.5 });
  assert.deepEqual(a.toJSON(), evolvePattern(source, { pool, seed: 3, probability: 0.5 }).toJSON());
  assert.ok(a.usedNotes().every((n) => pool.includes(n)));
  assert.notDeepEqual(a.toJSON(), source.toJSON());
  assert.deepEqual(evolvePattern(source, { pool, seed: 3, probability: 0 }).toJSON(), source.toJSON());
  assert.notEqual(evolvePattern(source, { pool, seed: 3, probability: 0 }), source, 'returns a copy');
});

test('progressions: deterministic, four chords, voiced close to the root', () => {
  const p = generateProgression({ root: 'A', mode: 'minor', seed: 2 });
  assert.deepEqual(p, generateProgression({ root: 'A', mode: 'minor', seed: 2 }));
  assert.equal(p.symbols.length, 4);
  assert.equal(p.voicings.length, 4);
  assert.ok(p.voicings.every((v) => v.length >= 3 && v.every((n) => noteToMidi(n) !== null)));
  assert.ok(p.voicings.flat().every((n) => noteToMidi(n) < noteToMidi('A5')));
  assert.equal(p.symbols[0], 'Am');
  assert.equal(generateProgression({ root: 'C', mode: 'major', seed: 1 }).symbols[0], 'C');
  const seen = new Set(Array.from({ length: 20 }, (_, s) => generateProgression({ seed: s }).numerals.join()));
  assert.ok(seen.size > 1);
});

test('generator option sanitisers fall back to the defaults of OPTION_SPECS, not to private ones', () => {
  const d = DEFAULT_GENERATOR_OPTIONS;
  const bad = sanitizeGeneratorOptions({ octaves: 'abc', lowOctave: 'x', density: 'abc', seed: 'abc', root: 'H', scaleType: 'nope', chordType: 'nope', direction: 'sideways' });
  assert.deepEqual(bad, d, 'unusable values become the documented defaults');
  assert.equal(sanitizeGeneratorOptions({ octaves: 'abc' }).octaves, d.octaves);
  assert.equal(sanitizeGeneratorOptions({ density: null }).density, d.density);
  assert.equal(sanitizeGeneratorOptions({ density: '' }).density, d.density);
  assert.equal(sanitizeGeneratorOptions({ lowOctave: 0 }).lowOctave, 1, 'a real number outside the range is clamped');
  assert.equal(sanitizeGeneratorOptions({ octaves: 0 }).octaves, 1);
  assert.equal(sanitizeGeneratorOptions({ density: -5 }).density, 0);
  assert.equal(sanitizeGeneratorOptions({ lowOctave: '4', seed: '12' }).lowOctave, 4, 'numeric strings from form fields are accepted');
  assert.equal(sanitizeGeneratorOptions({ seed: '12' }).seed, 12);
});

test('evolvePattern needs a non-empty pool and does not need an options bag for the other settings', () => {
  const source = new StepPattern().add(0, 'C3', { velocity: 0.5, lengthSteps: 2 });
  assert.throws(() => evolvePattern(source, { pool: [] }), RangeError);
  assert.throws(() => evolvePattern(source, {}), RangeError);
  assert.throws(() => evolvePattern(source), RangeError);
  assert.throws(() => evolvePattern(source, { pool: 'C3' }), RangeError);
  const kept = evolvePattern(source, { pool: ['C3', 'D3'], probability: 0 });
  assert.deepEqual(kept.notesAt(0), [{ note: 'C3', velocity: 0.5, lengthSteps: 2 }], 'velocity and length survive');
});

test('every lookup of an unknown id or kind throws RangeError', () => {
  assert.throws(() => generatePattern('polka', {}), RangeError);
  assert.throws(() => presetParams('nope'), RangeError);
  assert.throws(() => scaleRange('C', 'nope', 3, 1), RangeError);
  assert.throws(() => chordNotes('C', 'nope', 3), RangeError);
  assert.throws(() => progressionTemplates('nope'), RangeError);
});

test('SOURCE_LABELS has a label for every source id and nothing else', () => {
  assert.deepEqual(Object.keys(SOURCE_LABELS).sort(), [...SOURCE_ID_LIST].sort());
  assert.ok(SOURCE_ID_LIST.every((id) => SOURCE_LABELS[id].length > 0));
});
