import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmitter } from '../src/shared/emitter.js';
import { defaultTimers } from '../src/shared/timers.js';
import { PatternStore } from '../src/app/pattern-store.js';
import { hydrateSession, serializeSession, SessionStore, SESSION_VERSION, SESSION_STORAGE_KEY } from '../src/app/session-store.js';
import { SessionState } from '../src/app/session-state.js';
import { UiState, FACES, sanitizeUi } from '../src/app/ui-state.js';
import { VIEWS, SONG_VIEW, MIXER_VIEW, isView, isInstrumentView } from '../src/app/views.js';
import { Instrument } from '../src/app/instrument.js';
import { Track } from '../src/app/track.js';
import { PatternGenerator } from '../src/app/pattern-generator.js';
import { EvolvePolicy } from '../src/app/evolve-policy.js';
import { ChannelBinding, initialChannelStates } from '../src/app/channel-binding.js';
import { AppController } from '../src/app/app-controller.js';
import { createLocalStore } from '../src/infra/local-store.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { defaultInstrument } from '../src/domain/instrument-state.js';
import { INSTRUMENT_IDS } from '../src/domain/instrument-definitions.js';
import { scalePool } from '../src/domain/theory.js';
import { standardForm } from '../src/domain/form.js';
import { PatchFormatError } from '../src/domain/patch.js';
import { MAX_SWING } from '../src/domain/song.js';
import { MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { isEmpty, activeCount, usedNotes } from './helpers/patterns.js';

const KEY = { root: 'C', scaleType: 'aeolian' };
const quietly = (work) => {
  const original = console.error;
  console.error = () => {};
  try { return work(); } finally { console.error = original; }
};

// ---------- shared: emitter and timers

test('emitter: subscribe, emit, unsubscribe; a throwing listener never reaches the publisher or starves the others', () => {
  const failures = [];
  const emitter = createEmitter({ onListenerError: (error) => failures.push(error.message) });
  const seen = [];
  const off = emitter.subscribe((x) => seen.push(x));
  emitter.emit(1);
  off();
  emitter.emit(2);
  assert.deepEqual(seen, [1]);
  emitter.subscribe(() => { throw new Error('first listener broke'); });
  emitter.subscribe((x) => seen.push(x));
  emitter.emit(3); // does not throw
  assert.deepEqual(seen, [1, 3]);
  assert.deepEqual(failures, ['first listener broke']);
});

test('emitter: the default reporter logs; a failing reporter is swallowed; a listener may unsubscribe while being called', () => {
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args);
  try {
    const plain = createEmitter();
    plain.subscribe(() => { throw new Error('x'); });
    plain.emit();
    assert.equal(logged.length, 1);
    const brokenReporter = createEmitter({ onListenerError: () => { throw new Error('reporter down'); } });
    brokenReporter.subscribe(() => { throw new Error('y'); });
    brokenReporter.emit();
    assert.equal(logged.length, 2, 'logged, not thrown');
  } finally {
    console.error = original;
  }
  const emitter = createEmitter();
  const seen = [];
  const off = emitter.subscribe(() => { seen.push('a'); off(); });
  emitter.subscribe(() => seen.push('b'));
  emitter.emit();
  emitter.emit();
  assert.deepEqual(seen, ['a', 'b', 'b']);
});

test('defaultTimers schedules and cancels without needing a receiver', async () => {
  const { schedule, cancelTimer } = defaultTimers;
  let fired = 0;
  schedule(() => fired++, 1);
  cancelTimer(schedule(() => fired++, 1));
  cancelTimer(null);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(fired, 1);
});

// ---------- PatternStore

test('PatternStore: owns the pattern and its edited flags; every change is one operation that announces itself once', () => {
  const store = new PatternStore(new StepPattern(2), [true]);
  let heard = 0;
  const off = store.subscribe(() => heard++);
  assert.deepEqual(store.edited, [true, false]);
  assert.equal(store.bars, 2);
  store.editStep(16 + 3, { on: true, note: 'E3' });
  assert.equal(heard, 1, 'one change, one announcement');
  assert.deepEqual(store.edited, [true, true], 'the edited bar is marked in the same operation');
  assert.equal(store.view.step(19).note, 'E3');
  assert.throws(() => store.editStep(99, { on: true }), RangeError);
  assert.throws(() => store.editStep(0, { note: 'H9' }), RangeError);
  assert.equal(heard, 1, 'a rejected edit announces nothing and marks nothing');
  assert.deepEqual(store.edited, [true, true]);

  store.resize(3);
  assert.deepEqual(store.edited, [true, true, false], 'a new bar is not edited');
  assert.equal(heard, 2);
  store.resize(3);
  assert.equal(heard, 2, 'same length: nothing happens');
  store.clear();
  assert.ok(isEmpty(store.view));
  assert.deepEqual(store.edited, [true, true, true], 'a cleared pattern is all hand-made');
  assert.equal(heard, 3);

  const next = new StepPattern().set(0, { on: true, note: 'G2' });
  store.replace(next, [false]);
  assert.equal(store.view.step(0).note, 'G2');
  assert.deepEqual(store.edited, [false]);
  assert.equal(heard, 4);
  off();
  store.replace(new StepPattern());
  assert.equal(heard, 4);
});

test('PatternStore: the view is live and read-only, copy() is independent, edited is a copy', () => {
  const store = new PatternStore(new StepPattern().set(0, { on: true, note: 'C2' }));
  const view = store.view;
  assert.equal(typeof view.set, 'undefined', 'no way to change the pattern through the view');
  assert.throws(() => { view.set = () => {}; }, TypeError, 'and the view is frozen');
  store.editStep(1, { on: true });
  assert.ok(view.step(1).on, 'the view shows later changes');
  const copy = store.copy();
  copy.set(2, { on: true });
  assert.ok(!store.view.step(2).on, 'a copy is independent');
  store.edited.push(true);
  assert.deepEqual(store.edited, [true], 'the flags are handed out as a copy');
  store.replace(new StepPattern().set(0, { on: true, note: 'A2' }));
  assert.equal(view.step(0).note, 'C2', 'a view stays with the pattern it was taken from; take `store.view` again after a replace');
  assert.equal(store.view.step(0).note, 'A2');
  assert.deepEqual(Object.keys(store.view.toJSON()).length > 0, true);
});

// ---------- session

test('hydrateSession: nothing, garbage and the old formats all give the complete defaults', () => {
  for (const saved of [null, undefined, 42, 'x', {}, { bpm: 90, params: {}, pattern: [] }, { version: 1, bpm: 90 }]) {
    const s = hydrateSession(saved);
    assert.equal(s.bpm, 124);
    assert.deepEqual(s.key, KEY);
    assert.equal(s.ui.view, 'bass');
    assert.deepEqual(Object.keys(s.instruments), INSTRUMENT_IDS);
    assert.ok(INSTRUMENT_IDS.every((id) => !isEmpty(s.instruments[id].pattern)));
  }
});

test('the session is saved under a key derived from its version', () => {
  assert.equal(SESSION_VERSION, 2);
  assert.equal(SESSION_STORAGE_KEY, `synth-lab:v${SESSION_VERSION}`);
});

