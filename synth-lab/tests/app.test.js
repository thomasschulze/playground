import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PatternStore } from '../src/app/pattern-store.js';
import { createEmitter } from '../src/app/emitter.js';
import { hydrateSession, serializeSession, SessionStore } from '../src/app/session-store.js';
import { AppController } from '../src/app/app-controller.js';
import { EvolvePolicy, EVOLVE_EVERY_BARS } from '../src/app/evolve-policy.js';
import { createLocalStore } from '../src/infra/local-store.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { defaultParams, sanitizeParams } from '../src/domain/synth-params.js';
import { presetParams, DEFAULT_PRESET } from '../src/domain/presets.js';
import { DEFAULT_GENERATOR_OPTIONS, generatorPool } from '../src/domain/generators.js';
import { SOURCE_IDS, SOURCE_ID_LIST } from '../src/domain/source-ids.js';
import { MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { STRUDEL_EXAMPLES } from '../src/sources/strudel-examples.js';

test('emitter: subscribe, emit, unsubscribe', () => {
  const emitter = createEmitter();
  const seen = [];
  const off = emitter.subscribe((x) => seen.push(x));
  emitter.emit(1);
  off();
  emitter.emit(2);
  assert.deepEqual(seen, [1]);
});

test('emitter: one throwing listener does not starve the others, and its error is not lost', () => {
  const emitter = createEmitter();
  const seen = [];
  emitter.subscribe(() => { throw new Error('first listener broke'); });
  emitter.subscribe((x) => seen.push(x));
  assert.throws(() => emitter.emit(7), /first listener broke/);
  assert.deepEqual(seen, [7]);
});

test('PatternStore: set and edit notify, get returns the live pattern', () => {
  const store = new PatternStore();
  const heard = [];
  const off = store.subscribe((pattern) => heard.push(pattern));
  const original = store.get();
  store.edit((p) => p.add(0, 'C3'));
  assert.equal(store.get(), original);
  assert.ok(original.has(0, 'C3'));
  const replacement = new StepPattern().add(1, 'E3');
  store.set(replacement);
  assert.equal(store.get(), replacement);
  assert.deepEqual(heard, [original, replacement]);
  off();
  store.edit((p) => p.clear());
  assert.equal(heard.length, 2);
});

test('hydrateSession: complete defaults from nothing, garbage, or partial data', () => {
  const seeded = { randomSeed: () => 1234 };
  for (const saved of [null, undefined, 'garbage', 42, {}, { params: 'no', pattern: 'no', bpm: 'fast', enabled: 7, generator: 5 }]) {
    const s = hydrateSession(saved, seeded);
    assert.deepEqual(s.params, presetParams(DEFAULT_PRESET));
    assert.equal(s.presetName, DEFAULT_PRESET);
    assert.equal(s.bpm, 110);
    assert.deepEqual(s.enabled, { [SOURCE_IDS.SEQUENCER]: true, [SOURCE_IDS.STRUDEL]: false });
    assert.equal(s.evolve, false);
    assert.equal(s.code, STRUDEL_EXAMPLES.Chords);
    assert.ok(s.pattern instanceof StepPattern && !s.pattern.isEmpty());
    assert.equal(s.generator.root, DEFAULT_GENERATOR_OPTIONS.root);
  }
  assert.equal(hydrateSession(null, seeded).generator.seed, 1234);
});

test('hydrateSession sanitises every field of saved data and round-trips through serializeSession', () => {
  const saved = {
    params: { cutoff: 1e9, oscType: 'noise' }, presetName: 'Not a preset', bpm: 9999,
    enabled: { sequencer: false, strudel: 'yes' }, evolve: true, code: 'note("c3")',
    generator: { root: 'D', density: 5, seed: 99 },
    pattern: [[{ note: 'C3', length: 2 }, { note: 'junk' }]],
  };
  const s = hydrateSession(saved);
  assert.equal(s.params.cutoff, 18000);
  assert.equal(s.params.oscType, 'sawtooth');
  assert.equal(s.presetName, undefined);
  assert.equal(s.bpm, MAX_BPM);
  assert.deepEqual(s.enabled, { sequencer: false, strudel: false });
  assert.equal(s.evolve, true);
  assert.equal(s.code, 'note("c3")');
  assert.deepEqual([s.generator.root, s.generator.density, s.generator.seed], ['D', 1, 99]);
  assert.deepEqual(s.pattern.notesAt(0), [{ note: 'C3', velocity: 0.8, lengthSteps: 2 }]);
  assert.equal(hydrateSession({ params: {}, bpm: 1 }).bpm, MIN_BPM);
  const again = hydrateSession(JSON.parse(JSON.stringify(serializeSession(s))));
  assert.deepEqual(serializeSession(again), serializeSession(s));
  assert.equal(hydrateSession({ params: presetParams('Acid'), presetName: 'Acid' }).presetName, 'Acid');
});

test('SessionStore: load hydrates from storage; saves are debounced and write the newest snapshot', () => {
  const written = [];
  const storage = { load: () => ({ bpm: 90 }), save: (d) => written.push(d) };
  const timers = [];
  const store = new SessionStore({
    storage, delayMs: 300,
    // plain functions that must not receive the store as `this`: browsers reject `setTimeout` called as a method
    schedule: function schedule(fn, ms) { assert.equal(this, undefined); timers.push({ fn, ms, cancelled: false }); return timers.length - 1; },
    cancel: function cancel(id) { assert.equal(this, undefined); if (id !== null && timers[id]) timers[id].cancelled = true; },
  });
  assert.equal(store.load().bpm, 90);
  let latest = hydrateSession(null);
  store.scheduleSave(() => latest);
  latest = { ...latest, bpm: 100 };
  store.scheduleSave(() => latest);
  latest = { ...latest, bpm: 120 };
  store.scheduleSave(() => latest);
  assert.deepEqual(timers.map((t) => t.cancelled), [true, true, false]);
  assert.ok(timers.every((t) => t.ms === 300));
  timers.filter((t) => !t.cancelled).forEach((t) => t.fn());
  assert.equal(written.length, 1);
  assert.equal(written[0].bpm, 120);
  assert.ok(Array.isArray(written[0].pattern), 'the pattern is serialised');
});

test('SessionStore with the default timers saves once after the delay', async () => {
  const written = [];
  const store = new SessionStore({ storage: { load: () => null, save: (d) => written.push(d) }, delayMs: 5 });
  const snapshot = hydrateSession(null);
  store.scheduleSave(() => snapshot);
  store.scheduleSave(() => snapshot);
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(written.length, 1);
});

test('createLocalStore survives storage that cannot even be reached', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
  try {
    const store = createLocalStore(); // default backend: the getter throws when it is read
    assert.equal(store.load(), null);
    store.save({ a: 1 });
    assert.equal(store.load(), null, 'nothing is kept without storage');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
  assert.equal(createLocalStore('k', null).load(), null, 'no backend and no localStorage: still a no-op store');
});

test('createLocalStore survives broken storage', () => {
  const backend = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } };
  const store = createLocalStore('k', backend);
  assert.equal(store.load(), null);
  store.save({ a: 1 });
  assert.deepEqual(store.load(), { a: 1 });
  backend.data.k = '{not json';
  assert.equal(store.load(), null);
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  assert.equal(createLocalStore('k', throwing).load(), null);
  createLocalStore('k', throwing).save({ a: 1 });
});

