import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PatternStore } from '../src/app/pattern-store.js';
import { createEmitter } from '../src/app/emitter.js';
import { hydrateSession, serializeSession, SessionStore, SESSION_VERSION, MIXER_VIEW, SONG_VIEW } from '../src/app/session-store.js';
import { SongState } from '../src/app/song-state.js';
import { Instrument } from '../src/app/instrument.js';
import { createTrack } from '../src/app/track.js';
import { EvolvePolicy } from '../src/app/evolve-policy.js';
import { AppController } from '../src/app/app-controller.js';
import { createLocalStore } from '../src/infra/local-store.js';
import { StepPattern } from '../src/domain/step-pattern.js';
import { defaultInstrument, INSTRUMENT_IDS } from '../src/domain/instrument-defaults.js';
import { scalePool } from '../src/domain/theory.js';
import { standardForm } from '../src/domain/form.js';
import { MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { defaultFxParams } from '../src/domain/fx-params.js';

const KEY = { root: 'C', scaleType: 'aeolian' };

test('emitter: subscribe, emit, unsubscribe; one throwing listener does not starve the others', () => {
  const emitter = createEmitter();
  const seen = [];
  const off = emitter.subscribe((x) => seen.push(x));
  emitter.emit(1);
  off();
  emitter.emit(2);
  assert.deepEqual(seen, [1]);
  emitter.subscribe(() => { throw new Error('first listener broke'); });
  emitter.subscribe((x) => seen.push(x));
  assert.throws(() => emitter.emit(3), /first listener broke/);
  assert.deepEqual(seen, [1, 3]);
});

test('PatternStore: get, set, edit, subscribe', () => {
  const store = new PatternStore();
  const heard = [];
  const off = store.subscribe((p) => heard.push(p));
  store.edit((p) => p.set(0, { on: true }));
  assert.ok(store.get().step(0).on);
  const next = new StepPattern();
  store.set(next);
  assert.equal(store.get(), next);
  assert.equal(heard.length, 2);
  off();
  store.set(new StepPattern());
  assert.equal(heard.length, 2);
});

// ---------- session v2

test('hydrateSession: nothing, garbage and the old v1 format all give the complete defaults', () => {
  for (const saved of [null, undefined, 42, 'x', {}, { bpm: 90, params: {}, pattern: [] }, { version: 1, bpm: 90 }]) {
    const s = hydrateSession(saved);
    assert.equal(s.bpm, 124);
    assert.deepEqual(s.key, KEY);
    assert.equal(s.view, 'bass');
    assert.deepEqual(Object.keys(s.instruments), INSTRUMENT_IDS);
    assert.ok(INSTRUMENT_IDS.every((id) => !s.instruments[id].pattern.isEmpty()));
  }
});

test('hydrateSession sanitises every field and round-trips through serializeSession', () => {
  const base = hydrateSession(null);
  base.instruments.lead.params.cutoff = 3000;
  base.instruments.lead.advanced = true;
  base.instruments.lead.source = 'strudel';
  base.instruments.lead.code = 'note("c3")';
  base.instruments.arp.mixer = { volumeDb: -12, pan: 0.5, mute: true, solo: false };
  base.instruments.bass.evolve = { enabled: true, everyBars: 4, probability: 0.5 };
  base.instruments.bass.locked = true;
  base.key = { root: 'F#', scaleType: 'dorian' };
  base.progression = [0, 3, 4, 6];
  base.intensity = 0.4;
  base.swing = 0.2;
  base.form = { ...standardForm(), loopFrom: 2, loop: false };
  base.view = SONG_VIEW;
  base.bpm = 150;
  const json = JSON.parse(JSON.stringify(serializeSession(base)));
  assert.equal(json.version, SESSION_VERSION);
  assert.ok(!('name' in json.instruments.bass), 'names and colours are not persisted');
  const again = hydrateSession(json);
  assert.deepEqual(serializeSession(again), serializeSession(base));
  assert.equal(again.instruments.lead.params.cutoff, 3000);
  assert.equal(again.instruments.lead.source, 'strudel');
  assert.deepEqual([again.progression, again.intensity, again.swing, again.view], [[0, 3, 4, 6], 0.4, 0.2, SONG_VIEW]);
  assert.deepEqual([again.form.loopFrom, again.form.loop], [2, false]);
  const shorter = hydrateSession({ ...json, progression: [0, 3, 4] });
  assert.equal(shorter.instruments.bass.pattern.bars, 3, 'a linked instrument has one bar per bar of the song progression');
  assert.equal(shorter.instruments.bass.edited.length, 3);

  const messy = hydrateSession({
    version: SESSION_VERSION, bpm: 9999, key: { root: 'H', scaleType: 'nope' }, view: 'tape', masterDb: 99,
    instruments: { bass: { params: { cutoff: 'x' }, pattern: 5 }, lead: 'junk' },
  });
  assert.equal(messy.bpm, MAX_BPM);
  assert.deepEqual(messy.key, KEY);
  assert.equal(messy.view, 'bass');
  assert.equal(messy.masterDb, 6);
  assert.equal(hydrateSession({ version: SESSION_VERSION, bpm: 1 }).bpm, MIN_BPM);
  assert.ok(!messy.instruments.bass.pattern.isEmpty());
  assert.deepEqual([messy.intensity, messy.swing, messy.progression.length > 0], [1, 0, true], 'missing song fields fall back to defaults');
  assert.equal(messy.instruments.lead.name, 'Lead');
});

test('SessionStore: load hydrates from storage; saves are debounced, flush writes at once, cancel drops', () => {
  const written = [];
  const timers = [];
  const store = new SessionStore({
    storage: { load: () => ({ version: SESSION_VERSION, bpm: 90 }), save: (d) => written.push(d) }, delayMs: 300,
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
  store.cancel();
  store.flush();
  assert.equal(written.length, 2, 'a cancelled save is never written');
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
    const blocked = createLocalStore();
    assert.equal(blocked.load(), null);
    blocked.save({ a: 1 });
    assert.equal(blocked.load(), null);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
  assert.equal(createLocalStore('k', null).load(), null, 'no backend and no localStorage: a no-op store');
});

// ---------- instrument model

test('Instrument: setters sanitise, announce the changed part, and keep one owner of the pattern', () => {
  const instrument = new Instrument('bass', defaultInstrument('bass'));
  const parts = [];
  instrument.subscribe((part) => parts.push(part));
  instrument.setParams({ cutoff: 99999, waveform: 'noise' });
  assert.equal(instrument.state.params.cutoff, 10000);
  assert.equal(instrument.state.params.waveform, 'sawtooth');
  instrument.setFx({ delayMix: 0.5, delayDivision: '1/7' });
  assert.equal(instrument.state.fx.delayMix, 0.5);
  assert.equal(instrument.state.fx.delayDivision, '1/8d');
  instrument.setMixer({ mute: true, volumeDb: -99 });
  assert.deepEqual([instrument.state.mixer.mute, instrument.state.mixer.volumeDb], [true, -60]);
  instrument.setGenerator({ density: 5 });
  instrument.setEvolve({ everyBars: 4, enabled: true });
  instrument.setFace('synth');
  instrument.setSource('strudel');
  instrument.setAdvanced(1);
  instrument.setLocked(true);
  instrument.setCode('note("c2")');
  instrument.setLinked(false);
  instrument.setKey({ root: 'D', scaleType: 'nope' });
  instrument.setProgression([0, 9, 4]);
  instrument.setMinIntensity(7);
  instrument.patternStore.edit((p) => p.set(1, { on: true }));
  instrument.setEdited([true, true, true]);
  assert.deepEqual(parts, ['params', 'fx', 'mixer', 'generator', 'evolve', 'face', 'source', 'advanced', 'locked', 'code', 'linked', 'key', 'progression', 'minIntensity', 'pattern', 'edited']);
  assert.deepEqual([instrument.state.linked, instrument.state.key.root, instrument.state.key.scaleType, instrument.state.minIntensity], [false, 'D', 'aeolian', 1], 'a bad scale is repaired, the threshold clamped');
  assert.equal(instrument.state.progression.length, 3);
  assert.ok(instrument.state.progression.every((d) => d >= 0 && d <= 6), 'degrees are repaired into the scale');
  assert.deepEqual(instrument.state.edited, [true, true, true, false], 'edited has one flag per bar of the pattern');
  assert.equal(instrument.state.generator.density, 1);
  assert.equal(instrument.state.evolve.everyBars, 4);
  assert.deepEqual([instrument.state.face, instrument.state.source, instrument.state.advanced, instrument.state.locked], ['synth', 'strudel', true, true]);
  assert.equal(instrument.state.pattern, instrument.patternStore.get(), 'the state shows the live pattern');
  assert.throws(() => instrument.setFace('both'), RangeError);
  assert.throws(() => instrument.setSource('tape'), RangeError);
  assert.equal(instrument.state.face, 'synth');
  instrument.state.params.cutoff = 1;
  assert.equal(instrument.state.params.cutoff, 10000, 'state is a snapshot, not a handle');
});

test('EvolvePolicy varies the pattern in the key; a locked instrument and edited bars are left alone', () => {
  const song = new SongState();
  const instrument = new Instrument('bass', defaultInstrument('bass', song));
  instrument.setEvolve({ probability: 1 });
  let n = 0;
  const policy = new EvolvePolicy({ instrument, song, randomSeed: () => ++n * 31 });
  const before = instrument.patternStore.get();
  const heard = [];
  instrument.patternStore.subscribe((p) => heard.push(p));
  policy.evolve();
  assert.notEqual(instrument.patternStore.get(), before);
  assert.notDeepEqual(instrument.patternStore.get().toJSON(), before.toJSON());
  assert.equal(heard.length, 1);
  instrument.setLocked(true);
  const frozen = instrument.patternStore.get();
  policy.evolve();
  assert.equal(instrument.patternStore.get(), frozen);
  instrument.setLocked(false);

  song.setKey({ root: 'D', scaleType: 'ionian' });
  const pool = new Set(scalePool({ root: 'D', scaleType: 'ionian' }, instrument.state.generator.octave));
  const old = new Set(before.usedNotes());
  for (let i = 0; i < 10; i++) policy.evolve();
  const added = instrument.patternStore.get().usedNotes().filter((note) => !old.has(note));
  assert.ok(added.length > 0 && added.every((note) => pool.has(note)), 'new notes come from the key the instrument follows');

  instrument.setEdited([true, false, false, false]);
  const edited = instrument.patternStore.get().bar(0).map((step) => ({ ...step }));
  for (let i = 0; i < 6; i++) policy.evolve();
  assert.deepEqual(instrument.patternStore.get().bar(0), edited, 'an edited bar is not evolved');
});

// ---------- controller

function setupController(overrides = {}) {
  const calls = [];
  const player = {
    isPlaying: false, bpm: 124, swing: 0,
    setSwing(swing) { this.swing = swing; },
    async start() { this.isPlaying = true; calls.push('start'); },
    stop() { this.isPlaying = false; calls.push('stop'); },
    setBpm(bpm) { if (typeof bpm !== 'number' || Number.isNaN(bpm)) throw new TypeError('bpm'); this.bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)); },
  };
  const initial = hydrateSession(null);
  const song = new SongState(initial);
  const tracks = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, createTrack(id, initial.instruments[id], song)]));
  const channels = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, {
    applied: { params: [], fx: [], mixer: [] }, played: [],
    playNote(n) { this.played.push(n); },
    applyParams(p) { this.applied.params.push(p); },
    applyFx(fx, bpm) { this.applied.fx.push([fx, bpm]); },
    applyMixer(m) { this.applied.mixer.push(m); },
    level: () => 0.5,
  }]));
  const master = { volume: null, setVolume(db) { this.volume = db; }, level: () => 0.25 };
  const saves = [];
  const session = { scheduleSave: (getSnapshot) => saves.push(getSnapshot) };
  const controller = new AppController({
    player, tracks, channels, master, song, session, initial,
    ensureAudio: async () => calls.push('ensureAudio'), ...overrides,
  });
  const events = [];
  controller.subscribe((e) => events.push(e));
  return { controller, player, tracks, channels, master, saves, events, calls, initial, song };
}