test('hydrateSession sanitises every field and round-trips through serializeSession', () => {
  const base = hydrateSession(null);
  base.instruments.lead.params.cutoff = 3000;
  base.instruments.lead.source = 'strudel';
  base.instruments.lead.code = 'note("c3")';
  base.instruments.arp.mixer = { volumeDb: -12, pan: 0.5, mute: true, solo: false };
  base.instruments.bass.evolveSettings = { enabled: true, everyBars: 4, probability: 0.5 };
  base.instruments.bass.locked = true;
  base.instruments.bass.humanize = 0.3;
  base.key = { root: 'F#', scaleType: 'dorian' };
  base.progression = [0, 3, 4, 6];
  base.intensity = 0.4;
  base.swing = 0.2;
  base.form = { ...standardForm(), loopFrom: 2, loop: false };
  base.ui = { view: SONG_VIEW, instruments: { ...base.ui.instruments, lead: { face: 'synth', advanced: true } } };
  base.bpm = 150;
  base.masterVolumeDb = -12;
  const json = JSON.parse(JSON.stringify(serializeSession(base)));
  assert.equal(json.version, SESSION_VERSION);
  assert.ok(!('name' in json.instruments.bass), 'names and colours are not persisted');
  assert.ok(!('face' in json.instruments.bass) && !('advanced' in json.instruments.bass), 'what the screen shows lives in its own slice');
  assert.deepEqual(json.ui.instruments.lead, { face: 'synth', advanced: true });
  const again = hydrateSession(json);
  assert.deepEqual(serializeSession(again), serializeSession(base));
  assert.equal(again.masterVolumeDb, -12);
  assert.equal(json.masterVolumeDb, -12, 'saved under the same name the session state uses');
  assert.equal(again.instruments.lead.params.cutoff, 3000);
  assert.equal(again.instruments.lead.source, 'strudel');
  assert.deepEqual([again.progression, again.intensity, again.swing, again.ui.view], [[0, 3, 4, 6], 0.4, 0.2, SONG_VIEW]);
  assert.deepEqual([again.form.loopFrom, again.form.loop], [2, false]);
  const shorter = hydrateSession({ ...json, progression: [0, 3, 4] });
  assert.equal(shorter.instruments.bass.pattern.bars, 3, 'a linked instrument has one bar per bar of the song progression');
  assert.equal(shorter.instruments.bass.edited.length, 3);

  const messy = hydrateSession({
    version: SESSION_VERSION, bpm: 9999, key: { root: 'H', scaleType: 'nope' }, ui: { view: 'tape' }, masterVolumeDb: 99,
    instruments: { bass: { params: { cutoff: 'x' }, pattern: 5 }, lead: 'junk' },
  });
  assert.equal(messy.bpm, MAX_BPM);
  assert.deepEqual(messy.key, KEY);
  assert.equal(messy.ui.view, 'bass');
  assert.equal(messy.masterVolumeDb, 6);
  assert.equal(hydrateSession({ version: SESSION_VERSION, bpm: 1 }).bpm, MIN_BPM);
  assert.ok(!isEmpty(messy.instruments.bass.pattern));
  assert.deepEqual([messy.intensity, messy.swing, messy.progression.length > 0], [1, 0, true], 'missing song fields fall back to defaults');
});