/** A deterministic stand-in for randomSeed() that does not repeat itself. */
const stepping = () => { let i = 0; return () => i++ * 7919 + 13; };

function setupController(overrides = {}) {
  const calls = [];
  const sources = { [SOURCE_IDS.SEQUENCER]: true, [SOURCE_IDS.STRUDEL]: false };
  const player = {
    isPlaying: false, bpm: 110,
    async start() { this.isPlaying = true; calls.push('start'); },
    stop() { this.isPlaying = false; calls.push('stop'); },
    setBpm(bpm) { this.bpm = bpm; },
    setSourceEnabled(id, enabled) { sources[id] = enabled; },
    isSourceEnabled: (id) => sources[id],
  };
  const engine = {
    params: defaultParams(), applied: [], played: [],
    applyParams(p) { this.applied.push(p); this.params = sanitizeParams(p); },
    playNote(n) { this.played.push(n); },
  };
  const patternStore = new PatternStore(new StepPattern().add(0, 'C3').add(4, 'E3').add(8, 'G3'));
  const evolving = { enabled: false };
  const evolvePolicy = new EvolvePolicy({ patternStore, key: { ...DEFAULT_GENERATOR_OPTIONS, seed: 5 }, randomSeed: stepping() });
  const saves = [];
  const session = { scheduleSave: (getSnapshot) => saves.push(getSnapshot) };
  const initial = { ...hydrateSession(null, { randomSeed: () => 5 }), generator: { ...DEFAULT_GENERATOR_OPTIONS, seed: 5 } };
  const controller = new AppController({
    player, engine, patternStore, evolving, evolvePolicy, session, initial,
    ensureAudio: async () => calls.push('ensureAudio'), ...overrides,
  });
  const events = [];
  controller.subscribe((e) => events.push(e));
  return { controller, player, engine, patternStore, evolving, evolvePolicy, saves, events, calls, sources };
}

