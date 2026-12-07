import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StepPattern } from '../src/domain/step-pattern.js';
import { PatternStore } from '../src/app/pattern-store.js';
import { StepPatternSource } from '../src/sources/step-source.js';
import { StrudelSource } from '../src/sources/strudel-source.js';
import { EvolvingSource } from '../src/sources/evolving-source.js';
import { STRUDEL_EXAMPLES } from '../src/sources/strudel-examples.js';
import {
  parseLooseNote, noteToMini, stepPatternToMini, patternToStrudelCode, progressionToStrudelCode, VARIATIONS,
} from '../src/sources/strudel-notation.js';
import { generatePattern, GENERATOR_KINDS } from '../src/domain/generators.js';
import { generateProgression } from '../src/domain/progression.js';
import { createRng } from '../src/domain/rng.js';

const storeWith = (pattern) => new PatternStore(pattern);

test('strudel notation: loose note parsing and mini spelling', () => {
  assert.equal(parseLooseNote('eb3'), 'D#3');
  assert.equal(parseLooseNote('cs4'), 'C#4');
  assert.equal(parseLooseNote('f'), 'F3');
  assert.equal(parseLooseNote(60), 'C4');
  assert.equal(parseLooseNote('nonsense'), null);
  assert.equal(parseLooseNote(undefined), null);
  assert.equal(parseLooseNote(NaN), null);
  assert.equal(noteToMini('C#3'), 'c#3');
});

test('strudel notation: mini-notation for rests, chords and held notes; titles are one comment line', () => {
  const p = new StepPattern();
  p.add(0, 'C3', { lengthSteps: 2 }).add(2, 'E3').add(2, 'G3').add(5, 'A#3', { lengthSteps: 4 }).add(6, 'C4');
  assert.equal(stepPatternToMini(p), 'c3@2 [e3,g3] ~ ~ a#3 c4 ~ ~ ~ ~ ~ ~ ~ ~ ~');
  assert.match(patternToStrudelCode(p, { title: 'demo' }), /^\/\/ demo\nnote\("/);
  const multiline = patternToStrudelCode(p, { title: 'two\nlines\r\nhere' });
  assert.equal(multiline.split('\n').length, 2);
  assert.match(multiline, /^\/\/ two lines here\n/);
  assert.equal(progressionToStrudelCode([['C3', 'E3'], ['A2', 'C3']]), 'note("<[c3,e3] [a2,c3]>")');
  assert.match(patternToStrudelCode(p, { variationRng: createRng(1) }), /^note\(/);
  assert.equal(patternToStrudelCode(p).includes('.every'), false, 'no variation without a variationRng');
});

test('StepPatternSource reads the store live and returns events inside the arc, across bar lines', () => {
  const p = new StepPattern();
  p.add(0, 'C3').add(4, 'E3', { lengthSteps: 2, velocity: 0.5 }).add(15, 'G3');
  const store = storeWith(p);
  const source = new StepPatternSource(store);
  assert.deepEqual(source.eventsBetween(0, 1 / 16).map((e) => e.note), ['C3']);
  assert.deepEqual(source.eventsBetween(1 / 16, 4 / 16), []);
  const e = source.eventsBetween(4 / 16, 5 / 16)[0];
  assert.deepEqual([e.note, e.start, e.lengthCycles, e.velocity], ['E3', 0.25, 2 / 16, 0.5]);
  const wrapped = source.eventsBetween(15 / 16, 17 / 16);
  assert.deepEqual(wrapped.map((x) => [x.note, x.start]), [['G3', 15 / 16], ['C3', 1]]);
  assert.equal(source.eventsBetween(2, 3).length, 3);
  store.set(new StepPattern());
  assert.deepEqual(source.eventsBetween(0, 1), [], 'a replaced pattern is heard immediately');
  store.edit((pattern) => pattern.add(0, 'A3'));
  assert.deepEqual(source.eventsBetween(0, 1).map((x) => x.note), ['A3'], 'an edit is heard immediately');
});

test('EvolvingSource evolves at the start of every Nth bar, only when enabled, then delegates', () => {
  const queries = [];
  const inner = { eventsBetween: (from, to) => { queries.push([from, to]); return [{ note: 'C3' }]; } };
  let mutations = 0;
  const source = new EvolvingSource(inner, { everyBars: 2, evolve: () => { mutations++; queries.push('mutate'); } });
  const runBars = (count) => { for (let tick = 0; tick < count * 16; tick++) source.eventsBetween(tick / 16, (tick + 1) / 16); };
  runBars(5);
  assert.equal(mutations, 0, 'disabled by default');
  source.enabled = true;
  source.eventsBetween(4, 4 + 1 / 16); // bar 4 after bar 4 was already seen: no repeat
  assert.equal(mutations, 0);
  runBars(8); // bars 0..7 again
  assert.equal(mutations, 3, 'bars 2, 4 and 6 (not bar 0)');
  // the mutation happens before the first query of its bar
  const at = queries.findIndex((q) => q === 'mutate');
  assert.deepEqual(queries[at + 1], [2, 2 + 1 / 16]);
  assert.deepEqual(source.eventsBetween(0, 1 / 16), [{ note: 'C3' }]);
  assert.throws(() => new EvolvingSource(inner, { evolve() {}, everyBars: 0 }), RangeError);
  assert.throws(() => new EvolvingSource(inner, { evolve() {} }), RangeError, 'everyBars has no hidden default');
  assert.throws(() => new EvolvingSource(inner, { everyBars: 2 }), TypeError, 'evolve must be a function');
  assert.throws(() => new EvolvingSource(inner, { evolve: 'nope', everyBars: 2 }), TypeError);
});

test('StrudelSource evaluates real Strudel code into note events', async () => {
  const source = new StrudelSource();
  assert.deepEqual(source.eventsBetween(0, 1), []);
  assert.equal(source.activeCode, '');
  const result = await source.evaluate('note("c3 [e3,g3] ~ <a3 b3>")');
  assert.deepEqual(result, { ok: true });
  const events = source.eventsBetween(0, 2).sort((a, b) => a.start - b.start || a.note.localeCompare(b.note));
  assert.deepEqual(events.map((e) => [e.note, e.start, e.lengthCycles]), [
    ['C3', 0, 0.25], ['E3', 0.25, 0.25], ['G3', 0.25, 0.25], ['A3', 0.75, 0.25],
    ['C3', 1, 0.25], ['E3', 1.25, 0.25], ['G3', 1.25, 0.25], ['B3', 1.75, 0.25],
  ]);
  const perTick = Array.from({ length: 32 }, (_, i) => source.eventsBetween(i / 16, (i + 1) / 16)).flat();
  assert.equal(perTick.length, events.length, 'arcs the size of one tick see each onset exactly once');
});

test('StrudelSource: velocity from gain, scale() via @strudel/tonal, numbers, flats, bad values', async () => {
  const source = new StrudelSource();
  assert.equal((await source.evaluate('note("eb3 60").gain(0.4)')).ok, true);
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => [e.note, e.velocity]), [['D#3', 0.4], ['C4', 0.4]]);
  assert.equal((await source.evaluate('n("0 2 4").scale("C3:minor")')).ok, true);
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['C3', 'D#3', 'G3']);
  assert.equal((await source.evaluate('note("c3 e3").gain("abc")')).ok, true);
  const events = source.eventsBetween(0, 1);
  assert.equal(events.length, 2);
  assert.ok(events.every((e) => e.velocity === 0.8 && Number.isFinite(e.start) && Number.isFinite(e.lengthCycles)), 'a non-numeric gain becomes the default velocity, never NaN');
  assert.equal((await source.evaluate('note("c3").gain(7)')).ok, true);
  assert.equal(source.eventsBetween(0, 1)[0].velocity, 1, 'velocity is clamped');
});