test('SessionStore: load hydrates from storage; saves are debounced, flush writes at once, discardPending drops', () => {
  const written = [];
  const timers = [];
  const store = new SessionStore({
    storage: { load: () => ({ version: SESSION_VERSION, bpm: 90 }), save: (d) => written.push(d) }, delayMs: 300,
    timers: {
      schedule: (fn, ms) => { timers.push({ fn, ms, cancelled: false }); return timers.length - 1; },
      cancelTimer: (id) => { if (id !== null && timers[id]) timers[id].cancelled = true; },
    },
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
  assert.equal(written[0].version, SESSION_VERSION);

  store.flush();
  assert.equal(written.length, 1, 'nothing pending');
  store.scheduleSave(() => ({ ...latest, bpm: 133 }));
  store.flush();
  assert.equal(written.length, 2);
  assert.equal(written[1].bpm, 133);
  assert.ok(timers.at(-1).cancelled, 'flush cancels the timer');
  store.flush();
  assert.equal(written.length, 2, 'not written twice');
  store.scheduleSave(() => latest);
  store.discardPending();
  store.flush();
  assert.equal(written.length, 2, 'a discarded save is never written');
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

test('createLocalStore survives broken and unreachable storage', () => {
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

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
  try {
    const blocked = createLocalStore('k');
    assert.equal(blocked.load(), null);
    blocked.save({ a: 1 });
    assert.equal(blocked.load(), null);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
  assert.equal(createLocalStore('k', null).load(), null, 'no backend and no localStorage: a no-op store');
});

// ---------- views and UI state

test('views: one ordered table, instruments first, with one shortcut each', () => {
  assert.deepEqual(VIEWS.map((v) => v.id), [...INSTRUMENT_IDS, SONG_VIEW, MIXER_VIEW]);
  assert.deepEqual(VIEWS.map((v) => v.shortcut), VIEWS.map((_, i) => String(i + 1)));
  assert.ok(isView('lead') && isView(SONG_VIEW) && isView(MIXER_VIEW));
  assert.ok(!isView('tape') && !isView(undefined));
  assert.ok(isInstrumentView('arp') && !isInstrumentView(MIXER_VIEW));
});

test('UiState: the view, and per instrument the face and the advanced switch; strict setters, one event each, a complete snapshot', () => {
  const ui = new UiState();
  const events = [];
  ui.subscribe((e) => events.push(e));
  assert.deepEqual([ui.view, ui.face('bass'), ui.advanced('bass')], ['bass', 'sequencer', false]);
  ui.setView(MIXER_VIEW);
  ui.setFace('lead', 'synth');
  ui.setAdvanced('lead', true);
  assert.deepEqual(events, [{ type: 'view', view: MIXER_VIEW }, { type: 'face', id: 'lead', face: 'synth' }, { type: 'advanced', id: 'lead', advanced: true }]);
  assert.throws(() => ui.setView('tape'), RangeError);
  assert.throws(() => ui.setFace('lead', 'both'), RangeError);
  assert.throws(() => ui.setFace('kazoo', 'synth'), RangeError);
  assert.throws(() => ui.setAdvanced('lead', 1), TypeError);
  assert.throws(() => ui.face('kazoo'), RangeError);
  assert.equal(events.length, 3, 'nothing is announced for a rejected change');
  assert.deepEqual(FACES.map((f) => f.id), ['sequencer', 'synth']);
  const snapshot = ui.toJSON();
  assert.deepEqual(snapshot.instruments.lead, { face: 'synth', advanced: true });
  snapshot.instruments.lead.face = 'sequencer';
  assert.equal(ui.face('lead'), 'synth', 'the snapshot is a copy');
  assert.deepEqual(new UiState(snapshot).toJSON(), snapshot);
  assert.deepEqual(sanitizeUi('junk'), new UiState().toJSON());
  assert.equal(sanitizeUi({ instruments: { bass: { face: 'x', advanced: 'yes' } } }).instruments.bass.advanced, false);
});

// ---------- instrument model

test('Instrument: strict setters validate, announce the changed part, and leave the pattern to the PatternStore', () => {
  const instrument = new Instrument('bass', defaultInstrument('bass'));
  const parts = [];
  instrument.subscribe((part) => parts.push(part));
  instrument.setParams({ cutoff: 99999 });
  assert.equal(instrument.get('params').cutoff, 10000, 'a number out of range is clamped');
  assert.throws(() => instrument.setParams({ waveform: 'noise' }), RangeError, 'an option that does not exist is rejected');
  assert.throws(() => instrument.setParams({ cutoff: NaN }), TypeError);
  assert.throws(() => instrument.setParams({ cutof: 1 }), RangeError, 'so is a key that does not exist');
  instrument.setFx({ delaySend: 0.5 });
  assert.equal(instrument.get('fx').delaySend, 0.5);
  assert.throws(() => instrument.setFx({ delayDivision: '1/7' }), RangeError);
  instrument.setMixer({ mute: true, volumeDb: -99 });
  assert.deepEqual([instrument.get('mixer').mute, instrument.get('mixer').volumeDb], [true, -60]);
  instrument.setGeneratorOptions({ density: 5 });
  instrument.setEvolveSettings({ everyBars: 4, enabled: true });
  instrument.setSource('strudel');
  instrument.setLocked(true);
  instrument.setCode('note("c2")');
  instrument.setLinked(false);
  instrument.setKey({ root: 'D' });
  instrument.setProgression([0, 6, 4]);
  instrument.setMinIntensity(7);
  instrument.setHumanize(0.5);
  instrument.store.editStep(1, { on: true });
  assert.deepEqual(parts, ['params', 'fx', 'mixer', 'generatorOptions', 'evolveSettings', 'source', 'locked', 'code', 'linked', 'key', 'progression', 'minIntensity', 'humanize', 'pattern']);
  assert.deepEqual([instrument.get('linked'), instrument.get('key').root, instrument.get('minIntensity'), instrument.get('humanize')], [false, 'D', 1, 0.5]);
  assert.equal(instrument.get('generatorOptions').density, 1);
  assert.equal(instrument.get('evolveSettings').everyBars, 4);
  assert.deepEqual([instrument.get('source'), instrument.get('locked')], ['strudel', true]);

  const before = parts.length;
  assert.throws(() => instrument.setKey({ scaleType: 'nope' }), RangeError);
  assert.throws(() => instrument.setProgression([0, 9, 4]), RangeError);
  assert.throws(() => instrument.setProgression('x'), TypeError);
  assert.throws(() => instrument.setSource('tape'), RangeError);
  assert.throws(() => instrument.setLocked('yes'), TypeError);
  assert.throws(() => instrument.setCode(5), TypeError);
  assert.throws(() => instrument.setHumanize(NaN), TypeError);
  assert.throws(() => instrument.setMinIntensity('x'), TypeError);
  assert.equal(parts.length, before, 'a rejected change announces nothing');
  assert.equal(instrument.get('source'), 'strudel');
  assert.deepEqual(instrument.get('progression'), [0, 6, 4]);
});

test('Instrument: parts are immutable values handed out without copying; state is the whole, with a live read-only pattern', () => {
  const instrument = new Instrument('lead', defaultInstrument('lead'));
  const params = instrument.get('params');
  assert.equal(instrument.get('params'), params, 'no copy per read');
  assert.ok(Object.isFrozen(params));
  assert.throws(() => { params.cutoff = 1; }, TypeError);
  instrument.setParams({ cutoff: 1234 });
  assert.equal(params.cutoff, defaultInstrument('lead').params.cutoff, 'a setter replaces the part, it does not change it');
  assert.equal(instrument.get('params').cutoff, 1234);
  const state = instrument.state;
  assert.equal(state.pattern, instrument.store.view);
  assert.deepEqual(state.edited, instrument.store.edited);
  assert.equal(instrument.name, 'Lead');
  assert.deepEqual(Object.keys(state).sort(), Object.keys(defaultInstrument('lead')).sort(), 'the same shape as the persisted state');
  assert.ok(!('face' in state) && !('advanced' in state) && !('name' in state));
  assert.throws(() => new Instrument('kazoo', defaultInstrument('lead')), RangeError);
});

// ---------- tracks

function makeTrack(id, { session = new SessionState(), ...deps } = {}) {
  let n = 0;
  const track = new Track({ id, state: defaultInstrument(id, session), session, randomSeed: () => ++n * 31, ...deps });
  return { track, session, pattern: () => track.pattern };
}

test('EvolvePolicy varies the pattern in the key; a locked instrument and edited bars are left alone', () => {
  const session = new SessionState();
  const instrument = new Instrument('bass', defaultInstrument('bass', session));
  instrument.setEvolveSettings({ probability: 1 });
  let n = 0;
  const policy = new EvolvePolicy({ instrument, songHarmony: () => ({ key: session.key, progression: session.progression }), randomSeed: () => ++n * 31 });
  const before = instrument.store.copy();
  let heard = 0;
  instrument.store.subscribe(() => heard++);
  policy.evolve();
  assert.notDeepEqual(instrument.store.view.toJSON(), before.toJSON());
  assert.equal(heard, 1, 'one evolution, one announcement');
  instrument.setLocked(true);
  const frozen = JSON.stringify(instrument.store.view.toJSON());
  policy.evolve();
  assert.equal(JSON.stringify(instrument.store.view.toJSON()), frozen);
  instrument.setLocked(false);

  session.setKey({ root: 'D', scaleType: 'ionian' });
  const pool = new Set(scalePool({ root: 'D', scaleType: 'ionian' }, instrument.get('generatorOptions').octave));
  const old = new Set(usedNotes(before));
  for (let i = 0; i < 10; i++) policy.evolve();
  const added = usedNotes(instrument.store.view).filter((note) => !old.has(note));
  assert.ok(added.length > 0 && added.every((note) => pool.has(note)), 'new notes come from the key the instrument follows');

  instrument.store.replace(instrument.store.copy(), [true, false, false, false]);
  const edited = instrument.store.view.bar(0).map((step) => ({ ...step }));
  for (let i = 0; i < 6; i++) policy.evolve();
  assert.deepEqual(instrument.store.view.bar(0), edited, 'an edited bar is not evolved');
  assert.deepEqual(instrument.store.edited, [true, false, false, false], 'and stays marked');
});

test('Track.onBar: a new pass varies the pattern first, then evolve lands on top; nothing at bar 0 or while Strudel is the source', () => {
  const calls = [];
  // the Track's collaborators are private; a test replaces them through the constructor
  const { track } = makeTrack('bass', {
    makePatternGenerator: (deps) => ({ ...new PatternGenerator(deps), generate: () => true, retune() {}, reset() {}, onPassStart: (pass) => calls.push(`pass${pass}`) }),
    makeEvolvePolicy: () => ({ evolve: () => calls.push('evolve') }),
  });
  track.tuneGenerator({ variation: 'fresh' });
  track.setEvolveSettings({ enabled: true, everyBars: 4, probability: 1 });
  track.onBar(0);
  assert.deepEqual(calls, [], 'bar 0 is the pattern as generated');
  track.onBar(1);
  track.onBar(3);
  assert.deepEqual(calls, [], 'neither a pass boundary nor an evolve bar');
  track.onBar(4);
  assert.deepEqual(calls, ['pass1', 'evolve'], 'in this order: the new pass first, evolve on top of it');
  track.onBar(8);
  assert.deepEqual(calls.slice(2), ['pass2', 'evolve']);
  track.setSource('strudel');
  track.onBar(12);
  assert.equal(calls.length, 4, 'the step pattern is not playing, so it is not changed');
});

test('Track.onBar: variation "fresh" draws a new pattern each pass, "keep" never changes it; reset goes back to the seed', () => {
  const fresh = makeTrack('lead');
  fresh.track.tuneGenerator({ variation: 'fresh' });
  const first = JSON.stringify(fresh.pattern().toJSON());
  fresh.track.onBar(4);
  const second = JSON.stringify(fresh.pattern().toJSON());
  assert.notEqual(second, first);
  fresh.track.reset();
  assert.equal(JSON.stringify(fresh.pattern().toJSON()), first, 'playback starts over with the pattern of the seed');

  const keep = makeTrack('lead');
  keep.track.tuneGenerator({ variation: 'keep' });
  const before = JSON.stringify(keep.pattern().toJSON());
  keep.track.onBar(4);
  keep.track.onBar(8);
  keep.track.reset();
  assert.equal(JSON.stringify(keep.pattern().toJSON()), before);

  const locked = makeTrack('lead');
  locked.track.tuneGenerator({ variation: 'fresh' });
  locked.track.setLocked(true);
  const own = JSON.stringify(locked.pattern().toJSON());
  locked.track.onBar(4);
  assert.equal(JSON.stringify(locked.pattern().toJSON()), own, 'a locked instrument keeps its pattern');
});

test('Track: humanize is a playback setting - it changes how the notes sound, never the pattern, and does not regenerate', () => {
  const { track } = makeTrack('lead');
  const announced = [];
  track.subscribe((part) => announced.push(part));
  const pattern = JSON.stringify(track.pattern.toJSON());
  const velocities = () => track.source.eventsBetween(14, 15).map((e) => e.velocity);
  const plain = velocities();
  assert.ok(plain.length > 0);
  track.setHumanize(1);
  assert.deepEqual(announced, ['humanize'], 'no pattern announcement');
  assert.equal(JSON.stringify(track.pattern.toJSON()), pattern);
  const human = velocities();
  assert.notDeepEqual(human, plain);
  assert.deepEqual(velocities(), human, 'repeatable');
  assert.ok(human.every((v, i) => v <= plain[i] + 1e-9));
});

test('Track.tuneGenerator regenerates from the seed; every mode works; locked keeps the pattern but remembers the options', () => {
  const { track, pattern } = makeTrack('bass');
  track.tuneGenerator({ mode: 'bass', bassPattern: 'eighths', density: 1 });
  assert.equal(activeCount(pattern()), 4 * 8, 'eighths: 8 notes in each of the 4 bars');
  track.tuneGenerator({ mode: 'arpeggio', arpPattern: 'up16', density: 1 });
  assert.equal(activeCount(pattern()), 4 * 16);
  track.tuneGenerator({ mode: 'phrase', density: 1 });
  const dense = activeCount(pattern());
  track.tuneGenerator({ density: 0 });
  assert.ok(activeCount(pattern()) < dense, 'a sparser phrase has fewer notes');
  assert.throws(() => track.tuneGenerator({ mode: 'nope' }), RangeError, 'a bad mode is rejected');
  assert.equal(track.get('generatorOptions').mode, 'phrase');
  track.setLocked(true);
  const frozen = JSON.stringify(pattern().toJSON());
  track.tuneGenerator({ density: 1 });
  assert.equal(track.get('generatorOptions').density, 1, 'the option is remembered');
  assert.equal(JSON.stringify(pattern().toJSON()), frozen, 'but a locked pattern stays');
});

test('Track.generate: a new seed each press, deterministic from the seed, in the instrument key, locked is left alone', () => {
  const { track, pattern, session } = makeTrack('lead');
  const first = JSON.stringify(pattern().toJSON());
  const seed = track.get('generatorOptions').seed;
  assert.equal(track.generate(), true);
  assert.notEqual(track.get('generatorOptions').seed, seed, 'Generate draws a new seed');
  assert.notEqual(JSON.stringify(pattern().toJSON()), first);
  track.tuneGenerator({ seed });
  assert.equal(JSON.stringify(pattern().toJSON()), first, 'putting the old seed back gives the old pattern');
  session.setKey({ root: 'D', scaleType: 'dorian' });
  track.onSongHarmonyChanged();
  track.generate();
  const pool = new Set(track.rowNotes());
  assert.ok(usedNotes(pattern()).every((note) => pool.has(note)));
  track.setLocked(true);
  const frozen = JSON.stringify(pattern().toJSON());
  const frozenSeed = track.get('generatorOptions').seed;
  assert.equal(track.generate(), false);
  assert.equal(JSON.stringify(pattern().toJSON()), frozen);
  assert.equal(track.get('generatorOptions').seed, frozenSeed, 'a refused Generate keeps the seed');
});

test('Track link / unlink: a linked instrument follows the song, an unlinked one keeps its own key and progression', () => {
  const { track: lead, session } = makeTrack('lead');
  const { track: bass } = makeTrack('bass', { session });
  const rootOf = (track) => track.pattern.bar(0).find((step) => step.on).note;
  assert.deepEqual(lead.context().key, session.key);
  lead.relink(false);
  assert.equal(lead.get('linked'), false);
  assert.deepEqual(lead.context(), { key: session.key, progression: session.progression }, 'unlinking starts from the song');
  lead.setOwnKey({ root: 'F#', scaleType: 'phrygian' });
  lead.setOwnProgression([0, 4]);
  assert.deepEqual(lead.context(), { key: { root: 'F#', scaleType: 'phrygian' }, progression: [0, 4] });
  assert.equal(lead.pattern.bars, 2);
  const pool = new Set(lead.rowNotes());
  assert.ok(usedNotes(lead.pattern).every((note) => pool.has(note)), 'generated in its own scale');

  const own = JSON.stringify(lead.pattern.toJSON());
  session.setKey({ root: 'G' });
  session.setProgression([0, 3, 4, 0, 5]);
  lead.onSongHarmonyChanged();
  bass.onSongHarmonyChanged();
  assert.equal(JSON.stringify(lead.pattern.toJSON()), own, 'an unlinked instrument ignores the song');
  assert.equal(bass.pattern.bars, 5, 'a linked one follows it');
  assert.equal(bass.editedBars.length, 5);
  assert.ok(rootOf(bass).startsWith('G'), 'and its bass line follows the root of the new key');

  lead.relink(true);
  assert.equal(lead.pattern.bars, 5, 're-linking brings the song progression back');
  assert.deepEqual(lead.context().key, { root: 'G', scaleType: 'aeolian' });
});

test('Track: the pattern is as long as the progression (16 steps a bar); a locked pattern is cut, not regenerated', () => {
  const { track: bass, session } = makeTrack('bass');
  const { track: arp } = makeTrack('arp', { session });
  for (const length of [1, 3, 8]) {
    session.setProgression(Array.from({ length }, (_, i) => i % 7));
    bass.onSongHarmonyChanged();
    assert.equal(bass.pattern.length, length * 16);
  }
  session.setProgression([0, 5, 2, 6]);
  bass.onSongHarmonyChanged();
  arp.relink(false);
  arp.setOwnProgression([0, 3]);
  assert.equal(arp.pattern.length, 32);
  assert.equal(bass.pattern.length, 64);
  bass.setLocked(true);
  const lockedNotes = bass.pattern.bar(0).map((step) => step.note);
  session.setProgression([0, 1]);
  bass.onSongHarmonyChanged();
  assert.equal(bass.pattern.length, 32, 'a locked pattern is cut to the progression, not regenerated');
  assert.deepEqual(bass.pattern.bar(0).map((step) => step.note), lockedNotes);
});

test('Track: a manual edit marks its bar and keeps it through option changes until Generate is pressed again', () => {
  const { track, pattern, session } = makeTrack('bass');
  const bar = (n) => pattern().bar(n).map((step) => ({ ...step }));
  track.editStep(16 + 3, { on: true, note: 'E3', accent: true, slide: false });
  assert.deepEqual(track.editedBars, [false, true, false, false]);
  const mine = bar(1);
  const other = bar(2);
  track.tuneGenerator({ bassPattern: 'pulse16', density: 1 });
  assert.deepEqual(bar(1), mine, 'the edited bar stays');
  assert.notDeepEqual(bar(2), other, 'the others follow the new settings');
  session.setKey({ root: 'E' });
  track.onSongHarmonyChanged();
  assert.deepEqual(bar(1), mine, 'also when the key changes');
  track.generate();
  assert.notDeepEqual(bar(1), mine, 'Generate replaces it');
  assert.deepEqual(track.editedBars, [false, false, false, false]);
});

test('Track: step edits go through the pattern store and are strict; clear empties it; writeStepsAsCode writes Strudel code', () => {
  const { track, pattern } = makeTrack('arp');
  const announced = [];
  track.subscribe((part) => announced.push(part));
  track.editStep(3, { on: true, note: 'E4', accent: true, slide: true });
  assert.deepEqual(pattern().step(3), { on: true, note: 'E4', accent: true, slide: true, lengthSteps: 1 });
  assert.deepEqual(announced, ['pattern']);
  assert.throws(() => track.editStep(99, { on: true }), RangeError);
  track.clearPattern();
  assert.ok(isEmpty(pattern()));
  assert.deepEqual(track.editedBars, [true, true, true, true]);
  track.tuneGenerator({ mode: 'phrase' });
  track.writeStepsAsCode();
  const code = track.get('code');
  assert.match(code, /^\/\/ Arp · .+ · C Aeolian \(minor\)\n/);
});

test('Track: the Strudel source plays the code once it is evaluated; broken code keeps the last good pattern; steps are untouched', async () => {
  const { track } = makeTrack('bass');
  const stepsEvents = track.source.eventsBetween(0, 1);
  assert.ok(stepsEvents.length > 0);
  track.setCode('note("c2 c3")');
  track.setSource('strudel');
  assert.deepEqual(track.source.eventsBetween(0, 1), [], 'Strudel mode before the code is evaluated is silent');
  assert.deepEqual(await track.evaluateCode(), { ok: true });
  assert.deepEqual(track.source.eventsBetween(0, 1).map((e) => e.note), ['C2', 'C3']);
  track.setCode('note("c2"');
  assert.equal((await track.evaluateCode()).ok, false);
  assert.equal(track.source.eventsBetween(0, 1).length, 2, 'the last good pattern keeps playing');
  track.setSource('steps');
  assert.deepEqual(track.source.eventsBetween(0, 1).map((e) => e.note), stepsEvents.map((e) => e.note));
});

test('Track.source is pure: asking never changes the pattern, however often and in whatever order', () => {
  const { track } = makeTrack('bass');
  track.tuneGenerator({ variation: 'fresh' });
  track.setEvolveSettings({ enabled: true, everyBars: 1, probability: 1 });
  const before = JSON.stringify(track.pattern.toJSON());
  for (let tick = 0; tick < 6 * 16; tick++) track.source.eventsBetween(tick / 16, (tick + 1) / 16);
  track.source.eventsBetween(40, 41);
  track.source.eventsBetween(0, 1);
  assert.equal(JSON.stringify(track.pattern.toJSON()), before);
});

test('Track: evolving at the bar line (onBar) replaces the pattern; the song form and intensity gate only the sound', () => {
  const { track } = makeTrack('bass');
  track.setEvolveSettings({ enabled: true, everyBars: 1, probability: 1 });
  const before = JSON.stringify(track.pattern.toJSON());
  for (let bar = 1; bar <= 3; bar++) track.onBar(bar);
  assert.notEqual(JSON.stringify(track.pattern.toJSON()), before);
});

test('Track.patch / loadPatch round-trip the voice and effects; anything else is a PatchFormatError and changes nothing', () => {
  const { track } = makeTrack('lead');
  track.setParams({ cutoff: 1500, waveform: 'square' });
  track.setFx({ delaySend: 0.6 });
  const file = JSON.parse(JSON.stringify(track.exportPatch()));
  const other = makeTrack('arp');
  other.track.loadPatch(file);
  assert.equal(other.track.get('params').cutoff, 1500);
  assert.equal(other.track.get('params').waveform, 'square');
  assert.equal(other.track.get('fx').delaySend, 0.6);
  const before = JSON.stringify(other.track.state.params);
  for (const bad of [null, 5, {}, { format: 'other' }, { format: file.format, params: 'x' }]) {
    assert.throws(() => other.track.loadPatch(bad), PatchFormatError);
  }
  assert.equal(JSON.stringify(other.track.state.params), before);
  other.track.loadPatch({ format: file.format, params: { cutoff: 700 } });
  assert.equal(other.track.get('params').cutoff, 700);
});

test('Track: the model and its collaborators are private; reading is get/state/pattern, changing is a verb; unknown parts are a RangeError', () => {
  const { track } = makeTrack('bass');
  for (const hidden of ['instrument', 'patternGenerator', 'evolvePolicy', 'strudel', 'store']) assert.equal(track[hidden], undefined, `${hidden} is not reachable`);
  assert.equal(typeof track.pattern.set, 'undefined', 'the pattern is a read-only view');
  assert.throws(() => { track.pattern.bars = 9; }, TypeError, 'and it cannot be changed through the Track either');
  assert.throws(() => track.get('kazoo'), RangeError);
  assert.throws(() => track.get('pattern'), RangeError, 'the pattern has its own getter');
  assert.equal(new Instrument('bass', defaultInstrument('bass')).get('params') !== undefined, true);
  assert.throws(() => new Instrument('bass', defaultInstrument('bass')).get('nope'), RangeError);
  // thin verbs only forward: they announce the part and do nothing else
  const announced = [];
  track.subscribe((part) => announced.push(part));
  const before = JSON.stringify(track.pattern.toJSON());
  track.toggleMute(); track.toggleSolo(); track.toggleEvolve(); track.toggleLock(); track.setHumanize(0.4); track.setMinIntensity(0.2);
  assert.deepEqual(announced, ['mixer', 'mixer', 'evolveSettings', 'locked', 'humanize', 'minIntensity']);
  assert.equal(JSON.stringify(track.pattern.toJSON()), before, 'none of them touches the pattern');
  assert.deepEqual([track.get('mixer').mute, track.get('mixer').solo, track.get('evolveSettings').enabled, track.get('locked')], [true, true, true, true]);
  track.useExample('Acid line');
  assert.match(track.get('code'), /note/);
  assert.throws(() => track.useExample('nope'), RangeError);
});

test('Instrument.setLinked / setKey / setProgression announce and store, they never regenerate (the Track workflows do)', () => {
  const probe = new Instrument('lead', defaultInstrument('lead'));
  const before = JSON.stringify(probe.store.view.toJSON());
  probe.setLinked(false);
  probe.setKey({ root: 'F' });
  probe.setProgression([0, 3]);
  assert.equal(JSON.stringify(probe.store.view.toJSON()), before, 'the model leaves the pattern as it was');
  const { track, pattern } = makeTrack('lead');
  const first = JSON.stringify(pattern().toJSON());
  track.relink(false);
  track.setOwnProgression([0, 3]);
  assert.notEqual(JSON.stringify(pattern().toJSON()), first, 'the Track workflow regenerates');
  assert.equal(pattern().bars, 2);
});

// ---------- channel binding

function fakeChannels() {
  return Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, {
    applied: { params: [], fx: [], mixer: [] }, played: [],
    playNote(n) { this.played.push(n); },
    releaseAll() {},
    applyParams(p) { this.applied.params.push(p); },
    applyFx(fx, bpm) { this.applied.fx.push([fx, bpm]); },
    applyMixer(m) { this.applied.mixer.push(m); },
    level: () => 0.5,
    dispose() {},
  }]));
}

function makeTracks(session) {
  return Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, new Track({ id, state: defaultInstrument(id, session), session })]));
}