test('AppController: construction applies the tempo, master volume and the mixer rules to the audio', () => {
  const { player, master, channels, initial } = setupController();
  assert.equal(player.bpm, initial.bpm);
  assert.equal(master.volume, initial.masterDb);
  for (const id of INSTRUMENT_IDS) {
    const [applied] = channels[id].applied.mixer;
    assert.deepEqual(applied, { volumeDb: initial.instruments[id].mixer.volumeDb, pan: initial.instruments[id].mixer.pan, audible: true });
  }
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

test('AppController: a failing audio start or audition is reported as an error event, not a rejection', async () => {
  const { controller, player, events } = setupController();
  player.start = async () => { throw new Error('AudioContext could not start'); };
  await controller.togglePlay();
  assert.deepEqual(events.filter((e) => e.type !== 'instrument'), [{ type: 'error', message: 'AudioContext could not start' }, { type: 'playing', playing: false }]);
  let fail = true;
  const audition = setupController({ ensureAudio: async () => { if (fail) throw new Error('blocked'); } });
  await audition.controller.auditionNote('bass', 'C2');
  assert.deepEqual(audition.events, [{ type: 'error', message: 'blocked' }]);
  fail = false;
  await audition.controller.auditionNote('lead', 'C4');
  assert.equal(audition.channels.lead.played.length, 1);
  assert.equal(audition.channels.bass.played.length, 0, 'plays through the instrument that was asked');
  assert.equal(audition.channels.lead.played[0].note, 'C4');
});

test('AppController: a BPM change re-derives every channel\'s synced effects and is persisted', () => {
  const { controller, channels, events, saves, player } = setupController();
  controller.setBpm(150);
  assert.equal(player.bpm, 150);
  assert.equal(controller.bpm, 150);
  for (const id of INSTRUMENT_IDS) {
    const [fx, bpm] = channels[id].applied.fx.at(-1);
    assert.equal(bpm, 150);
    assert.deepEqual(fx, controller.instrument(id).fx);
  }
  controller.setBpm(9999);
  assert.equal(controller.bpm, MAX_BPM);
  assert.deepEqual(events.map((e) => e.type), ['bpm', 'bpm']);
  assert.equal(saves.at(-1)().bpm, MAX_BPM);
  assert.throws(() => controller.setBpm('fast'), TypeError);
  assert.equal(controller.bpm, MAX_BPM);
});

test('AppController: each instrument\'s changes reach its own channel only', () => {
  const { controller, channels, events, saves } = setupController();
  controller.setParams('lead', { cutoff: 2222 });
  assert.equal(channels.lead.applied.params.at(-1).cutoff, 2222);
  assert.equal(channels.bass.applied.params.length, 0);
  controller.setFx('arp', { delayMix: 0.9 });
  assert.equal(channels.arp.applied.fx.at(-1)[0].delayMix, 0.9);
  assert.equal(channels.lead.applied.fx.length, 0);
  assert.deepEqual(events.map((e) => [e.type, e.id, e.part]), [['instrument', 'lead', 'params'], ['instrument', 'arp', 'fx']]);
  assert.equal(saves.length, 2, 'every change schedules a save');
  assert.equal(saves.at(-1)().instruments.lead.params.cutoff, 2222);
  assert.throws(() => controller.setParams('kazoo', {}), RangeError);
});

test('AppController mixer: mute and solo are one state shared by every view, with console rules', () => {
  const { controller, channels, events } = setupController();
  const audible = () => INSTRUMENT_IDS.map((id) => channels[id].applied.mixer.at(-1).audible);
  controller.setMixer('bass', { mute: true });
  assert.deepEqual(audible(), [false, true, true]);
  controller.setMixer('lead', { solo: true });
  assert.deepEqual(audible(), [false, true, false]);
  controller.setMixer('arp', { solo: true });
  assert.deepEqual(audible(), [false, true, true], 'several solos');
  controller.setMixer('bass', { solo: true });
  assert.deepEqual(audible(), [true, true, true], 'solo overrides the channel\'s own mute');
  controller.setMixer('bass', { solo: false, mute: false });
  controller.setMixer('lead', { solo: false });
  controller.setMixer('arp', { solo: false });
  assert.deepEqual(audible(), [true, true, true]);
  controller.setMixer('lead', { volumeDb: -20, pan: -0.7 });
  assert.deepEqual(channels.lead.applied.mixer.at(-1), { volumeDb: -20, pan: -0.7, audible: true });
  assert.equal(controller.instrument('lead').mixer.volumeDb, -20);
  assert.ok(events.every((e) => e.part === 'mixer'));
});

test('AppController: master volume, key, view and levels', () => {
  const { controller, master, events } = setupController();
  controller.setMasterVolume(-12);
  assert.equal(master.volume, -12);
  controller.setMasterVolume(100);
  assert.equal(controller.masterDb, 6);
  controller.setKey({ root: 'A' });
  assert.deepEqual(controller.key, { root: 'A', scaleType: 'aeolian' });
  controller.setKey({ scaleType: 'nope' });
  assert.equal(controller.key.scaleType, 'aeolian', 'a bad scale is repaired');
  controller.setKey({ scaleType: 'dorian' });
  assert.deepEqual(controller.rowNotes('bass'), scalePool({ root: 'A', scaleType: 'dorian' }, controller.instrument('bass').generator.octave));
  controller.selectView('lead');
  controller.selectView(MIXER_VIEW);
  controller.selectView(SONG_VIEW);
  assert.equal(controller.view, SONG_VIEW);
  assert.throws(() => controller.selectView('tape'), RangeError);
  assert.equal(controller.view, SONG_VIEW);
  assert.deepEqual(controller.levels(), { bass: 0.5, lead: 0.5, arp: 0.5, master: 0.25 });
  assert.deepEqual(events.filter((e) => e.type === 'view').map((e) => e.view), ['lead', MIXER_VIEW, SONG_VIEW]);
});

test('AppController song settings: intensity, swing and form are sanitised, applied, persisted and announced', () => {
  const { controller, player, events, saves } = setupController();
  controller.setIntensity(0.4);
  controller.setIntensity(7);
  assert.equal(controller.intensity, 1);
  controller.setSwing(0.3);
  assert.equal(player.swing, 0.3);
  controller.setSwing(5);
  assert.equal(controller.swing, 0.5, 'swing is limited');
  const form = { ...controller.form, loopFrom: 3, loop: false };
  controller.setForm(form);
  assert.deepEqual([controller.form.loopFrom, controller.form.loop], [3, false]);
  assert.deepEqual(events.map((e) => e.type), ['intensity', 'intensity', 'swing', 'swing', 'form']);
  const saved = saves.at(-1)();
  assert.deepEqual([saved.intensity, saved.swing, saved.form.loopFrom], [1, 0.5, 3]);
  assert.equal(controller.positionAt(0).section, 0);
  assert.equal(controller.positionAt(10_000), null, 'a song that does not loop ends');
});

test('AppController intensity gating: an instrument below its threshold is silent in the source, and only there', () => {
  const { controller, tracks, channels } = setupController();
  const sounds = (id, bar = 14) => tracks[id].source.eventsBetween(bar, bar + 1).length > 0;
  controller.setMinIntensity('lead', 0.6);
  controller.setMinIntensity('arp', 0.3);
  controller.setIntensity(1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, true, true], 'section 3 plays every instrument at full intensity');
  controller.setIntensity(0.5);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, false, true]);
  controller.setIntensity(0.2);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [true, false, false]);
  controller.setIntensity(0);
  controller.setMinIntensity('bass', 0.1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => sounds(id)), [false, false, false]);
  assert.ok(INSTRUMENT_IDS.every((id) => channels[id].applied.mixer.at(-1).audible), 'the mixer mute is not involved');
});

