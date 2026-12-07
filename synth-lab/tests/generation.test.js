// The generative side ported from Music Lab: bass patterns, arpeggios, phrases, the 303 layer, progressions, the song form,
// intensity gating and evolve. All of it pure domain code, so these tests need no audio and no DOM.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, variationSeed, hashUnit } from '../src/domain/rng.js';
import { STEPS_PER_CYCLE } from '../src/domain/timing.js';
import { SCALES, rootMidi, scalePool, noteToMidi, degreeToMidi, chordDegrees } from '../src/domain/theory.js';
import {
  BASS_FAMILIES, ARP_FAMILIES, BASS_PATTERN_IDS, ARP_PATTERN_IDS, PATTERN_LABELS, bassBar, arpeggioBar, arpeggioDegree, generatePhrase, varyPhrase, keptBars,
} from '../src/domain/music-generators.js';
import {
  generatePattern, sanitizeGeneratorOptions, patchGeneratorOptions, generatorDef, GENERATOR_PARAMS, DEFAULT_GENERATOR_OPTIONS, GENERATOR_MODES, MODES, VARIATIONS,
  MIN_OCTAVE, MAX_OCTAVE, MIN_PHRASE_DEGREE, MAX_PHRASE_DEGREE,
} from '../src/domain/pattern-generation.js';
import { isEmpty, activeCount, usedNotes } from './helpers/patterns.js';
import {
  sanitizeProgression, withBarAdded, withBarRemoved, withDegreeStepped, DEFAULT_PROGRESSION, MAX_PROGRESSION_BARS,
} from '../src/domain/progression.js';
import {
  standardForm, sanitizeForm, totalBars, positionAt, withSectionAdded, withSectionRemoved, withSectionMoved, withSectionBars, withActive,
  withLoopFrom, withLoop, MAX_SECTIONS, MAX_SECTION_BARS,
} from '../src/domain/form.js';
import { passesIntensity, sanitizeIntensity, sanitizeSwing, MAX_SWING } from '../src/domain/song.js';
import { evolvePattern } from '../src/domain/evolve.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { SCALE_TYPES } from '../src/domain/theory.js';
import { INSTRUMENT_IDS } from '../src/domain/instrument-definitions.js';
import { resolveContext } from '../src/domain/instrument-state.js';
import { SessionState } from '../src/app/session-state.js';

const KEY = { root: 'C', scaleType: 'aeolian' };
const PROGRESSION = [0, 5, 2, 6];
const generate = (options, { key = KEY, progression = PROGRESSION, ...take } = {}) => generatePattern({ key, progression, options }, take).pattern;
const noteSet = (key, octaves) => new Set(octaves.flatMap((o) => scalePool(key, o)));
const steps = (pattern) => Array.from({ length: pattern.length }, (_, i) => pattern.step(i));
const onSteps = (pattern) => steps(pattern).map((s, i) => ({ ...s, i })).filter((s) => s.on);
const json = (pattern) => JSON.stringify(pattern.toJSON());

// ---------- Music Lab's building blocks

test('bass patterns: all eight exist with Music Lab\'s rhythms and fit in one bar; ids and labels come from the tables', () => {
  assert.deepEqual(BASS_PATTERN_IDS, ['whole', 'half', 'eighths', 'octaves', 'pulse16', 'offbeat', 'gallop', 'syncopated']);
  assert.deepEqual(BASS_PATTERN_IDS, BASS_FAMILIES.map((f) => f.id));
  for (const id of BASS_PATTERN_IDS) {
    for (const { step, lengthSteps } of bassBar(createRng(1), id)) assert.ok(step >= 0 && lengthSteps >= 1 && step + lengthSteps <= STEPS_PER_CYCLE, `${id}: ${step}+${lengthSteps}`);
  }
  assert.equal(bassBar(createRng(1), 'pulse16').length, 16);
  assert.deepEqual(bassBar(createRng(1), 'offbeat').map((n) => n.step), [2, 6, 10, 14]);
  assert.deepEqual(bassBar(createRng(1), 'octaves').map((n) => n.octaveOffset), [0, 1, 0, 1, 0, 1, 0, 1]);
  assert.throws(() => bassBar(createRng(1), 'waltz'), RangeError);
  for (const family of [...BASS_FAMILIES, ...ARP_FAMILIES]) assert.equal(PATTERN_LABELS[family.id], family.label);
  assert.equal(Object.keys(PATTERN_LABELS).length, BASS_FAMILIES.length + ARP_FAMILIES.length);
  assert.deepEqual(GENERATOR_MODES.map((m) => m.id), MODES.map((m) => m.id), 'the modes are one registry');
  assert.equal(keptBars(4), 2);
  assert.equal(keptBars(3), 1);
  assert.equal(keptBars(1), 0);
});