test('ChannelBinding: an instrument\'s voice and effects go to its own channel only; every mixer change re-sends every mix (solo crosses instruments)', () => {
  const session = new SessionState();
  const tracks = makeTracks(session);
  const channels = fakeChannels();
  const binding = new ChannelBinding({ tracks, channels, session });
  binding.applyMixers();
  const audible = () => INSTRUMENT_IDS.map((id) => channels[id].applied.mixer.at(-1).audible);
  assert.deepEqual(audible(), [true, true, true]);
  const paramCalls = INSTRUMENT_IDS.map((id) => channels[id].applied.params.length);

  tracks.lead.setParams({ cutoff: 2222 });
  assert.equal(channels.lead.applied.params.at(-1).cutoff, 2222);
  assert.equal(channels.bass.applied.params.length, paramCalls[0], 'the other channels are not touched');
  tracks.arp.setFx({ delaySend: 0.9 });
  assert.equal(channels.arp.applied.fx.at(-1)[0].delaySend, 0.9);
  assert.equal(channels.arp.applied.fx.at(-1)[1], session.bpm);

  tracks.bass.setMixer({ mute: true });
  assert.deepEqual(audible(), [false, true, true]);
  tracks.lead.setMixer({ solo: true });
  assert.deepEqual(audible(), [false, true, false], 'a solo on one channel silences the others, which were not changed');
  tracks.arp.setMixer({ solo: true });
  assert.deepEqual(audible(), [false, true, true], 'several solos');
  tracks.bass.setMixer({ solo: true });
  assert.deepEqual(audible(), [true, true, true], 'solo overrides the channel\'s own mute');
  tracks.lead.setMixer({ volumeDb: -20, pan: -0.7 });
  assert.deepEqual(channels.lead.applied.mixer.at(-1), { volumeDb: -20, pan: -0.7, audible: true });

  const fxCalls = channels.bass.applied.fx.length;
  session.setBpm(150);
  binding.applyTempo();
  for (const id of INSTRUMENT_IDS) assert.equal(channels[id].applied.fx.at(-1)[1], 150);
  assert.equal(channels.bass.applied.fx.length, fxCalls + 1);

  binding.dispose();
  tracks.lead.setParams({ cutoff: 100 });
  assert.notEqual(channels.lead.applied.params.at(-1).cutoff, 100, 'a disposed binding no longer listens');
});