test('AppController: playback follows the form; an instrument sounds only in sections where it is active', () => {
  const { controller, tracks } = setupController();
  // standard form: bars 0-3 bass only, 4-11 bass+arp, 12-19 all three, 20-23 arp only, 24-31 bass+lead
  const active = (id, bar) => tracks[id].source.eventsBetween(bar, bar + 1).length > 0;
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 1)), [true, false, false]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 5)), [true, false, true]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 21)), [false, false, true]);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 26)), [true, true, false]);
  controller.setIntensity(1);
  assert.deepEqual(INSTRUMENT_IDS.map((id) => active(id, 14)), [true, true, true]);
  const loops = controller.positionAt(32 + 5);
  assert.equal(loops.section, 1, 'the song loops back to the loop section');
});

test('AppController link / unlink: a linked instrument follows the song, an unlinked one keeps its own key and progression', () => {
  const { controller, tracks } = setupController();
  const bar0Root = (id) => tracks[id].instrument.patternStore.get().bar(0).find((step) => step.on).note;
  assert.deepEqual(controller.context('lead').key, controller.key);
  controller.setLinked('lead', false);
  assert.equal(controller.instrument('lead').linked, false);
  assert.deepEqual(controller.context('lead'), { key: controller.key, progression: controller.progression }, 'unlinking starts from the song');
  controller.setOwnKey('lead', { root: 'F#', scaleType: 'phrygian' });
  controller.setOwnProgression('lead', [0, 4]);
  assert.deepEqual(controller.context('lead'), { key: { root: 'F#', scaleType: 'phrygian' }, progression: [0, 4] });
  assert.equal(tracks.lead.instrument.patternStore.get().bars, 2);
  const pool = new Set(controller.rowNotes('lead'));
  assert.ok(tracks.lead.instrument.patternStore.get().usedNotes().every((note) => pool.has(note)), 'generated in its own scale');

  const own = JSON.stringify(tracks.lead.instrument.patternStore.get().toJSON());
  controller.setKey({ root: 'G' });
  controller.setProgression([0, 3, 4, 0, 5]);
  assert.equal(JSON.stringify(tracks.lead.instrument.patternStore.get().toJSON()), own, 'an unlinked instrument ignores the song');
  assert.equal(tracks.bass.instrument.patternStore.get().bars, 5, 'a linked one follows it');
  assert.equal(controller.instrument('bass').edited.length, 5);
  assert.ok(bar0Root('bass').startsWith('G'), 'and its bass line follows the root of the new key');

  controller.setLinked('lead', true);
  assert.equal(tracks.lead.instrument.patternStore.get().bars, 5, 're-linking brings the song progression back');
  assert.deepEqual(controller.context('lead').key, { root: 'G', scaleType: 'aeolian' });
});