test('AppController: togglePlay starts and stops and tells listeners', async () => {
  const { controller, events, player } = setupController();
  await controller.togglePlay();
  assert.ok(player.isPlaying);
  await controller.togglePlay();
  assert.ok(!player.isPlaying);
  assert.deepEqual(events, [{ type: 'playing', playing: true }, { type: 'playing', playing: false }]);
});

test('AppController: settings go to their owners and are persisted', () => {
  const { controller, player, engine, evolving, saves, events, sources } = setupController();
  controller.setBpm(140);
  controller.setSourceEnabled(SOURCE_IDS.STRUDEL, true);
  controller.setEvolve(true);
  controller.setSynthParams({ ...defaultParams(), cutoff: 400 }, undefined);
  controller.noteCodeEdited('note("c3")');
  controller.setGeneratorOptions({ root: 'D', scaleType: 'dorian' });
  assert.equal(player.bpm, 140);
  assert.equal(sources.strudel, true);
  assert.equal(evolving.enabled, true);
  assert.equal(engine.applied.length, 1);
  assert.deepEqual(events.map((e) => e.type), ['sourceEnabled', 'generatorOptions']);
  assert.equal(events[1].options.root, 'D');
  assert.equal(saves.length, 6, 'every change schedules a save');
  const snapshot = saves.at(-1)();
  assert.equal(snapshot.bpm, 140);
  assert.equal(snapshot.params.cutoff, 400);
  assert.deepEqual(snapshot.enabled, { sequencer: true, strudel: true });
  assert.equal(snapshot.evolve, true);
  assert.equal(snapshot.code, 'note("c3")');
  assert.equal(snapshot.generator.root, 'D');
  assert.ok(snapshot.pattern instanceof StepPattern);
  assert.deepEqual(hydrateSession(JSON.parse(JSON.stringify(serializeSession(snapshot)))).generator, snapshot.generator);
  assert.deepEqual(controller.rowNotes(), generatorPool({ root: 'D', scaleType: 'dorian' }));
  assert.equal(controller.generatorRoot, 'D');
});

test('AppController: pattern edits are persisted through the store subscription', () => {
  const { patternStore, saves } = setupController();
  patternStore.edit((p) => p.add(2, 'D3'));
  assert.equal(saves.length, 1);
});