// ---------- controller

function fakePlayer() {
  const events = createEmitter();
  return {
    isPlaying: false, isStarting: false, bpm: 124, swing: 0, calls: [],
    subscribe: events.subscribe, emit: events.emit,
    setSwing(swing) { this.swing = swing; },
    async start() { this.isPlaying = true; this.calls.push('start'); },
    stop() { this.isPlaying = false; this.calls.push('stop'); },
    setBpm(bpm) { this.bpm = bpm; },
  };
}

function setupController(overrides = {}) {
  const calls = [];
  const player = overrides.player ?? fakePlayer();
  const initial = hydrateSession(null);
  const state = SessionState.fromSaved(initial);
  const ui = new UiState(initial.ui);
  const tracks = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, new Track({ id, state: initial.instruments[id], session: state })]));
  const channels = fakeChannels();
  const master = { volume: null, setVolume(db) { this.volume = db; }, level: () => 0.25, input: {}, dispose() {} };
  const binding = new ChannelBinding({ tracks, channels, session: state });
  const saves = [];
  const store = { scheduleSave: (getSnapshot) => saves.push(getSnapshot) };
  const controller = new AppController({
    player, tracks, channels, master, binding, session: state, ui, store,
    ensureAudio: async () => calls.push('ensureAudio'), ...overrides,
  });
  const events = [];
  controller.subscribe((e) => events.push(e));
  return { controller, player, tracks, channels, master, saves, events, calls, initial, state, ui, binding };
}

