import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StepPattern } from '../src/domain/step-pattern.js';
import { PatternStore } from '../src/app/pattern-store.js';
import { StepPatternSource } from '../src/sources/step-source.js';
import { StrudelSource } from '../src/sources/strudel-source.js';
import { SwitchingSource } from '../src/sources/switching-source.js';
import { parseLooseNote, patternToStrudelCode, gainToAccent, ACCENT_GAIN, NORMAL_GAIN } from '../src/sources/strudel-notation.js';
import { STRUDEL_EXAMPLES } from '../src/domain/strudel-examples.js';
import { GatedSource } from '../src/sources/gated-source.js';
import { generatePattern } from '../src/domain/pattern-generation.js';
import { DEFAULT_VELOCITY } from '../src/domain/note-event.js';

const sixteenth = 1 / 16;

test('StepPatternSource reads the store live and returns events inside the arc, across bar lines', () => {
  const store = new PatternStore(new StepPattern().set(0, { on: true, note: 'C2' }).set(4, { on: true, note: 'E2', accent: true }));
  const source = new StepPatternSource({ getPattern: () => store.view });
  assert.deepEqual(source.eventsBetween(0, sixteenth).map((e) => [e.note, e.startCycle]), [['C2', 0]]);
  assert.equal(source.eventsBetween(0.01, 0.3).length, 1, 'only onsets inside [from, to)');
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['C2', 'E2']);
  assert.equal(source.eventsBetween(0, 1)[1].accent, 1);
  assert.equal(source.eventsBetween(0, 1)[0].accent, 0);
  assert.deepEqual(source.eventsBetween(1, 2).map((e) => e.startCycle), [1, 1.25], 'the pattern repeats every bar');
  assert.deepEqual(source.eventsBetween(4 / 16, 5 / 16).map((e) => e.startCycle), [0.25]);
  store.replace(new StepPattern().set(2, { on: true, note: 'G2' }));
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['G2'], 'a replaced pattern is heard immediately');
  store.editStep(0, { on: true, note: 'A2' });
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['A2', 'G2'], 'an edit is heard immediately');
});

test('StepPatternSource: a slid chain is one long gate followed by events flagged slide', () => {
  const p = new StepPattern()
    .set(0, { on: true, note: 'C2', slide: true })
    .set(1, { on: true, note: 'D#2', slide: true })
    .set(2, { on: true, note: 'G2' })
    .set(6, { on: true, note: 'C2', slide: true }); // slides into a rest: no glide
  const events = new StepPatternSource({ getPattern: () => p }).eventsBetween(0, 1);
  assert.deepEqual(events.map((e) => [e.note, e.glideFromPrevious]), [['C2', false], ['D#2', true], ['G2', true], ['C2', false]]);
  assert.ok(Math.abs(events[0].lengthCycles - (2 + 0.6) / 16) < 1e-9, 'the first note holds through the chain');
  assert.ok(Math.abs(events[3].lengthCycles - 0.6 / 16) < 1e-9, 'a lone note has a short gate');
  assert.ok(events[0].startCycle + events[0].lengthCycles > events[2].startCycle, 'the gate is still open when the last note of the chain starts');
  // a chain that wraps over the bar line starts at its first step, not at step 0
  const wrap = new StepPattern().set(15, { on: true, note: 'C2', slide: true }).set(0, { on: true, note: 'E2' });
  const wrapped = new StepPatternSource({ getPattern: () => wrap }).eventsBetween(0, 2);
  assert.deepEqual(wrapped.map((e) => [e.note, e.glideFromPrevious]), [['E2', true], ['C2', false], ['E2', true], ['C2', false]], 'in the very first bar nothing glides in, which the voice plays as a normal note');
  assert.ok(Math.abs(wrapped[1].lengthCycles - 1.6 / 16) < 1e-9, 'the chain from step 15 includes step 0');
});

test('SwitchingSource forwards to the active source and rejects an unknown one', () => {
  let active = 'a';
  const source = new SwitchingSource({ a: { eventsBetween: () => ['from a'] }, b: { eventsBetween: () => ['from b'] } }, { getActive: () => active });
  assert.deepEqual(source.eventsBetween(0, 1), ['from a']);
  active = 'b';
  assert.deepEqual(source.eventsBetween(0, 1), ['from b']);
  active = 'c';
  assert.throws(() => source.eventsBetween(0, 1), RangeError);
});

test('StrudelSource evaluates real Strudel code into note events with accent from gain', async () => {
  const source = new StrudelSource();
  assert.deepEqual(source.eventsBetween(0, 1), []);
  const result = await source.evaluate('note("c2 ~ [e2 g2] c3").gain("1 ~ [.7 .7] 1")');
  assert.deepEqual(result, { ok: true });
  const events = source.eventsBetween(0, 1).sort((a, b) => a.startCycle - b.startCycle);
  assert.deepEqual(events.map((e) => e.note), ['C2', 'E2', 'G2', 'C3']);
  assert.deepEqual(events.map((e) => e.accent > 0.5), [true, false, false, true]);
  assert.ok(events.every((e) => e.glideFromPrevious === false && e.velocity > 0));
  assert.equal(events[0].startCycle, 0);
  assert.equal(source.eventsBetween(1, 1 + 1 / 8).length, 1, 'cycles repeat');
});