test('arpeggio patterns: six of them, 16 or 8 notes or a few random ones, tones within two octaves of the triad', () => {
  assert.deepEqual(ARP_PATTERN_IDS, ['up16', 'updown16', 'up8', 'broken8', 'random8', 'sparse']);
  const counts = { up16: 16, updown16: 16, up8: 8, broken8: 8, random8: 8, sparse: 5 };
  for (const id of ARP_PATTERN_IDS) {
    const bar = arpeggioBar(createRng(3), id);
    assert.equal(bar.length, counts[id], id);
    assert.ok(bar.every((n) => n.toneIndex >= 0 && n.toneIndex <= 5 && n.step >= 0 && n.step + n.lengthSteps <= STEPS_PER_CYCLE), id);
  }
  assert.deepEqual(arpeggioBar(createRng(1), 'broken8').map((n) => n.toneIndex), [0, 2, 1, 3, 2, 4, 3, 5]);
  assert.notDeepEqual(arpeggioBar(createRng(1), 'random8'), arpeggioBar(createRng(2), 'random8'));
  assert.throws(() => arpeggioBar(createRng(1), 'waltz'), RangeError);
  // tone 3..5 are the triad one octave (one scale length) up
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => arpeggioDegree(0, i, 7)), [0, 2, 4, 7, 9, 11]);
  assert.deepEqual(chordDegrees(5), [5, 7, 9]);
});

test('generatePhrase and varyPhrase: seeded, inside the degree range, spanning the progression, chord tone on the downbeat', () => {
  const options = { density: 0.6, low: 0, high: 9 }; // the phrase generator's own option names
  const phrase = generatePhrase(createRng(5), PROGRESSION, options);
  assert.deepEqual(phrase, generatePhrase(createRng(5), PROGRESSION, options), 'same seed, same phrase');
  assert.notDeepEqual(phrase, generatePhrase(createRng(6), PROGRESSION, options));
  assert.ok(phrase.length > 4);
  assert.ok(phrase.every((n) => n.degree >= 0 && n.degree <= 9 && n.step >= 0 && n.step + n.lengthSteps <= PROGRESSION.length * 16));
  assert.ok(phrase.some((n) => n.step >= 3 * 16), 'it spans all four bars');
  const narrow = generatePhrase(createRng(5), PROGRESSION, { density: 1, low: 2, high: 5 });
  assert.ok(narrow.every((n) => n.degree >= 2 && n.degree <= 5), 'low/high are respected');
  const dense = generatePhrase(createRng(9), PROGRESSION, { density: 1 });
  const sparse = generatePhrase(createRng(9), PROGRESSION, { density: 0.1 });
  assert.ok(dense.length > sparse.length);

  const varied = varyPhrase(createRng(8), phrase, PROGRESSION, options);
  assert.deepEqual(varied.filter((n) => n.step < 32), phrase.filter((n) => n.step < 32), 'the first half is kept');
  assert.notDeepEqual(varied.filter((n) => n.step >= 32), phrase.filter((n) => n.step >= 32), 'the second half is new');
  assert.ok(varied.every((n) => n.step + n.lengthSteps <= 64 && n.degree >= 0 && n.degree <= 9));
  assert.deepEqual(varied, varyPhrase(createRng(8), phrase, PROGRESSION, options), 'deterministic');
  assert.notDeepEqual(varied, varyPhrase(createRng(9), phrase, PROGRESSION, options));
  const one = generatePhrase(createRng(1), [0], options);
  assert.notDeepEqual(varyPhrase(createRng(2), one, [0], options), one, 'a one-bar phrase has no first half to keep: it is new');
  const three = [0, 3, 4];
  const threeBars = generatePhrase(createRng(1), three, options);
  assert.deepEqual(varyPhrase(createRng(2), threeBars, three, options).filter((n) => n.step < 16), threeBars.filter((n) => n.step < 16), 'an odd length keeps floor(n/2) bars');
});

// ---------- whole patterns