test('AppController: pattern length is the progression length times 16 steps, for the song and for an own progression', () => {
  const { controller, tracks } = setupController();
  for (const length of [1, 3, 8]) {
    controller.setProgression(Array.from({ length }, (_, i) => i % 7));
    assert.equal(tracks.bass.instrument.patternStore.get().length, length * 16);
  }
  controller.setProgression([0, 5, 2, 6]);
  controller.setLinked('arp', false);
  controller.setOwnProgression('arp', [0, 3]);
  assert.equal(tracks.arp.instrument.patternStore.get().length, 32);
  assert.equal(tracks.bass.instrument.patternStore.get().length, 64);
  controller.setLocked('bass', true);
  const lockedNotes = tracks.bass.instrument.patternStore.get().bar(0).map((step) => step.note);
  controller.setProgression([0, 1]);
  assert.equal(tracks.bass.instrument.patternStore.get().length, 32, 'a locked pattern is cut to the progression, not regenerated');
  assert.deepEqual(tracks.bass.instrument.patternStore.get().bar(0).map((step) => step.note), lockedNotes);
});

test('AppController.generate: new seed each press, deterministic from the seed, in the instrument key, locked is left alone', () => {
  const { controller, tracks } = setupController();
  const store = (id) => tracks[id].instrument.patternStore;
  const first = store('lead').get().toJSON();
  const seed = controller.instrument('lead').generator.seed;
  assert.equal(controller.generate('lead'), true);
  const afterOne = controller.instrument('lead').generator.seed;
  assert.notEqual(afterOne, seed, 'Generate draws a new seed');
  assert.notDeepEqual(store('lead').get().toJSON(), first);
  controller.tuneGenerator('lead', { seed });
  assert.deepEqual(store('lead').get().toJSON(), first, 'putting the old seed back gives the old pattern');
  controller.setKey({ root: 'D', scaleType: 'dorian' });
  controller.generate('lead');
  const pool = new Set(controller.rowNotes('lead'));
  assert.ok(store('lead').get().usedNotes().every((note) => pool.has(note)));
  controller.setLocked('lead', true);
  const frozen = store('lead').get();
  const frozenSeed = controller.instrument('lead').generator.seed;
  assert.equal(controller.generate('lead'), false);
  assert.equal(store('lead').get(), frozen);
  assert.equal(controller.instrument('lead').generator.seed, frozenSeed, 'a refused Generate keeps the seed');
  assert.throws(() => controller.generate('kazoo'), RangeError);
});