test('the audio is built in the state of the session (initialChannelStates), so constructing the controller pushes nothing into it', () => {
  const { player, master, channels, initial, state, tracks } = setupController();
  assert.deepEqual([player.calls, master.volume], [[], null], 'nothing is pushed into the player or the master');
  for (const id of INSTRUMENT_IDS) assert.deepEqual([channels[id].applied.params, channels[id].applied.fx, channels[id].applied.mixer], [[], [], []]);
  const states = initialChannelStates({ tracks, session: state });
  assert.deepEqual(Object.keys(states), INSTRUMENT_IDS);
  for (const id of INSTRUMENT_IDS) {
    const { mixer, params, fx } = initial.instruments[id];
    assert.deepEqual(states[id], { params, fx, mixer: { volumeDb: mixer.volumeDb, pan: mixer.pan, audible: true }, bpm: initial.bpm });
  }
  tracks.lead.setMixer({ solo: true });
  assert.deepEqual(INSTRUMENT_IDS.map((id) => initialChannelStates({ tracks, session: state })[id].mixer.audible), [false, true, false], 'mute and solo are evaluated over all channels');
});

test('AppController: togglePlay starts and stops and tells listeners; a double click while starting is ignored', async () => {
  const { controller, events, player } = setupController();
  await controller.togglePlay();
  assert.ok(player.isPlaying && controller.isPlaying);
  await controller.togglePlay();
  assert.ok(!player.isPlaying);
  assert.deepEqual(events.filter((e) => e.type === 'playing').map((e) => e.playing), [true, false]);

  const slow = setupController();
  let finish;
  const started = new Promise((resolve) => { finish = resolve; });
  slow.player.start = async function start() { await started; this.isPlaying = true; };
  const first = slow.controller.togglePlay();
  await slow.controller.togglePlay();
  assert.deepEqual(slow.events.filter((e) => e.type === 'playing'), []);
  finish();
  await first;
  assert.deepEqual(slow.events.filter((e) => e.type === 'playing'), [{ type: 'playing', playing: true }]);
});