test('every generator mode: notes in the key, in range, deterministic, a different seed differs', () => {
  const cases = [
    ...BASS_PATTERN_IDS.map((bassPattern) => ({ mode: 'bass', bassPattern })),
    ...ARP_PATTERN_IDS.map((arpPattern) => ({ mode: 'arpeggio', arpPattern })),
    { mode: 'phrase', density: 0.7 },
  ];
  for (const base of cases) {
    const label = `${base.mode} ${base.bassPattern ?? base.arpPattern ?? ''}`;
    const options = { ...base, density: 1, seed: 11, octave: 0 };
    const a = generate(options);
    assert.equal(a.bars, 4, label);
    assert.ok(activeCount(a) > 0, label);
    assert.equal(json(a), json(generate(options)), `${label}: deterministic`);
    const pool = noteSet(KEY, [-1, 0, 1, 2]);
    assert.ok(usedNotes(a).every((n) => pool.has(n)), `${label}: in the scale (${usedNotes(a)})`);
    const midis = usedNotes(a).map(noteToMidi);
    assert.ok(Math.min(...midis) >= rootMidi('C') - 12 && Math.max(...midis) <= rootMidi('C') + 12 * 4, `${label}: register`);
    // bass patterns are fixed rhythms: only the seeds of the 303 layer and the arps change them
    // a bass rhythm is fixed: only the 303 layer (accents on strong steps, slides between touching notes) depends on the seed,
    // so a rhythm with neither (offbeat) is the same for every seed
    const changes = [2, 3, 4, 5, 6, 7].map((seed) => json(generate({ ...options, seed, accentProbability: 0.5, slideProbability: 0.5 })));
    if (base.bassPattern !== 'offbeat') assert.ok(changes.some((c) => c !== json(generate({ ...options, seed: 11, accentProbability: 0.5, slideProbability: 0.5 }))), `${label}: another seed differs`);
  }
});

test('bass mode: the notes follow the chord root of each bar, in Music Lab\'s rhythm', () => {
  const key = { root: 'D', scaleType: 'dorian' };
  const pattern = generate({ mode: 'bass', bassPattern: 'offbeat', density: 1, octave: 0, accentProbability: 0, slideProbability: 0 }, { key });
  assert.deepEqual(onSteps(pattern).map((s) => s.i % 16), [2, 6, 10, 14, 2, 6, 10, 14, 2, 6, 10, 14, 2, 6, 10, 14]);
  PROGRESSION.forEach((chord, bar) => {
    const expected = degreeToMidi(rootMidi('D'), 'dorian', chord);
    for (const s of onSteps(pattern).filter((x) => Math.floor(x.i / 16) === bar)) assert.equal(noteToMidi(s.note) % 12, expected % 12, `bar ${bar}`);
  });
  const octaves = generate({ mode: 'bass', bassPattern: 'octaves', density: 1, octave: 0 }, { key });
  const bar0 = onSteps(octaves).filter((s) => s.i < 16);
  assert.deepEqual(bar0.map((s) => noteToMidi(s.note) - noteToMidi(bar0[0].note)), [0, 12, 0, 12, 0, 12, 0, 12]);
});

test('arpeggio mode follows the chord of each bar; phrase mode lands on chord tones at the start of a bar', () => {
  const arp = generate({ mode: 'arpeggio', arpPattern: 'up8', density: 1, accentProbability: 0, slideProbability: 0 });
  const first = (bar) => onSteps(arp).find((s) => s.i === bar * 16).note;
  PROGRESSION.forEach((chord, bar) => assert.equal(noteToMidi(first(bar)) % 12, degreeToMidi(rootMidi('C'), 'aeolian', chord) % 12));
  const phrase = generate({ mode: 'phrase', seed: 4, density: 1, phraseLowDegree: 0, phraseHighDegree: 9 });
  for (let bar = 0; bar < 4; bar++) {
    const note = onSteps(phrase).find((s) => s.i === bar * 16);
    if (!note) continue;
    const tones = new Set(chordDegrees(PROGRESSION[bar]).map((d) => degreeToMidi(rootMidi('C'), 'aeolian', d) % 12));
    assert.ok(tones.has(noteToMidi(note.note) % 12), `bar ${bar} starts on a chord tone`);
  }
});

test('density thins pattern and arpeggio modes (a denser setting keeps every note of a sparser one); each bar keeps its first note', () => {
  for (const mode of [{ mode: 'bass', bassPattern: 'pulse16' }, { mode: 'arpeggio', arpPattern: 'up16' }]) {
    const counts = [0, 0.25, 0.5, 0.75, 1].map((density) => activeCount(generate({ ...mode, density, seed: 3 })));
    assert.deepEqual([...counts].sort((a, b) => a - b), counts, 'monotonic');
    assert.equal(counts[4], 64);
    assert.ok(counts[0] === 4, 'at density 0 only the downbeats remain');
    const sparse = new Set(onSteps(generate({ ...mode, density: 0.4, seed: 3 })).map((s) => s.i));
    const dense = new Set(onSteps(generate({ ...mode, density: 0.8, seed: 3 })).map((s) => s.i));
    assert.ok([...sparse].every((i) => dense.has(i)));
  }
});

