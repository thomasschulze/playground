import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SynthEngine } from '../src/audio/synth-engine.js';
import { Player, toPlayableNotes, STEP_NOTATION } from '../src/audio/player.js';
import { cycleSeconds, MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { defaultParams } from '../src/domain/synth-params.js';

/** Records every node the engine creates so tests can inspect the graph without Web Audio. */
function createFakeTone() {
  const nodes = [];
  const destination = { name: 'destination' };
  class FakeNode {
    constructor(...args) { this.args = args; this.setCalls = []; this.calls = []; this.disposed = false; nodes.push(this); }
    set(options) { this.setCalls.push(options); return this; }
    chain(...rest) { this.chained = rest; return this; }
    start() { this.startCalls = (this.startCalls ?? 0) + 1; return this; }
    dispose() { this.disposed = true; return this; }
  }
  const named = (name, extra = {}) => class extends FakeNode {
    constructor(...args) { super(...args); this.kind = name; Object.assign(this, extra); }
  };
  class PolySynth extends FakeNode {
    constructor(...args) { super(...args); this.kind = 'PolySynth'; }
    triggerAttackRelease(...a) { this.calls.push(['attackRelease', ...a]); }
    triggerAttack(...a) { this.calls.push(['attack', ...a]); }
    triggerRelease(...a) { this.calls.push(['release', ...a]); }
    releaseAll() { this.calls.push(['releaseAll']); }
  }
  class Reverb extends FakeNode {
    constructor(...args) { super(...args); this.kind = 'Reverb'; this.ready = Promise.resolve(); }
  }
  const transport = {
    bpm: { value: 120 }, scheduled: [], started: false, cleared: [], stopped: 0,
    scheduleRepeat(callback, interval) { this.scheduled.push({ callback, interval }); return this.scheduled.length; },
    start() { this.started = true; }, stop() { this.stopped++; this.started = false; }, clear(id) { this.cleared.push(id); },
  };
  const draws = [];
  return {
    nodes, transport, draws, destination, startCalls: 0,
    PolySynth, MonoSynth: class MonoSynth {}, Reverb,
    Vibrato: named('Vibrato'), WaveShaper: named('WaveShaper'), Distortion: named('Distortion'), Chorus: named('Chorus'),
    FeedbackDelay: named('FeedbackDelay'), Volume: named('Volume'), Limiter: named('Limiter'),
    getDestination: () => destination,
    getTransport: () => transport,
    getDraw: () => ({ schedule: (fn, time) => { draws.push(time); fn(); } }),
    async start() { this.startCalls++; },
  };
}

const find = (tone, kind) => tone.nodes.find((n) => n.kind === kind);

test('SynthEngine builds poly synth -> effects -> limiter -> destination', () => {
  const tone = createFakeTone();
  const engine = new SynthEngine(tone, defaultParams());
  const poly = find(tone, 'PolySynth');
  assert.equal(poly.args[0], tone.MonoSynth);
  assert.deepEqual(poly.chained.map((n) => n.kind ?? n.name), ['Vibrato', 'Distortion', 'Chorus', 'FeedbackDelay', 'Reverb', 'Volume', 'Limiter', 'WaveShaper', 'destination']);
  assert.equal(poly.args[1].oscillator.type, 'sawtooth');
  assert.equal(find(tone, 'Volume').args[0], defaultParams().volume);
  assert.ok(engine.ready instanceof Promise);
});

test('SynthEngine.applyParams only touches the parts that changed', () => {
  const tone = createFakeTone();
  const engine = new SynthEngine(tone, defaultParams());
  const poly = find(tone, 'PolySynth');
  engine.applyParams({});
  engine.applyParams(defaultParams());
  assert.equal(tone.nodes.flatMap((n) => n.setCalls).length, 0);

  engine.applyParams({ cutoff: 400, unison: 3 });
  assert.equal(poly.setCalls.length, 1);
  assert.equal(poly.setCalls[0].filterEnvelope.baseFrequency, 400);
  assert.equal(poly.setCalls[0].oscillator.type, 'fatsawtooth');
  assert.equal(tone.nodes.filter((n) => n !== poly).flatMap((n) => n.setCalls).length, 0);

  engine.applyParams({ reverbMix: 0.6 });
  assert.deepEqual(find(tone, 'Reverb').setCalls, [{ decay: 2.5, wet: 0.6 }]);
  assert.equal(poly.setCalls.length, 1);

  engine.applyParams({ volume: -20, cutoff: 1e9 });
  assert.deepEqual(find(tone, 'Volume').setCalls, [{ volume: -20 }]);
  assert.equal(engine.params.cutoff, 18000);
});

test('SynthEngine forwards notes and disposes everything', () => {
  const tone = createFakeTone();
  const engine = new SynthEngine(tone);
  const poly = find(tone, 'PolySynth');
  assert.equal(find(tone, 'Chorus').startCalls, undefined, 'LFO waits for the first note');
  engine.playNote({ note: 'C4', duration: 0.5, time: 12.5, velocity: 0.7 });
  engine.noteOn('E4', { velocity: 0.9 });
  assert.equal(find(tone, 'Chorus').startCalls, 1, 'LFO started exactly once');
  engine.noteOff('E4');
  engine.releaseAll();
  assert.deepEqual(poly.calls, [
    ['attackRelease', 'C4', 0.5, 12.5, 0.7],
    ['attack', 'E4', undefined, 0.9],
    ['release', 'E4'],
    ['releaseAll'],
  ]);
  poly.calls.length = 0;
  engine.playNote({ note: 'D4', duration: 0.1 });
  engine.noteOn('F4');
  assert.deepEqual(poly.calls, [['attackRelease', 'D4', 0.1, undefined, 0.8], ['attack', 'F4', undefined, 0.8]], 'time defaults to now, velocity to 0.8');
  engine.dispose();
  assert.ok(tone.nodes.every((n) => n.disposed));
});

test('toPlayableNotes converts cycles to seconds', () => {
  assert.equal(cycleSeconds(120), 2);
  const [t] = toPlayableNotes([{ note: 'C3', start: 0.0625 + 1 / 64, lengthCycles: 0.125, velocity: 0.5 }], { tickTime: 10, tickStartCycle: 0.0625, bpm: 120, gate: 0.5 });
  assert.equal(t.note, 'C3');
  assert.ok(Math.abs(t.time - (10 + 2 / 64)) < 1e-9);
  assert.ok(Math.abs(t.duration - 0.125) < 1e-9);
  assert.equal(t.velocity, 0.5);
});

function setupPlayer(hooks = {}) {
  const tone = createFakeTone();
  const triggered = [];
  const engine = { playNote: (note) => triggered.push(note), releaseAll: () => triggered.push('releaseAll') };
  const player = new Player(tone, engine, hooks);
  return { tone, triggered, player };
}

test('Player: start requires audio start, schedules one tick per 16th, stop clears', async () => {
  const { tone, player, triggered } = setupPlayer();
  assert.equal(player.isPlaying, false);
  await player.start();
  await player.start(); // idempotent
  assert.equal(tone.startCalls, 1);
  assert.equal(tone.transport.scheduled.length, 1);
  assert.equal(tone.transport.scheduled[0].interval, STEP_NOTATION);
  assert.ok(tone.transport.started && player.isPlaying);
  player.stop();
  assert.deepEqual(tone.transport.cleared, [1]);
  assert.equal(tone.transport.stopped, 1);
  assert.equal(triggered.at(-1), 'releaseAll');
  player.stop();
  assert.equal(tone.transport.stopped, 1);
});

test('Player ticks query sources slice by slice and schedule notes', async () => {
  const calls = [];
  const source = {
    eventsBetween: (from, to) => {
      calls.push([from, to]);
      return from === 0 ? [{ note: 'C3', start: 0, lengthCycles: 1 / 16, velocity: 0.6 }] : [];
    },
  };
  const steps = [];
  const { tone, player, triggered } = setupPlayer({ onStep: (position) => steps.push(position) });
  player.addSource('a', source);
  player.setBpm(120);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(1.0); tick(1.125);
  assert.deepEqual(calls, [[0, 1 / 16], [1 / 16, 2 / 16]]);
  assert.equal(triggered.length, 1);
  const { note, duration, time, velocity } = triggered[0];
  assert.equal(note, 'C3'); assert.equal(time, 1.0); assert.equal(velocity, 0.6);
  assert.ok(Math.abs(duration - 0.125 * 0.95) < 1e-9);
  assert.deepEqual(steps, [{ step: 0, bar: 0 }, { step: 1, bar: 0 }]);
  for (let i = 0; i < 16; i++) tick(2 + i);
  assert.deepEqual(steps.at(-1), { step: 1, bar: 1 });
});

test('Player: disabled sources are silent, tempo changes are live and clamped, failing sources are isolated', async () => {
  const errors = [];
  const { tone, player, triggered } = setupPlayer({ onSourceError: (id, e) => errors.push([id, e.message]) });
  const ok = { eventsBetween: () => [{ note: 'E3', start: 0, lengthCycles: 0.0625, velocity: 1 }] };
  const broken = { eventsBetween: () => { throw new Error('boom'); } };
  player.addSource('ok', ok, false);
  player.addSource('broken', broken, true);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(0);
  assert.equal(triggered.length, 0);
  assert.deepEqual(errors, [['broken', 'boom']]);
  player.setSourceEnabled('ok', true);
  assert.equal(player.isSourceEnabled('ok'), true);
  tick(0.1);
  assert.equal(triggered.length, 1);
  player.setBpm(90);
  assert.equal(tone.transport.bpm.value, 90);
  player.setBpm(9999); assert.equal(player.bpm, MAX_BPM);
  player.setBpm(1); assert.equal(player.bpm, MIN_BPM);
  assert.throws(() => player.setBpm('nonsense'), TypeError);
  assert.equal(player.bpm, MIN_BPM, 'a rejected tempo leaves the old one in place');
});

test('Player: duplicate and unknown source ids are programmer errors; onStep never fires after stop', async () => {
  const steps = [];
  const { tone, player } = setupPlayer({ onStep: (p) => steps.push(p) });
  player.addSource('a', { eventsBetween: () => [] });
  assert.throws(() => player.addSource('a', { eventsBetween: () => [] }), /already registered/);
  assert.throws(() => player.setSourceEnabled('missing', true), RangeError);
  assert.throws(() => player.isSourceEnabled('missing'), RangeError);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(0);
  player.stop();
  const before = steps.length;
  tick(1); // a late draw callback after stop must not move the playhead
  assert.equal(steps.length, before);
});

test('Player: an engine failure is reported as an engine error, never as a source error under the wrong id', async () => {
  const sourceErrors = [];
  const engineErrors = [];
  const tone = createFakeTone();
  const engine = { playNote: () => { throw new Error('engine down'); }, releaseAll() {} };
  const player = new Player(tone, engine, {
    onSourceError: (id, e) => sourceErrors.push([id, e.message]),
    onEngineError: (e) => engineErrors.push(e.message),
  });
  player.addSource('a', { eventsBetween: () => [{ note: 'C3', start: 0, lengthCycles: 0.0625, velocity: 1 }] });
  player.addSource('b', { eventsBetween: () => [{ note: 'E3', start: 0, lengthCycles: 0.0625, velocity: 1 }] });
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(0);
  assert.deepEqual(sourceErrors, []);
  assert.deepEqual(engineErrors, ['engine down'], 'one report even though two sources hit the failure');
  assert.equal(tone.transport.stopped, 0, 'the transport keeps running');
});

test('Player: a persistent failure is reported once and again only after it recovered', async () => {
  const sourceErrors = [];
  const engineErrors = [];
  const tone = createFakeTone();
  let engineBroken = true;
  const engine = { playNote: () => { if (engineBroken) throw new Error('engine down'); }, releaseAll() {} };
  let sourceBroken = true;
  const player = new Player(tone, engine, {
    onSourceError: (id, e) => sourceErrors.push(id),
    onEngineError: (e) => engineErrors.push(e.message),
  });
  player.addSource('flaky', { eventsBetween: () => { if (sourceBroken) throw new Error('boom'); return [{ note: 'C3', start: 0, lengthCycles: 0.0625, velocity: 1 }]; } });
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  for (let i = 0; i < 20; i++) tick(i);
  assert.deepEqual(sourceErrors, ['flaky'], '20 failing ticks, one report');
  sourceBroken = false;
  for (let i = 0; i < 20; i++) tick(i);
  assert.deepEqual(engineErrors, ['engine down'], '20 failing plays, one report');
  assert.deepEqual(sourceErrors, ['flaky'], 'a recovered source stays quiet');
  engineBroken = false;
  tick(100); // works again
  sourceBroken = true;
  tick(101);
  assert.deepEqual(sourceErrors, ['flaky', 'flaky'], 'a new failure after recovery is reported again');
  sourceBroken = false;
  engineBroken = true;
  tick(102);
  assert.deepEqual(engineErrors, ['engine down', 'engine down']);
});

test('Player: start() called twice while audio is still starting schedules only once', async () => {
  const tone = createFakeTone();
  let resume;
  tone.start = function start() { this.startCalls++; return new Promise((resolve) => { resume = resolve; }); };
  const player = new Player(tone, { playNote() {}, releaseAll() {} });
  const first = player.start();
  const second = player.start(); // a second click while the audio context is resuming
  assert.equal(tone.startCalls, 1, 'Tone.start() is called once');
  assert.equal(player.isPlaying, false, 'not playing until audio is running');
  resume();
  await Promise.all([first, second]);
  assert.equal(tone.transport.scheduled.length, 1);
  assert.ok(player.isPlaying);
});

test('Player: a failed Tone.start() rejects, leaves the player stopped and allows a retry', async () => {
  const tone = createFakeTone();
  let fail = true;
  tone.start = async function start() { this.startCalls++; if (fail) throw new Error('blocked by browser'); };
  const player = new Player(tone, { playNote() {}, releaseAll() {} });
  await assert.rejects(player.start(), /blocked by browser/);
  assert.equal(player.isPlaying, false);
  assert.equal(tone.transport.scheduled.length, 0);
  fail = false;
  await player.start();
  assert.ok(player.isPlaying);
});

test('Player.dispose stops playback, clears the transport event and refuses to start again', async () => {
  const tone = createFakeTone();
  const released = [];
  const player = new Player(tone, { playNote() {}, releaseAll: () => released.push(1) });
  await player.start();
  player.dispose();
  assert.equal(player.isPlaying, false);
  assert.deepEqual(tone.transport.cleared, [1]);
  assert.equal(released.length, 1);
  await player.start();
  assert.equal(tone.transport.scheduled.length, 1, 'no new event after dispose');
});

test('Player.dispose while a start is pending never begins playing', async () => {
  const tone = createFakeTone();
  let resume;
  tone.start = () => new Promise((resolve) => { resume = resolve; });
  const player = new Player(tone, { playNote() {}, releaseAll() {} });
  const pending = player.start();
  player.dispose();
  resume();
  await pending;
  assert.equal(player.isPlaying, false);
  assert.equal(tone.transport.scheduled.length, 0);
});

test('Player.addSource rejects a duplicate id with RangeError', () => {
  const player = new Player(createFakeTone(), { playNote() {}, releaseAll() {} });
  player.addSource('a', { eventsBetween: () => [] });
  assert.throws(() => player.addSource('a', { eventsBetween: () => [] }), RangeError);
});