test('AppController.generate fills the sequencer or publishes Strudel code and switches Strudel on', () => {
  const { controller, patternStore, events, sources } = setupController();
  const before = patternStore.get();
  controller.generate({ kind: 'arpeggio', target: 'sequencer' });
  assert.notEqual(patternStore.get(), before);
  assert.ok(!patternStore.get().isEmpty());
  assert.deepEqual(events, []);
  controller.generate({ kind: 'melody', target: 'strudel' });
  const code = events.find((e) => e.type === 'strudelCode');
  assert.match(code.code, /^\/\/ melody · C Natural minor · seed 5\nnote\("/);
  assert.equal(sources.strudel, true);
  assert.ok(events.some((e) => e.type === 'sourceEnabled' && e.id === SOURCE_IDS.STRUDEL && e.enabled));
  assert.equal(controller.snapshot().code, code.code);
  assert.throws(() => controller.generate({ kind: 'polka', target: 'sequencer' }), /Unknown generator/);
});

test('AppController.generateProgressionCode publishes one chord per bar', () => {
  const { controller, events } = setupController();
  controller.generateProgressionCode({ mode: 'minor' });
  const published = events.find((e) => e.type === 'strudelCode');
  assert.match(published.code, /^\/\/ C minor: .*\nnote\("<\[/);
  assert.throws(() => controller.generateProgressionCode({ mode: 'lydian' }), RangeError);
});

test('EvolvePolicy varies the sequencer pattern deterministically and stays in the key', () => {
  const a = setupController();
  const b = setupController();
  a.evolvePolicy.evolve();
  b.evolvePolicy.evolve();
  assert.deepEqual(a.patternStore.get().toJSON(), b.patternStore.get().toJSON());
  assert.equal(EVOLVE_EVERY_BARS, 2);
  const pool = new Set(a.controller.rowNotes());
  let changed = false;
  for (let i = 0; i < 30; i++) {
    const before = JSON.stringify(a.patternStore.get().toJSON());
    a.evolvePolicy.evolve();
    changed ||= JSON.stringify(a.patternStore.get().toJSON()) !== before;
  }
  assert.ok(changed);
  assert.ok(a.patternStore.get().usedNotes().some((n) => pool.has(n)));
});

test('AppController.auditionNote waits for audio, then plays a short note', async () => {
  const { controller, engine, calls } = setupController();
  await controller.auditionNote('C4');
  assert.deepEqual(calls, ['ensureAudio']);
  assert.deepEqual(engine.played, [{ note: 'C4', duration: 0.3 }]);
});

test('SessionStore.flush writes a pending save at once and cancels its timer; cancel drops it', () => {
  const written = [];
  const timers = [];
  const store = new SessionStore({
    storage: { load: () => null, save: (d) => written.push(d) },
    schedule: (fn) => { timers.push({ fn, cancelled: false }); return timers.length - 1; },
    cancel: (id) => { if (id !== null && timers[id]) timers[id].cancelled = true; },
  });
  const snapshot = hydrateSession(null);
  store.flush();
  assert.equal(written.length, 0, 'nothing pending, nothing written');
  store.scheduleSave(() => ({ ...snapshot, bpm: 99 }));
  store.flush();
  assert.equal(written.length, 1);
  assert.equal(written[0].bpm, 99);
  assert.ok(timers[0].cancelled, 'the debounce timer is cancelled by the flush');
  store.flush();
  assert.equal(written.length, 1, 'a flushed save is not written twice');
  store.scheduleSave(() => snapshot);
  store.cancel();
  store.flush();
  assert.equal(written.length, 1, 'a cancelled save is never written');
  assert.ok(timers[1].cancelled);
  store.scheduleSave(() => snapshot);
  timers[2].fn(); // the timer firing normally still saves exactly once
  assert.equal(written.length, 2);
  store.flush();
  assert.equal(written.length, 2);
});

test('hydrateSession and snapshot list every source id', () => {
  const s = hydrateSession({ enabled: { sequencer: false } });
  assert.deepEqual(Object.keys(s.enabled), SOURCE_ID_LIST);
  assert.deepEqual(s.enabled, { sequencer: false, strudel: false });
  const { controller } = setupController();
  assert.deepEqual(Object.keys(controller.snapshot().enabled), SOURCE_ID_LIST);
});

test('hydrateSession draws its first seed from the injected randomSeed()', () => {
  assert.equal(hydrateSession(undefined, { randomSeed: () => 4321 }).generator.seed, 4321);
});

test('AppController.generate rejects an unknown target and kind with RangeError', () => {
  const { controller, patternStore, events } = setupController();
  const before = patternStore.get();
  assert.throws(() => controller.generate({ kind: 'melody', target: 'tape-deck' }), RangeError);
  assert.throws(() => controller.generate({ kind: 'melody' }), RangeError);
  assert.throws(() => controller.generate({ kind: 'polka', target: SOURCE_IDS.SEQUENCER }), RangeError);
  assert.equal(patternStore.get(), before);
  assert.deepEqual(events, []);
});

test('AppController: a failing audio start is reported as an error event, not as a rejection', async () => {
  const { controller, player, events } = setupController();
  player.start = async () => { throw new Error('AudioContext could not start'); };
  await controller.togglePlay();
  assert.deepEqual(events, [{ type: 'error', message: 'AudioContext could not start' }, { type: 'playing', playing: false }]);
});

test('AppController: a failing audition is reported, the next one still works', async () => {
  let fail = true;
  const { controller, engine, events } = setupController({ ensureAudio: async () => { if (fail) throw new Error('blocked'); } });
  await controller.auditionNote('C4');
  assert.deepEqual(events, [{ type: 'error', message: 'blocked' }]);
  assert.equal(engine.played.length, 0);
  fail = false;
  await controller.auditionNote('C4');
  assert.equal(engine.played.length, 1);
});

test('AppController.togglePlay ignores clicks while a start is still waiting for audio', async () => {
  const { controller, player, events } = setupController();
  let finish;
  const started = new Promise((resolve) => { finish = resolve; });
  player.start = async function start() { await started; this.isPlaying = true; };
  const first = controller.togglePlay();
  await controller.togglePlay(); // the impatient second click: no second start, no stop
  assert.deepEqual(events, []);
  finish();
  await first;
  assert.deepEqual(events, [{ type: 'playing', playing: true }]);
  assert.ok(player.isPlaying);
});

test('AppController.dispose stops persisting pattern edits', () => {
  const { controller, patternStore, saves } = setupController();
  patternStore.edit((p) => p.add(1, 'D3'));
  assert.equal(saves.length, 1);
  controller.dispose();
  patternStore.edit((p) => p.add(2, 'D3'));
  assert.equal(saves.length, 1);
});

test('AppController.setGeneratorOptions emits generatorOptions after persisting and retunes the evolve key', () => {
  const { controller, evolvePolicy, events, patternStore } = setupController();
  controller.setGeneratorOptions({ root: 'F', scaleType: 'major', lowOctave: 4, octaves: 1 });
  assert.deepEqual(events.map((e) => e.type), ['generatorOptions']);
  assert.equal(events[0].options.root, 'F');
  const pool = new Set(generatorPool({ root: 'F', scaleType: 'major', lowOctave: 4, octaves: 1 }));
  patternStore.set(new StepPattern().add(0, 'F4').add(4, 'A4'));
  for (let i = 0; i < 8; i++) evolvePolicy.evolve();
  assert.ok(patternStore.get().usedNotes().every((n) => pool.has(n)), 'evolved notes come from the new key');
});

test('EvolvePolicy.evolve replaces the pattern with a seeded variation', () => {
  const store = new PatternStore(new StepPattern().add(0, 'C3').add(4, 'E3'));
  const seeds = [];
  const policy = new EvolvePolicy({ patternStore: store, key: DEFAULT_GENERATOR_OPTIONS, randomSeed: () => { seeds.push(1); return 77; } });
  const before = store.get();
  const heard = [];
  store.subscribe((p) => heard.push(p));
  policy.evolve();
  assert.notEqual(store.get(), before);
  assert.equal(heard.length, 1);
  assert.equal(seeds.length, 1);
  assert.equal(policy.everyBars, EVOLVE_EVERY_BARS);
});