test('octave offset moves the whole pattern by octaves, within -3..+3 (out of range is repaired)', () => {
  const mean = (p) => usedNotes(p).map(noteToMidi).reduce((a, b) => a + b, 0) / usedNotes(p).length;
  const base = mean(generate({ mode: 'bass', bassPattern: 'eighths', density: 1, octave: 0 }));
  for (const octave of [-3, -1, 1, 3]) assert.ok(Math.abs(mean(generate({ mode: 'bass', bassPattern: 'eighths', density: 1, octave })) - (base + 12 * octave)) < 12, `octave ${octave}`);
  assert.equal(sanitizeGeneratorOptions({ octave: 9 }).octave, MAX_OCTAVE);
  assert.equal(sanitizeGeneratorOptions({ octave: -9 }).octave, MIN_OCTAVE);
  const low = usedNotes(generate({ mode: 'bass', bassPattern: 'whole', density: 1, octave: -3 })).map(noteToMidi);
  assert.ok(Math.min(...low) >= 12, 'the lowest octave is still a real note');
});

test('303 layer: accents only on strong steps, slides only between notes that follow each other, both by probability', () => {
  const options = { mode: 'bass', bassPattern: 'pulse16', density: 1 };
  const all = generate({ ...options, accentProbability: 1, slideProbability: 1 });
  assert.deepEqual(onSteps(all).filter((s) => s.accent).map((s) => s.i % 16).filter((v, i, a) => a.indexOf(v) === i), [0, 4, 8, 12], 'accents sit on steps 1, 5, 9, 13');
  assert.equal(onSteps(all).filter((s) => s.accent).length, 16);
  assert.equal(onSteps(all).filter((s) => s.slide).length, 63, 'every note but the last glides into its follower');
  const none = generate({ ...options, accentProbability: 0, slideProbability: 0 });
  assert.ok(onSteps(none).every((s) => !s.accent && !s.slide));
  // a rest between two notes: no slide
  const gap = generate({ mode: 'bass', bassPattern: 'offbeat', density: 1, accentProbability: 0, slideProbability: 1 });
  assert.ok(onSteps(gap).every((s) => !s.slide), 'offbeat notes are two steps long with a rest between them... whole notes touch, these do not');
  const touching = generate({ mode: 'bass', bassPattern: 'eighths', density: 1, accentProbability: 0, slideProbability: 1 });
  assert.equal(onSteps(touching).filter((s) => s.slide).length, 31);

  // the probabilities are roughly respected over many seeds
  let accents = 0;
  let strong = 0;
  let slides = 0;
  let pairs = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const p = generate({ ...options, accentProbability: 0.3, slideProbability: 0.2, seed });
    accents += onSteps(p).filter((s) => s.accent).length;
    strong += onSteps(p).filter((s) => s.i % 4 === 0).length;
    slides += onSteps(p).filter((s) => s.slide).length;
    pairs += activeCount(p) - 1;
  }
  assert.ok(Math.abs(accents / strong - 0.3) < 0.06, `accent rate ${accents / strong}`);
  assert.ok(Math.abs(slides / pairs - 0.2) < 0.04, `slide rate ${slides / pairs}`);
});

test('the 303 layer and the notes use separate random streams: changing a probability never changes the notes', () => {
  const a = generate({ mode: 'arpeggio', arpPattern: 'random8', density: 0.8, seed: 12, accentProbability: 0, slideProbability: 0 });
  const b = generate({ mode: 'arpeggio', arpPattern: 'random8', density: 0.8, seed: 12, accentProbability: 1, slideProbability: 1 });
  assert.deepEqual(onSteps(a).map((s) => [s.i, s.note]), onSteps(b).map((s) => [s.i, s.note]));
  const p = generate({ mode: 'phrase', seed: 12, accentProbability: 0, slideProbability: 0 });
  const q = generate({ mode: 'phrase', seed: 12, accentProbability: 1, slideProbability: 1 });
  assert.deepEqual(onSteps(p).map((s) => [s.i, s.note]), onSteps(q).map((s) => [s.i, s.note]));
});

test('pattern length is the progression length times 16 steps, for 1..8 bars and in every mode', () => {
  for (const length of [1, 2, 3, 5, 8]) {
    const progression = Array.from({ length }, (_, i) => (i * 2) % 7);
    for (const mode of GENERATOR_MODES.map((m) => m.id)) {
      const pattern = generate({ mode, seed: 2, density: 1 }, { progression });
      assert.equal(pattern.bars, length);
      assert.equal(pattern.length, length * 16);
    }
  }
});