test('AppController: starting playback sends every varying instrument back to the pattern of its seed', async () => {
  const { controller, tracks } = setupController();
  const resets = [];
  for (const id of INSTRUMENT_IDS) tracks[id].reset = () => resets.push(id);
  await controller.togglePlay();
  assert.deepEqual(resets, INSTRUMENT_IDS);
});

test('AppController.stop is idempotent: silent when already stopped, and it cancels a start that is still waiting for audio', async () => {
  const { controller, events, player } = setupController();
  controller.stop();
  assert.deepEqual(events, [], 'nothing to stop, nothing announced');
  assert.deepEqual(player.calls, []);
  await controller.togglePlay();
  events.length = 0;
  controller.stop();
  controller.stop();
  assert.deepEqual(events, [{ type: 'playing', playing: false }, { type: 'playhead', playhead: null }]);
  assert.equal(player.calls.filter((c) => c === 'stop').length, 1);
  player.isStarting = true;
  controller.stop();
  assert.equal(player.calls.filter((c) => c === 'stop').length, 2, 'a pending start is cancelled through the player');
});

test('AppController: a failing audio start, audition or listener is reported as an error event, not a rejection', async () => {
  const { controller, player, events } = setupController();
  player.start = async () => { throw new Error('AudioContext could not start'); };
  await controller.togglePlay();
  assert.deepEqual(events.filter((e) => e.type !== 'instrument'), [{ type: 'error', message: 'AudioContext could not start' }, { type: 'playing', playing: false }, { type: 'playhead', playhead: null }]);
  let fail = true;
  const audition = setupController({ ensureAudio: async () => { if (fail) throw new Error('blocked'); } });
  await audition.controller.auditionNote('bass', 'C2');
  assert.deepEqual(audition.events, [{ type: 'error', message: 'blocked' }]);
  fail = false;
  await audition.controller.auditionNote('lead', 'C4');
  assert.equal(audition.channels.lead.played.length, 1);
  assert.equal(audition.channels.bass.played.length, 0, 'plays through the instrument that was asked');
  assert.equal(audition.channels.lead.played[0].note, 'C4');
  assert.deepEqual(Object.keys(audition.channels.lead.played[0]).sort(), ['accent', 'durationSeconds', 'glideFromPrevious', 'note', 'velocity']);
});

test('AppController: a throwing view listener is routed to the error event, once, and never reaches the publisher', () => {
  const { controller, events } = setupController();
  controller.subscribe(() => { throw new Error('the view crashed'); });
  quietly(() => controller.setIntensity(0.5)); // does not throw
  assert.equal(controller.intensity, 0.5);
  assert.ok(events.some((e) => e.type === 'intensity'), 'the other listeners still heard it');
  assert.deepEqual(events.filter((e) => e.type === 'error'), [{ type: 'error', message: 'the view crashed' }], 'one report, even though the failing listener also failed on the error event');
});

test('AppController: the Player\'s steps and failures come out as controller events; the bar line ends a song that does not loop', async () => {
  const { controller, player, events, state } = setupController();
  await controller.togglePlay();
  events.length = 0;
  player.emit({ type: 'step', step: 3, bar: 5 });
  assert.deepEqual(events, [{ type: 'playhead', playhead: { step: 3, bar: 5, song: state.songPositionAt(5) } }]);
  events.length = 0;
  player.emit({ type: 'bar', bar: 5 });
  assert.deepEqual(events, [], 'a bar line inside the song says nothing');
  player.emit({ type: 'error', laneId: 'lead', stage: 'source', error: new Error('boom') });
  assert.deepEqual(events, [{ type: 'error', message: 'Lead: boom' }]);
  events.length = 0;
  state.setForm({ ...state.form, loop: false });
  player.emit({ type: 'step', step: 0, bar: 10_000 });
  assert.ok(player.isPlaying, 'the display clock alone does not end the song (it pauses in a hidden tab)');
  assert.deepEqual(events, [], 'and a step beyond the song shows nothing');
  player.emit({ type: 'bar', bar: 10_000 });
  assert.ok(!player.isPlaying, 'a song that does not loop has ended at its bar line');
  assert.deepEqual(events.map((e) => e.type), ['playing', 'playhead']);
});

test('AppController.restore evaluates the Strudel text of every instrument saved in Strudel mode; a failure is an error event', async () => {
  const { controller, tracks, events } = setupController();
  tracks.bass.setCode('note("c2 c3")');
  tracks.bass.setSource('strudel');
  tracks.arp.setCode('note("c4"');
  tracks.arp.setSource('strudel');
  events.length = 0;
  await controller.restore();
  assert.deepEqual(tracks.bass.source.eventsBetween(0, 1).map((e) => e.note), ['C2', 'C3'], 'it sounds after a reload');
  tracks.lead.setCode('note("c5")');
  tracks.lead.setSource('strudel');
  assert.equal(tracks.lead.source.eventsBetween(0, 1).length, 0, 'an instrument that was in steps mode was not evaluated');
  const errors = events.filter((e) => e.type === 'error');
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /^Arp: /);
});

test('AppController: a BPM change re-derives every channel\'s synced effects and is persisted', () => {
  const { controller, channels, events, saves, player } = setupController();
  controller.setBpm(150);
  assert.equal(player.bpm, 150);
  assert.equal(controller.bpm, 150);
  for (const id of INSTRUMENT_IDS) {
    const [fx, bpm] = channels[id].applied.fx.at(-1);
    assert.equal(bpm, 150);
    assert.deepEqual(fx, controller.track(id).get('fx'));
  }
  controller.setBpm(9999);
  assert.equal(controller.bpm, MAX_BPM);
  assert.deepEqual(events.map((e) => e.type), ['bpm', 'bpm']);
  assert.equal(saves.at(-1)().bpm, MAX_BPM);
  assert.throws(() => controller.setBpm('fast'), TypeError);
  assert.equal(controller.bpm, MAX_BPM);
  assert.equal(events.length, 2, 'a rejected tempo announces nothing');
});

test('AppController: instrument changes are announced once, persisted, and reach the controller\'s subscribers with their part', () => {
  const { controller, events, saves, tracks } = setupController();
  tracks.lead.setParams({ cutoff: 2222 });
  tracks.arp.setFx({ delaySend: 0.9 });
  assert.deepEqual(events.map((e) => [e.type, e.id, e.part]), [['instrument', 'lead', 'params'], ['instrument', 'arp', 'fx']]);
  assert.equal(saves.length, 2, 'every change schedules a save');
  assert.equal(saves.at(-1)().instruments.lead.params.cutoff, 2222);
  assert.throws(() => controller.track('kazoo'), RangeError);
  assert.equal(controller.track('lead'), tracks.lead);
});