test('StrudelSource: gain maps to accent, bad values are defaulted, scale() works', async () => {
  const source = new StrudelSource();
  assert.equal((await source.evaluate('note("c3")')).ok, true);
  assert.equal(source.eventsBetween(0, 1)[0].accent, 0, 'no gain: no accent');
  assert.equal((await source.evaluate('note("c3").gain(.7)')).ok, true);
  assert.equal(source.eventsBetween(0, 1)[0].accent, 0, 'the normal gain is not accented');
  assert.equal((await source.evaluate('note("c3").gain(.85)')).ok, true);
  assert.ok(Math.abs(source.eventsBetween(0, 1)[0].accent - 0.5) < 1e-9, 'in between is a partial accent');
  assert.equal((await source.evaluate('note("c3").gain(7)')).ok, true);
  assert.equal(source.eventsBetween(0, 1)[0].accent, 1, 'accent is clamped');
  assert.equal((await source.evaluate('note("c3").gain("abc")')).ok, true);
  assert.equal(source.eventsBetween(0, 1)[0].accent, 0, 'a non-numeric gain does not reach the engine as NaN');
  assert.equal((await source.evaluate('n("0 2 4").scale("C3:minor")')).ok, true);
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['C3', 'D#3', 'G3']);
  assert.equal((await source.evaluate('note("eb3 60")')).ok, true);
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['D#3', 'C4']);
});

test('StrudelSource keeps the last good pattern when new code is broken', async () => {
  const source = new StrudelSource();
  await source.evaluate('note("c3 e3")');
  const bad = await source.evaluate('note("c3 e3"');
  assert.equal(bad.ok, false);
  assert.equal(typeof bad.error, 'string');
  assert.equal(source.eventsBetween(0, 1).length, 2);
  assert.equal((await source.evaluate('1 + 1')).ok, false);
  assert.equal((await source.evaluate('thisFunctionDoesNotExist()')).ok, false);
});

test('every built-in example evaluates and plays notes', async () => {
  for (const [name, code] of Object.entries(STRUDEL_EXAMPLES)) {
    const source = new StrudelSource();
    const r = await source.evaluate(code);
    assert.equal(r.ok, true, `${name}: ${r.error}`);
    let total = 0;
    for (let cycle = 0; cycle < 4; cycle++) total += source.eventsBetween(cycle, cycle + 1).length;
    assert.ok(total > 0, name);
  }
});

test('parseLooseNote reads Strudel spellings', () => {
  assert.equal(parseLooseNote('eb3'), 'D#3');
  assert.equal(parseLooseNote('cs2'), 'C#2');
  assert.equal(parseLooseNote('f'), 'F3');
  assert.equal(parseLooseNote(60), 'C4');
  assert.equal(parseLooseNote('x'), null);
  assert.equal(parseLooseNote(NaN), null);
});