test('variation: keep is static, fresh draws a new pattern each pass, vary keeps the first half and changes the second', () => {
  assert.deepEqual(VARIATIONS.map((v) => v.id), ['fresh', 'vary', 'keep']);
  const options = { mode: 'phrase', seed: 5, density: 0.8, variation: 'vary' };
  const first = generatePattern({ key: KEY, progression: PROGRESSION, options }, { passIndex: 0 });
  assert.equal(json(first.pattern), json(generatePattern({ key: KEY, progression: PROGRESSION, options }, { passIndex: 0 }).pattern));
  const second = generatePattern({ key: KEY, progression: PROGRESSION, options }, { passIndex: 1, previous: first });
  assert.equal(JSON.stringify([first.pattern.bar(0), first.pattern.bar(1)]), JSON.stringify([second.pattern.bar(0), second.pattern.bar(1)]), 'first half kept');
  assert.notEqual(JSON.stringify([first.pattern.bar(2), first.pattern.bar(3)]), JSON.stringify([second.pattern.bar(2), second.pattern.bar(3)]), 'second half new');
  const third = generatePattern({ key: KEY, progression: PROGRESSION, options }, { passIndex: 2, previous: second });
  assert.equal(json(third.pattern), json(generatePattern({ key: KEY, progression: PROGRESSION, options }, { passIndex: 2 }).pattern), 'even passes are fresh from their own seed');

  const fresh = { ...options, variation: 'fresh' };
  const a = generatePattern({ key: KEY, progression: PROGRESSION, options: fresh }, { passIndex: 0 }).pattern;
  const b = generatePattern({ key: KEY, progression: PROGRESSION, options: fresh }, { passIndex: 1 }).pattern;
  assert.notEqual(json(a), json(b));
  const b2 = generatePattern({ key: KEY, progression: PROGRESSION, options: fresh }, { passIndex: 1 }).pattern;
  assert.equal(json(b), json(b2), 'a given pass is always the same');

  // non-phrase modes: vary keeps the first half of bars of the previous pass
  const arp = { mode: 'arpeggio', arpPattern: 'random8', seed: 4, variation: 'vary' };
  const c0 = generatePattern({ key: KEY, progression: PROGRESSION, options: arp }, { passIndex: 0 });
  const c1 = generatePattern({ key: KEY, progression: PROGRESSION, options: arp }, { passIndex: 1, previous: c0 });
  assert.equal(JSON.stringify(c1.pattern.bar(0)), JSON.stringify(c0.pattern.bar(0)));
});

test('frozen (hand-edited) bars are carried over from the previous pattern; the others are generated', () => {
  const options = { mode: 'bass', bassPattern: 'eighths', density: 1, seed: 1 };
  const previous = generatePattern({ key: KEY, progression: PROGRESSION, options }).pattern;
  previous.set(20, { on: true, note: 'B5' });
  const next = generatePattern({ key: KEY, progression: PROGRESSION, options: { ...options, bassPattern: 'pulse16' } }, { previous: { pattern: previous, phrase: null }, frozen: [false, true, false, false] }).pattern;
  assert.equal(JSON.stringify(next.bar(1)), JSON.stringify(previous.bar(1)));
  assert.equal(next.bar(0).filter((s) => s.on).length, 16);
  assert.equal(generatePattern({ key: KEY, progression: PROGRESSION, options: { mode: 'nope' } }).pattern.bars, 4, 'unknown options in generatePattern are repaired, not thrown');
  assert.throws(() => generatePattern({ key: { root: 'C', scaleType: 'nope' }, progression: PROGRESSION, options: {} }), RangeError, 'a bad key is a programmer error');
});

test('generator options: the definitions are the one source of defaults, ranges and labels; sanitising repairs, patching is strict', () => {
  const d = sanitizeGeneratorOptions({});
  assert.deepEqual(d, DEFAULT_GENERATOR_OPTIONS);
  assert.deepEqual(Object.keys(d).sort(), ['accentProbability', 'arpPattern', 'bassPattern', 'density', 'mode', 'octave', 'phraseHighDegree', 'phraseLowDegree', 'seed', 'slideProbability', 'variation']);
  assert.deepEqual(GENERATOR_PARAMS.map((p) => p.key).sort(), Object.keys(d).sort());
  assert.deepEqual([generatorDef('octave').min, generatorDef('octave').max], [MIN_OCTAVE, MAX_OCTAVE], 'the UI reads its ranges from the definitions');
  assert.deepEqual([generatorDef('phraseLowDegree').min, generatorDef('phraseHighDegree').max], [MIN_PHRASE_DEGREE, MAX_PHRASE_DEGREE]);
  assert.deepEqual(generatorDef('bassPattern').options, BASS_PATTERN_IDS);
  assert.throws(() => generatorDef('humanize'), RangeError, 'humanize is a playback setting now, not a generator option');
  const bad = sanitizeGeneratorOptions({ seed: -4, mode: 'x', bassPattern: 'x', arpPattern: 'x', density: 9, phraseLowDegree: 8, phraseHighDegree: 2, octave: '2', accentProbability: 'a', slideProbability: -1, variation: 'x', extra: 1 });
  assert.deepEqual([bad.mode, bad.bassPattern, bad.arpPattern, bad.density, bad.octave, bad.slideProbability, bad.variation, bad.seed], ['bass', 'eighths', 'up8', 1, 0, 0, 'keep', 1]);
  assert.ok(bad.phraseHighDegree >= bad.phraseLowDegree);
  assert.ok(!('extra' in bad));
  assert.equal(sanitizeGeneratorOptions({ seed: 2.6 }).seed, 3, 'the seed is a whole number');
  assert.equal(sanitizeGeneratorOptions({ octave: 1.4 }).octave, 1);
  // the strict counterpart
  assert.equal(patchGeneratorOptions(d, { density: 5 }).density, 1);
  assert.equal(patchGeneratorOptions(d, { phraseLowDegree: 15 }).phraseHighDegree, 15, 'high is lifted to low');
  assert.throws(() => patchGeneratorOptions(d, { density: NaN }), TypeError);
  assert.throws(() => patchGeneratorOptions(d, { mode: 'waltz' }), RangeError);
  assert.throws(() => patchGeneratorOptions(d, { humanize: 0.5 }), RangeError);
});