test('StrudelSource keeps the last good pattern when new code is broken', async () => {
  const source = new StrudelSource();
  await source.evaluate('note("c3 e3")');
  const bad = await source.evaluate('note("c3 e3"');
  assert.equal(bad.ok, false);
  assert.ok(bad.error.length > 0);
  assert.equal((await source.evaluate('1 + 1')).ok, false);
  assert.equal((await source.evaluate('thisFunctionDoesNotExist()')).ok, false);
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['C3', 'E3']);
  assert.equal(source.activeCode, 'note("c3 e3")');
});

test('every built-in example and every variation evaluates', async () => {
  const source = new StrudelSource();
  for (const [name, code] of Object.entries(STRUDEL_EXAMPLES)) {
    const r = await source.evaluate(code);
    assert.equal(r.ok, true, `${name}: ${r.error}`);
    assert.ok(source.eventsBetween(0, 4).length > 0, `${name} makes notes`);
  }
  for (const variation of VARIATIONS) {
    const r = await source.evaluate(`note("c3 e3 g3 b3")${variation}`);
    assert.equal(r.ok, true, `${variation}: ${r.error}`);
    source.eventsBetween(0, 8);
  }
});

test('generated Strudel code plays exactly the notes of the step pattern', async () => {
  const source = new StrudelSource();
  const options = { root: 'D', scaleType: 'dorian', lowOctave: 3, octaves: 2, density: 0.7 };
  for (const kind of GENERATOR_KINDS) {
    for (const seed of [1, 2, 3]) {
      const pattern = generatePattern(kind, { ...options, seed });
      const r = await source.evaluate(patternToStrudelCode(pattern));
      assert.equal(r.ok, true, `${kind}/${seed}: ${r.error}`);
      const expected = new StepPatternSource(storeWith(pattern)).eventsBetween(0, 1);
      const actual = source.eventsBetween(0, 1);
      const key = (e) => `${e.start.toFixed(4)}|${e.note}|${e.lengthCycles.toFixed(4)}`;
      assert.deepEqual(actual.map(key).sort(), expected.map(key).sort(), `${kind}/${seed}`);
    }
  }
});

test('generated progression code plays one chord per bar', async () => {
  const source = new StrudelSource();
  const { voicings } = generateProgression({ root: 'A', mode: 'minor', seed: 4 });
  assert.equal((await source.evaluate(progressionToStrudelCode(voicings))).ok, true);
  for (let bar = 0; bar < 4; bar++) {
    assert.deepEqual(source.eventsBetween(bar, bar + 1).map((e) => e.note).sort(), [...voicings[bar]].sort());
  }
});