test('generated Strudel code plays exactly the notes and accents of the step pattern, one Strudel cycle per bar', async () => {
  const key = { root: 'C', scaleType: 'aeolian' };
  for (const [seed, progression] of [[1, [0]], [2, [0, 5]], [3, [0, 5, 2, 6]], [4, [3, 3, 4]]]) {
    const { pattern } = generatePattern({ key, progression, options: { seed, mode: 'phrase', density: 0.7, accentProbability: 0.4 } });
    const code = patternToStrudelCode(pattern, { title: `seed\n${seed}` });
    assert.match(code, /^\/\/ seed \d\n(note|cat)\(/, 'a title is a one-line comment');
    const source = new StrudelSource();
    const r = await source.evaluate(code);
    assert.equal(r.ok, true, r.error);
    const heard = source.eventsBetween(0, pattern.bars).sort((a, b) => a.startCycle - b.startCycle);
    const expected = Array.from({ length: pattern.length }, (_, i) => ({ ...pattern.step(i), i })).filter((s) => s.on);
    assert.deepEqual(heard.map((e) => [e.note, Math.round(e.startCycle * 16)]), expected.map((s) => [s.note, s.i]));
    assert.deepEqual(heard.map((e) => e.accent > 0.5), expected.map((s) => s.accent));
  }
});

test('StepPatternSource plays a multi-bar pattern bar by bar and repeats it as a whole', () => {
  const p = new StepPattern(2).set(0, { on: true, note: 'C2' }).set(16, { on: true, note: 'G2' });
  const source = new StepPatternSource({ getPattern: () => p });
  assert.deepEqual(source.eventsBetween(0, 1).map((e) => e.note), ['C2']);
  assert.deepEqual(source.eventsBetween(1, 2).map((e) => e.note), ['G2']);
  assert.deepEqual(source.eventsBetween(2, 3).map((e) => e.note), ['C2'], 'after two bars it starts over');
  assert.deepEqual(source.eventsBetween(5, 6).map((e) => e.note), ['G2']);
});

test('StepPatternSource: a held note lasts its length but ends where the next note starts; a slid chain through held notes', () => {
  const p = new StepPattern().set(0, { on: true, note: 'C2', lengthSteps: 8 }).set(4, { on: true, note: 'E2' }).set(8, { on: true, note: 'G2', lengthSteps: 3, slide: true }).set(11, { on: true, note: 'A2' });
  const events = new StepPatternSource({ getPattern: () => p }).eventsBetween(0, 1);
  assert.deepEqual(events.map((e) => [e.note, e.glideFromPrevious]), [['C2', false], ['E2', false], ['G2', false], ['A2', true]]);
  assert.ok(Math.abs(events[0].lengthCycles - 3.9 / 16) < 1e-9, 'cut off by the note at step 4 (4 steps, a little gap)');
  assert.ok(Math.abs(events[2].lengthCycles - (3 + 0.6) / 16) < 1e-9, 'the chain holds through the three steps of the first note and the gate of the last');
});

test('StepPatternSource: humanize lowers velocities repeatably, 0 leaves them alone', () => {
  const p = new StepPattern();
  for (let i = 0; i < 16; i++) p.set(i, { on: true });
  const plain = new StepPatternSource({ getPattern: () => p }).eventsBetween(0, 1);
  assert.ok(plain.every((e) => e.velocity === DEFAULT_VELOCITY));
  const human = (seed) => new StepPatternSource({ getPattern: () => p, getHumanize: () => ({ humanize: 1, seed }) }).eventsBetween(0, 1).map((e) => e.velocity);
  const a = human(5);
  assert.deepEqual(a, human(5), 'same seed, same velocities');
  assert.notDeepEqual(a, human(6));
  assert.ok(a.every((v) => v <= DEFAULT_VELOCITY && v >= DEFAULT_VELOCITY * 0.6 - 1e-9), 'at most 40% quieter');
  assert.ok(new Set(a).size > 8, 'the notes differ');
});

test('GatedSource judges each event by the bar its onset is in, and still queries the wrapped source (so it keeps its rhythm)', () => {
  let queries = 0;
  const events = [0, 1 / 16, 1, 1 + 1 / 16, 2.5].map((startCycle) => ({ note: 'C2', startCycle }));
  const inner = { eventsBetween: (from, to) => { queries++; return events.filter((e) => e.startCycle >= from && e.startCycle < to); } };
  const asked = [];
  const source = new GatedSource(inner, { isActive: (bar) => { asked.push(bar); return bar % 2 === 0; } });
  assert.deepEqual(source.eventsBetween(0, 1 / 16).map((e) => e.startCycle), [0]);
  assert.deepEqual(source.eventsBetween(1, 1 + 1 / 16), []);
  assert.deepEqual(source.eventsBetween(2.5, 2.6).map((e) => e.startCycle), [2.5]);
  assert.equal(queries, 3);
  // a query that spans a bar line is gated per event, not by the bar it starts in
  assert.deepEqual(source.eventsBetween(0.5, 3).map((e) => e.startCycle), [2.5], 'bar 1 is silent, bar 2 plays');
  asked.length = 0;
  source.eventsBetween(0, 3);
  assert.deepEqual(asked, [0, 1, 2], 'one question per bar that has events, not per event');
});

test('gainToAccent is the inverse of the gains the step pattern is written with', () => {
  assert.equal(gainToAccent(ACCENT_GAIN), 1);
  assert.equal(gainToAccent(NORMAL_GAIN), 0);
  assert.ok(Math.abs(gainToAccent((ACCENT_GAIN + NORMAL_GAIN) / 2) - 0.5) < 1e-9);
});

test('sources are pure queries: asking twice, or out of order, gives the same events and changes nothing', async () => {
  const p = new StepPattern(2).set(0, { on: true, note: 'C2' }).set(20, { on: true, note: 'G2' });
  const before = JSON.stringify(p.toJSON());
  const steps = new StepPatternSource({ getPattern: () => p });
  const strudel = new StrudelSource();
  await strudel.evaluate('note("c2 e2 g2 c3")');
  const gated = new GatedSource(steps, { isActive: () => true });
  const switching = new SwitchingSource({ steps: gated, strudel }, { getActive: () => 'steps' });
  for (const source of [steps, strudel, gated, switching]) {
    const first = source.eventsBetween(1, 2);
    source.eventsBetween(0, 1); // an earlier window afterwards...
    source.eventsBetween(7, 9);
    assert.deepEqual(source.eventsBetween(1, 2), first, 'the same window always gives the same events');
  }
  assert.equal(JSON.stringify(p.toJSON()), before, 'the pattern is untouched');
});

test('the decorators and the step source reject a missing callback', () => {
  assert.throws(() => new GatedSource({ eventsBetween: () => [] }, {}), TypeError);
  assert.throws(() => new SwitchingSource({}, {}), TypeError);
  assert.throws(() => new StepPatternSource({}), TypeError);
});