test('every one of the ten scales generates in-scale music for every mode', () => {
  assert.equal(SCALE_TYPES.length, 10);
  for (const { id } of SCALE_TYPES) {
    const key = { root: 'F#', scaleType: id };
    const pool = noteSet(key, [-1, 0, 1, 2, 3]);
    for (const mode of ['bass', 'arpeggio', 'phrase']) {
      const pattern = generate({ mode, seed: 6, density: 1 }, { key });
      assert.ok(usedNotes(pattern).every((n) => pool.has(n)), `${id} ${mode}`);
    }
    assert.ok(SCALES[id].length >= 5);
  }
});

// ---------- progression

test('progression: sanitising, bar counting, add/remove limits, degree stepping wraps', () => {
  assert.deepEqual(sanitizeProgression(undefined), [...DEFAULT_PROGRESSION]);
  assert.deepEqual(sanitizeProgression([]), [...DEFAULT_PROGRESSION]);
  assert.deepEqual(sanitizeProgression([0, 9, -3, 'x', 2.6]), [0, 6, 0, 0, 3]);
  assert.equal(sanitizeProgression(new Array(20).fill(1)).length, MAX_PROGRESSION_BARS);
  let p = [0];
  for (let i = 0; i < 10; i++) p = withBarAdded(p);
  assert.equal(p.length, 8);
  assert.deepEqual(withBarAdded([0, 5]), [0, 5, 5], 'a new bar copies the last chord');
  for (let i = 0; i < 10; i++) p = withBarRemoved(p);
  assert.equal(p.length, 1);
  assert.deepEqual(withDegreeStepped([0, 5, 2], 1, 1), [0, 6, 2]);
  assert.deepEqual(withDegreeStepped([0, 6], 1, 1), [0, 0], 'wraps up');
  assert.deepEqual(withDegreeStepped([0, 6], 0, -1), [6, 6], 'wraps down');
  assert.throws(() => withDegreeStepped([0], 3, 1), RangeError);
});

// ---------- form

test('form: the standard form maps Music Lab\'s 4/8/8/4/8 onto the three instruments', () => {
  const form = standardForm();
  assert.deepEqual(form.sections.map((s) => s.bars), [4, 8, 8, 4, 8]);
  assert.deepEqual(form.sections.map((s) => s.active), [['bass'], ['bass', 'arp'], INSTRUMENT_IDS, ['arp'], ['bass', 'lead']]);
  assert.equal(totalBars(form), 32);
  assert.deepEqual([form.loopFrom, form.loop], [1, true]);
});

test('form.positionAt: section, bar within the section, and the loop back to the loop section', () => {
  const form = standardForm();
  assert.deepEqual(positionAt(form, 0), { sectionIndex: 0, sectionCount: 5, barInSection: 0, sectionBars: 4, active: ['bass'] });
  assert.equal(positionAt(form, 3).barInSection, 3);
  assert.deepEqual(positionAt(form, 4), { sectionIndex: 1, sectionCount: 5, barInSection: 0, sectionBars: 8, active: ['bass', 'arp'] });
  assert.equal(positionAt(form, 31).sectionIndex, 4);
  assert.deepEqual([positionAt(form, 32).sectionIndex, positionAt(form, 32).barInSection], [1, 0], 'after the last section the song returns to the loop section');
  assert.deepEqual([positionAt(form, 32 + 28).sectionIndex, positionAt(form, 32 + 28).barInSection], [1, 0], 'and again after one more pass (28 bars from the loop point)');
  assert.deepEqual(positionAt(form, 32 + 27).sectionIndex, 4);
  const intro = withLoopFrom(form, 0);
  assert.equal(positionAt(intro, 32).sectionIndex, 0);
  const ends = withLoop(form, false);
  assert.equal(positionAt(ends, 31).sectionIndex, 4);
  assert.equal(positionAt(ends, 32), null, 'a song without loop ends');
  assert.deepEqual(positionAt(form, 14).active, INSTRUMENT_IDS, 'section 3 has all three instruments');
});