test('AppController.tuneGenerator regenerates from the seed; every mode works; stepsToCode writes Strudel code', () => {
  const { controller, tracks } = setupController();
  const pattern = () => tracks.bass.instrument.patternStore.get();
  controller.tuneGenerator('bass', { mode: 'pattern', bassPattern: 'eighths', density: 1 });
  assert.equal(pattern().activeCount(), 4 * 8, 'eighths: 8 notes in each of the 4 bars');
  controller.tuneGenerator('bass', { mode: 'arpeggio', arpPattern: 'up16', density: 1 });
  assert.equal(pattern().activeCount(), 4 * 16);
  controller.tuneGenerator('bass', { mode: 'phrase', density: 1 });
  const dense = pattern().activeCount();
  controller.tuneGenerator('bass', { density: 0 });
  assert.ok(pattern().activeCount() < dense, 'a sparser phrase has fewer notes');
  controller.tuneGenerator('bass', { mode: 'nope' });
  assert.equal(controller.instrument('bass').generator.mode, 'pattern', 'a bad mode is repaired');
  controller.setLocked('bass', true);
  const frozen = pattern();
  controller.tuneGenerator('bass', { density: 1 });
  assert.equal(controller.instrument('bass').generator.density, 1, 'the option is remembered');
  assert.equal(pattern(), frozen, 'but a locked pattern stays');
  const code = controller.stepsToCode('lead');
  assert.equal(controller.instrument('lead').code, code);
  assert.match(code, /^\/\/ Lead · phrase · C Aeolian \(minor\)\ncat\(|^\/\/ Lead · phrase · C Aeolian \(minor\)\nnote\("/);
});

test('AppController: a manual edit marks its bar and keeps it through option changes until Generate is pressed again', () => {
  const { controller, tracks } = setupController();
  const bar = (n) => tracks.bass.instrument.patternStore.get().bar(n).map((step) => ({ ...step }));
  controller.editStep('bass', 16 + 3, { on: true, note: 'E3', accent: true, slide: false });
  assert.deepEqual(controller.instrument('bass').edited, [false, true, false, false]);
  const mine = bar(1);
  const other = bar(2);
  controller.tuneGenerator('bass', { bassPattern: 'pulse16', density: 1 });
  assert.deepEqual(bar(1), mine, 'the edited bar stays');
  assert.notDeepEqual(bar(2), other, 'the others follow the new settings');
  controller.setKey({ root: 'E' });
  assert.deepEqual(bar(1), mine, 'also when the key changes');
  controller.generate('bass');
  assert.notDeepEqual(bar(1), mine, 'Generate replaces it');
  assert.deepEqual(controller.instrument('bass').edited, [false, false, false, false]);
});

test('AppController: step edits go through the pattern store; clear empties it', () => {
  const { controller, tracks, events } = setupController();
  controller.editStep('arp', 3, { on: true, note: 'E4', accent: true, slide: true });
  assert.deepEqual(tracks.arp.instrument.patternStore.get().step(3), { on: true, note: 'E4', accent: true, slide: true, len: 1 });
  assert.ok(events.some((e) => e.type === 'instrument' && e.id === 'arp' && e.part === 'pattern'));
  assert.throws(() => controller.editStep('arp', 99, { on: true }), RangeError);
  controller.clearPattern('arp');
  assert.ok(tracks.arp.instrument.patternStore.get().isEmpty());
  assert.deepEqual(controller.instrument('arp').edited, [true, true, true, true], 'a cleared pattern is all hand-made');
});

test('AppController: evolve settings reach the instrument\'s EvolvingSource; sources switch per instrument', async () => {
  const { controller, tracks } = setupController();
  controller.setEvolve('bass', { enabled: true, everyBars: 4 });
  assert.equal(tracks.bass.evolving.enabled, true);
  assert.equal(tracks.bass.evolving.everyBars, 4);
  assert.equal(tracks.lead.evolving.enabled, false, 'other instruments are untouched');
  const stepsEvents = tracks.bass.source.eventsBetween(0, 1);
  assert.ok(stepsEvents.length > 0);
  controller.setCode('bass', 'note("c2 c3")');
  controller.setSource('bass', 'strudel');
  assert.deepEqual(tracks.bass.source.eventsBetween(0, 1), [], 'Strudel mode before the code is evaluated is silent');
  assert.deepEqual(await controller.evaluateCode('bass'), { ok: true });
  assert.deepEqual(tracks.bass.source.eventsBetween(0, 1).map((e) => e.note), ['C2', 'C3']);
  assert.ok(tracks.lead.source.eventsBetween(14, 15).length > 0 && tracks.lead.instrument.state.source === 'steps');
  controller.setCode('bass', 'note("c2"');
  assert.equal((await controller.evaluateCode('bass')).ok, false);
  assert.equal(tracks.bass.source.eventsBetween(0, 1).length, 2, 'the last good pattern keeps playing');
  controller.setSource('bass', 'steps');
  assert.deepEqual(tracks.bass.source.eventsBetween(0, 1).map((e) => e.note), stepsEvents.map((e) => e.note));
});

test('AppController: evolving while playing replaces the pattern at bar lines', () => {
  const { controller, tracks } = setupController();
  controller.setEvolve('bass', { enabled: true, everyBars: 1, probability: 1 });
  const before = JSON.stringify(tracks.bass.instrument.patternStore.get().toJSON());
  for (let tick = 0; tick < 3 * 16; tick++) tracks.bass.source.eventsBetween(tick / 16, (tick + 1) / 16);
  assert.notEqual(JSON.stringify(tracks.bass.instrument.patternStore.get().toJSON()), before);
});

test('AppController.snapshot is a complete session and dispose stops persisting', () => {
  const { controller, saves, tracks } = setupController();
  const snapshot = controller.snapshot();
  assert.deepEqual(Object.keys(snapshot.instruments), INSTRUMENT_IDS);
  assert.deepEqual(serializeSession(hydrateSession(JSON.parse(JSON.stringify(serializeSession(snapshot))))), serializeSession(snapshot));
  tracks.bass.instrument.patternStore.edit((p) => p.set(1, { on: true }));
  assert.equal(saves.length, 1);
  controller.dispose();
  tracks.bass.instrument.patternStore.edit((p) => p.set(2, { on: true }));
  assert.equal(saves.length, 1);
  assert.deepEqual(defaultFxParams().delaySync, true);
});