test('AppController: master volume, key, view, face and levels', () => {
  const { controller, master, events, saves } = setupController();
  controller.setMasterVolumeDb(-12);
  assert.equal(master.volume, -12);
  controller.setMasterVolumeDb(100);
  assert.equal(controller.masterVolumeDb, 6);
  assert.throws(() => controller.setMasterVolumeDb(NaN), TypeError);
  controller.setKey({ root: 'A' });
  assert.deepEqual(controller.key, { root: 'A', scaleType: 'aeolian' });
  assert.throws(() => controller.setKey({ scaleType: 'nope' }), RangeError);
  assert.equal(controller.key.scaleType, 'aeolian', 'a bad scale is rejected and the key stays');
  controller.setKey({ scaleType: 'dorian' });
  assert.deepEqual(controller.track('bass').rowNotes(), scalePool({ root: 'A', scaleType: 'dorian' }, controller.track('bass').get('generatorOptions').octave));
  controller.ui.setView('lead');
  controller.ui.setView(MIXER_VIEW);
  controller.ui.setView(SONG_VIEW);
  assert.equal(controller.ui.view, SONG_VIEW);
  assert.throws(() => controller.ui.setView('tape'), RangeError);
  assert.equal(controller.ui.view, SONG_VIEW);
  controller.ui.setFace('lead', 'synth');
  controller.ui.setAdvanced('lead', true);
  assert.deepEqual(controller.levels(), { bass: 0.5, lead: 0.5, arp: 0.5, master: 0.25 });
  assert.deepEqual(events.filter((e) => e.type === 'view').map((e) => e.view), ['lead', MIXER_VIEW, SONG_VIEW]);
  assert.deepEqual(events.filter((e) => e.type === 'face' || e.type === 'advanced'), [{ type: 'face', id: 'lead', face: 'synth' }, { type: 'advanced', id: 'lead', advanced: true }]);
  const saved = saves.at(-1)();
  assert.deepEqual([saved.ui.view, saved.ui.instruments.lead], [SONG_VIEW, { face: 'synth', advanced: true }], 'the screen state is persisted too');
});

test('AppController: a key or progression change gives the linked instruments new music in it', () => {
  const { controller, tracks } = setupController();
  const bars = (id) => tracks[id].pattern.bars;
  controller.setProgression([0, 3, 4, 0, 5]);
  assert.deepEqual(INSTRUMENT_IDS.map(bars), [5, 5, 5]);
  tracks.lead.relink(false);
  controller.setProgression([0, 3]);
  assert.deepEqual(INSTRUMENT_IDS.map(bars), [2, 5, 2]);
  const before = JSON.stringify(tracks.bass.pattern.toJSON());
  controller.setKey({ root: 'F#' });
  assert.notEqual(JSON.stringify(tracks.bass.pattern.toJSON()), before);
  assert.throws(() => controller.setProgression([]), RangeError);
  assert.deepEqual(controller.progression, [0, 3]);
});

test('AppController song settings: intensity, swing and form are applied, persisted and announced; numbers are strict', () => {
  const { controller, player, events, saves, state } = setupController();
  controller.setIntensity(0.4);
  controller.setIntensity(7);
  assert.equal(controller.intensity, 1);
  assert.throws(() => controller.setIntensity(NaN), TypeError);
  controller.setSwing(0.3);
  assert.equal(player.swing, 0.3);
  controller.setSwing(5);
  assert.equal(controller.swing, MAX_SWING, 'swing is limited');
  assert.throws(() => controller.setSwing('x'), TypeError);
  const form = { ...controller.form, loopFrom: 3, loop: false };
  controller.setForm(form);
  assert.deepEqual([controller.form.loopFrom, controller.form.loop], [3, false]);
  assert.deepEqual(events.map((e) => e.type), ['intensity', 'intensity', 'swing', 'swing', 'form']);
  const saved = saves.at(-1)();
  assert.deepEqual([saved.intensity, saved.swing, saved.form.loopFrom], [1, MAX_SWING, 3]);
  assert.equal(state.songPositionAt(0).sectionIndex, 0);
  assert.equal(state.songPositionAt(10_000), null, 'a song that does not loop ends');
});

test('AppController intensity gating: an instrument below its threshold is silent in the source, and only there', () => {
  const { controller, tracks, channels } = setupController();
  const sounds = (id, bar = 14) => tracks[id].source.eventsBetween(bar, bar + 1).length > 0;
  tracks.lead.setMinIntensity(0.6);
  tracks.arp.setMinIntensity(0.3);
  controller.setIntensity(1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, true, true], 'section 3 plays every instrument at full intensity');
  controller.setIntensity(0.5);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, false, true]);
  controller.setIntensity(0.2);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, false, false]);
  controller.setIntensity(0);
  tracks.bass.setMinIntensity(0.1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [false, false, false]);
  assert.ok(INSTRUMENT_IDS.every((id) => channels[id].applied.mixer.length === 0), 'the mixer is not involved: intensity gates the source only');
});

test('AppController: playback follows the form; an instrument sounds only in sections where it is active', () => {
  const { controller, tracks, state } = setupController();
  // standard form: bars 0-3 bass only, 4-11 bass+arp, 12-19 all three, 20-23 arp only, 24-31 bass+lead
  const active = (id, bar) => tracks[id].source.eventsBetween(bar, bar + 1).length > 0;
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 1)), [true, false, false]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 5)), [true, false, true]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 21)), [false, false, true]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 26)), [true, true, false]);
  controller.setIntensity(1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 14)), [true, true, true]);
  const loops = state.songPositionAt(32 + 5);
  assert.equal(loops.sectionIndex, 1, 'the song loops back to the loop section');
});

test('AppController.loadPatch applies a patch to one instrument; a file that is not a patch is an error event and changes nothing', () => {
  const { controller, tracks, events } = setupController();
  tracks.lead.setParams({ cutoff: 1500 });
  const file = JSON.parse(JSON.stringify(tracks.lead.exportPatch()));
  events.length = 0;
  controller.loadPatch('bass', file);
  assert.equal(tracks.bass.get('params').cutoff, 1500);
  const before = JSON.stringify(tracks.arp.state.params);
  controller.loadPatch('arp', { nope: true });
  assert.equal(JSON.stringify(tracks.arp.state.params), before);
  assert.deepEqual(events.filter((e) => e.type === 'error'), [{ type: 'error', message: 'Arp: That file is not a Synth Lab patch.' }]);
});

test('AppController.loadPatch reports only a PatchFormatError; anything else is a bug and propagates', () => {
  const { controller, tracks, events } = setupController();
  tracks.lead.loadPatch = () => { throw new TypeError('a bug'); };
  assert.throws(() => controller.loadPatch('lead', {}), TypeError);
  assert.deepEqual(events.filter((e) => e.type === 'error'), []);
});

test('AppController.snapshot is a complete session and dispose stops listening and persisting', () => {
  const { controller, saves, tracks, player, events } = setupController();
  const snapshot = controller.snapshot();
  assert.deepEqual(Object.keys(snapshot.instruments), INSTRUMENT_IDS);
  assert.deepEqual(Object.keys(snapshot.ui), ['view', 'instruments']);
  assert.deepEqual(serializeSession(hydrateSession(JSON.parse(JSON.stringify(serializeSession(snapshot))))), serializeSession(snapshot));
  tracks.bass.editStep(1, { on: true });
  assert.equal(saves.length, 1, 'one step edit is one save request');
  controller.dispose();
  tracks.bass.editStep(2, { on: true });
  player.emit({ type: 'position', step: 0, bar: 0 });
  assert.equal(saves.length, 1);
  assert.ok(!events.some((e) => e.type === 'position'), 'a disposed controller no longer republishes the player');
});