test('form editing: add, remove, move, bars, per-section instruments, loop point; limits hold; the input is never changed', () => {
  const form = standardForm();
  const snapshot = JSON.stringify(form);
  assert.equal(withSectionAdded(form).sections.length, 6);
  assert.deepEqual(withSectionAdded(form).sections[5], { bars: 4, active: ['bass'] });
  let big = form;
  for (let i = 0; i < 40; i++) big = withSectionAdded(big);
  assert.equal(big.sections.length, MAX_SECTIONS);
  assert.equal(withSectionRemoved(form, 0).sections.length, 4);
  assert.equal(withSectionRemoved(form, 0).loopFrom, 1);
  let one = form;
  for (let i = 0; i < 9; i++) one = withSectionRemoved(one, 0);
  assert.equal(one.sections.length, 1, 'the last section stays');
  assert.equal(one.loopFrom, 0, 'the loop point stays valid');
  assert.deepEqual(withSectionMoved(form, 0, 1).sections.map((s) => s.bars), [8, 4, 8, 4, 8]);
  assert.deepEqual(withSectionMoved(form, 0, -1), form, 'moving past the top does nothing');
  assert.deepEqual(withSectionMoved(form, 4, 1), form);
  assert.equal(withSectionBars(form, 0, 99).sections[0].bars, MAX_SECTION_BARS);
  assert.equal(withSectionBars(form, 0, 0).sections[0].bars, 1);
  assert.deepEqual(withActive(form, 0, 'lead', true).sections[0].active, ['bass', 'lead']);
  assert.deepEqual(withActive(form, 0, 'bass', false).sections[0].active, []);
  assert.deepEqual(withActive(form, 0, 'lead', true).sections[0].active, ['bass', 'lead'], 'instrument order stays canonical');
  assert.throws(() => withActive(form, 0, 'kazoo', true), RangeError);
  assert.throws(() => withActive(form, 9, 'bass', true), RangeError);
  assert.throws(() => withSectionRemoved(form, -1), RangeError);
  assert.throws(() => withLoopFrom(form, 5), RangeError);
  assert.equal(withLoopFrom(form, 3).loopFrom, 3);
  assert.equal(JSON.stringify(form), snapshot);
});

test('sanitizeForm: garbage gives the standard form, parts are repaired', () => {
  for (const bad of [undefined, null, 4, 'x', {}, { sections: [] }, { sections: 'x' }]) assert.deepEqual(sanitizeForm(bad), standardForm());
  const repaired = sanitizeForm({ sections: [{ bars: 99, active: ['bass', 'kazoo', 'bass'] }, null, { bars: 'x' }], loopFrom: 9, loop: 'no' });
  assert.equal(repaired.sections.length, 2);
  assert.deepEqual(repaired.sections[0], { bars: MAX_SECTION_BARS, active: ['bass'] });
  assert.deepEqual([repaired.loopFrom, repaired.loop], [1, true]);
  assert.deepEqual(sanitizeForm(JSON.parse(JSON.stringify(standardForm()))), standardForm(), 'JSON round trip');
});

// ---------- intensity and the song state

test('intensity: an instrument plays from its threshold up; 0 means always; settings are clamped', () => {
  assert.ok(passesIntensity(0, 0));
  assert.ok(passesIntensity(0.6, 0.6));
  assert.ok(passesIntensity(0.6, 1));
  assert.ok(!passesIntensity(0.6, 0.59));
  assert.deepEqual([sanitizeIntensity(2), sanitizeIntensity(-1), sanitizeIntensity('x'), sanitizeIntensity(0.3)], [1, 0, 1, 0.3]);
  assert.deepEqual([sanitizeSwing(2), sanitizeSwing(-1), sanitizeSwing(undefined)], [MAX_SWING, 0, 0]);
});

test('SessionState.isSounding combines the form and the intensity; copies are returned; setters are strict', () => {
  const song = new SessionState();
  assert.equal(song.isSounding('bass', 0, 0), true);
  assert.equal(song.isSounding('lead', 0, 0), false, 'the lead is not in the first section');
  assert.equal(song.isSounding('lead', 0.6, 14), true);
  song.setIntensity(0.5);
  assert.equal(song.isSounding('lead', 0.6, 14), false, 'below its threshold');
  assert.equal(song.isSounding('arp', 0.3, 14), true);
  song.setForm({ ...song.form, loop: false });
  assert.equal(song.isSounding('bass', 0, 99), false, 'after the end of a song that does not loop');
  const key = song.key;
  key.root = 'F';
  song.progression.push(1);
  assert.equal(song.key.root, 'C');
  assert.equal(song.progression.length, 4);
  song.setKey({ root: 'E' });
  song.setKey({ scaleType: 'locrian' });
  assert.deepEqual(song.key, { root: 'E', scaleType: 'locrian' });
  // strict setters: a number that is not a number is a TypeError, never a silent jump to a default
  song.setIntensity(0.4);
  assert.throws(() => song.setIntensity(NaN), TypeError);
  assert.throws(() => song.setSwing('x'), TypeError);
  assert.throws(() => song.setBpm(undefined), TypeError);
  assert.throws(() => song.setMasterVolumeDb(NaN), TypeError);
  assert.throws(() => song.setKey({ root: 'H' }), RangeError);
  assert.throws(() => song.setProgression([]), RangeError);
  assert.equal(song.intensity, 0.4, 'a rejected value leaves the state as it was');
  song.setBpm(9999);
  song.setMasterVolumeDb(99);
  song.setSwing(9);
  assert.deepEqual([song.bpm, song.masterVolumeDb, song.swing], [200, 6, MAX_SWING], 'out of range is clamped');
  assert.equal(SessionState.fromSaved({ bpm: 'x', masterVolumeDb: NaN }).bpm, 124, 'fromSaved repairs saved data');
  assert.deepEqual(SessionState.fromSaved(song.toJSON()).toJSON(), song.toJSON(), 'toJSON and fromSaved round-trip');
  assert.equal(SessionState.fromSaved(null).masterVolumeDb, -5, 'unusable saved data gives the defaults');
});

test('link / unlink: resolveContext gives the song\'s key and progression while linked, the instrument\'s own otherwise', () => {
  const song = { key: { root: 'C', scaleType: 'aeolian' }, progression: [0, 5] };
  const own = { key: { root: 'A', scaleType: 'dorian' }, progression: [0, 3, 4] };
  assert.deepEqual(resolveContext({ linked: true, ...own }, song), song);
  assert.deepEqual(resolveContext({ linked: false, ...own }, song), own);
  const copy = resolveContext({ linked: true, ...own }, song);
  copy.progression.push(9);
  assert.equal(song.progression.length, 2, 'the result is a copy');
});

// ---------- evolve and seeds

test('evolvePattern: seeded, in the key, edited bars untouched, probability 0 changes nothing', () => {
  const base = generate({ mode: 'bass', bassPattern: 'eighths', density: 1, seed: 3 });
  const options = { key: { root: 'D', scaleType: 'dorian' }, octave: 0, seed: 7, probability: 1 };
  const a = evolvePattern(base, options);
  assert.equal(json(a), json(evolvePattern(base, options)));
  assert.notEqual(json(a), json(evolvePattern(base, { ...options, seed: 8 })));
  assert.equal(a.bars, base.bars);
  assert.notEqual(json(a), json(base));
  const kept = evolvePattern(base, { ...options, frozen: [true, false, true, false] });
  assert.equal(JSON.stringify(kept.bar(0)), JSON.stringify(base.bar(0)));
  assert.equal(JSON.stringify(kept.bar(2)), JSON.stringify(base.bar(2)));
  assert.notEqual(JSON.stringify(kept.bar(1)), JSON.stringify(base.bar(1)));
  const frozenBars = evolvePattern(base, { ...options, frozen: [false, true, false, true] });
  assert.equal(JSON.stringify(frozenBars.bar(0)), JSON.stringify(evolvePattern(base, options).bar(0)), 'freezing a bar does not change what the other bars get');
  assert.equal(json(evolvePattern(base, { ...options, probability: 0 })), json(base), 'probability 0 is an identical copy');
  assert.equal(evolvePattern(new StepPattern(2), options).bars, 2, 'the length never changes');
});

test('variationSeed and hashUnit: index 0 is the seed itself; other indexes give distinct deterministic values in 0..1', () => {
  assert.equal(variationSeed(77, 0), 77);
  const seeds = new Set([1, 2, 3, 4, 5, 6].map((i) => variationSeed(77, i)));
  assert.equal(seeds.size, 6);
  assert.equal(variationSeed(77, 3), variationSeed(77, 3));
  assert.ok([...seeds].every((s) => Number.isInteger(s) && s >= 1));
  const units = Array.from({ length: 50 }, (_, i) => hashUnit(5, i));
  assert.ok(units.every((u) => u >= 0 && u < 1));
  assert.equal(hashUnit(5, 2), hashUnit(5, 2));
  assert.notEqual(hashUnit(5, 2), hashUnit(6, 2));
  assert.ok(new Set(units).size > 45);
});
