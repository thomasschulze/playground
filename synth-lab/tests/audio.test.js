import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeTone, nodesOf } from './helpers/fake-tone.js';
import { AcidVoice } from '../src/audio/acid-voice.js';
import { ChannelStrip, REVERB_DEBOUNCE_MS } from '../src/audio/channel-strip.js';
import { InstrumentChannel } from '../src/audio/channel.js';
import { MasterBus } from '../src/audio/master-bus.js';
import { floorToSilence } from '../src/domain/mixer-state.js';
import { Player, toPlayableNotes, STEP_NOTATION } from '../src/audio/player.js';
import { toVoiceOptions, oscillatorOptions, envelopeOctaves, noteVelocity, filterQ, MAX_ENV_OCTAVES } from '../src/audio/voice-mapping.js';
import { defaultSynthParams } from '../src/domain/synth-params.js';
import { defaultFxParams, toFxSettings, MAX_DELAY_SECONDS } from '../src/domain/fx-params.js';
import { cycleSeconds, MIN_BPM, MAX_BPM } from '../src/domain/timing.js';
import { MAX_SWING } from '../src/domain/song.js';
import { syncedSeconds } from '../src/domain/tempo-sync.js';

const note = ({ time, duration, slide, ...extra } = {}) => ({ note: 'C2', durationSeconds: duration ?? 0.2, startTimeSeconds: time ?? 1, velocity: 0.7, accent: 0, glideFromPrevious: slide ?? false, ...extra });

// ---------- voice mapping

test('voice mapping: 24 dB lowpass, env mod in octaves, accent deepens the sweep and raises the level', () => {
  const p = defaultSynthParams();
  const o = toVoiceOptions({ ...p, cutoff: 500, decay: 0.3, envMod: 0.5, tuning: 2 });
  assert.equal(o.filter.type, 'lowpass');
  assert.equal(o.filter.rolloff, -24);
  assert.equal(o.filterEnvelope.baseFrequency, 500);
  assert.equal(o.filterEnvelope.decay, 0.3);
  assert.equal(o.filterEnvelope.sustain, 0);
  assert.equal(o.filterEnvelope.octaves, 0.5 * MAX_ENV_OCTAVES);
  assert.equal(o.detune, 200);
  assert.ok(filterQ(1) > filterQ(0));
  assert.ok(envelopeOctaves({ ...p, accentAmount: 1 }, 1) > envelopeOctaves({ ...p, accentAmount: 1 }, 0));
  assert.equal(envelopeOctaves({ ...p, accentAmount: 0 }, 1), envelopeOctaves({ ...p, accentAmount: 0 }, 0), 'the Accent knob at 0 switches the accent off');
  assert.ok(noteVelocity(0.7, 1, { ...p, accentAmount: 1 }) > noteVelocity(0.7, 0, { ...p, accentAmount: 1 }));
  assert.ok(noteVelocity(0.99, 1, { ...p, accentAmount: 1 }) <= 1);
  assert.deepEqual(oscillatorOptions({ ...p, waveform: 'square', unisonSpreadCents: 0 }), { type: 'square' });
  assert.deepEqual(oscillatorOptions({ ...p, waveform: 'sawtooth', unisonSpreadCents: 12 }), { type: 'fatsawtooth', count: 2, spread: 12 });
});

// ---------- the voice

test('AcidVoice: a normal note opens the gate with accent-boosted velocity and deeper filter envelope', () => {
  const tone = createFakeTone();
  const voice = new AcidVoice(tone, { ...defaultSynthParams(), accentAmount: 1, envMod: 0.4 });
  voice.playNote(note({ time: 1 }));
  voice.playNote(note({ time: 2, accent: 1 }));
  const [plain, accented] = nodesOf(tone, 'MonoSynth')[0].calls;
  assert.equal(plain.call, 'attackRelease');
  assert.equal(plain.velocity, 0.7);
  assert.ok(accented.velocity > plain.velocity, 'accent boosts the velocity');
  assert.ok(accented.octaves > plain.octaves, 'accent opens the filter further');
  assert.equal(plain.portamento, 0, 'no glide on a normal note');
});

test('AcidVoice: a slid note glides with setNote and does not re-trigger while the gate is open', () => {
  const tone = createFakeTone();
  const voice = new AcidVoice(tone, { ...defaultSynthParams(), slideSeconds: 0.12 });
  voice.playNote(note({ time: 1, duration: 0.5 }));
  voice.playNote(note({ note: 'G2', time: 1.25, slide: true }));
  const calls = nodesOf(tone, 'MonoSynth')[0].calls;
  assert.deepEqual(calls.map((c) => c.call), ['attackRelease', 'setNote']);
  assert.equal(calls[1].note, 'G2');
  assert.equal(calls[1].time, 1.25);
  assert.equal(calls[1].portamento, 0.12, 'the glide time is the Slide knob');
});

test('AcidVoice: a slide with no open gate is played as a normal note', () => {
  const tone = createFakeTone();
  const voice = new AcidVoice(tone, defaultSynthParams());
  voice.playNote(note({ slide: true }));
  voice.playNote(note({ note: 'D2', time: 1.5, slide: true })); // the first gate (1 .. 1.2) is long closed
  const calls = nodesOf(tone, 'MonoSynth')[0].calls;
  assert.deepEqual(calls.map((c) => c.call), ['attackRelease', 'attackRelease']);
  voice.releaseAll();
  voice.playNote(note({ time: 3, duration: 1 }));
  voice.releaseAll();
  voice.playNote(note({ time: 3.5, slide: true }));
  assert.deepEqual(calls.map((c) => c.call).slice(-2), ['release', 'attackRelease'], 'releaseAll forgets the open gate');
});

test('AcidVoice: portamento mode "always" glides every note, "slide" only slid ones', () => {
  const tone = createFakeTone();
  const voice = new AcidVoice(tone, { ...defaultSynthParams(), portamentoMode: 'always', slideSeconds: 0.2 });
  voice.playNote(note());
  voice.applyParams({ ...defaultSynthParams(), portamentoMode: 'slide', slideSeconds: 0.2 });
  voice.playNote(note({ time: 5 }));
  const calls = nodesOf(tone, 'MonoSynth')[0].calls;
  assert.equal(calls[0].portamento, 0.2);
  assert.equal(calls[1].portamento, 0);
});

test('AcidVoice: applyParams only swaps the oscillator when its type changed; vibrato and drive follow the params', () => {
  const tone = createFakeTone();
  const voice = new AcidVoice(tone, defaultSynthParams());
  const synth = nodesOf(tone, 'MonoSynth')[0];
  voice.applyParams({ ...defaultSynthParams(), cutoff: 900 });
  assert.ok(!('oscillator' in synth.setCalls.at(-1)), 'a knob turn leaves the oscillator alone');
  assert.equal(synth.setCalls.at(-1).filterEnvelope.baseFrequency, 900);
  voice.applyParams({ ...defaultSynthParams(), waveform: 'square' });
  assert.deepEqual(synth.setCalls.at(-1).oscillator, { type: 'square' });
  voice.applyParams({ ...defaultSynthParams(), waveform: 'square', vibratoDepth: 0.5, drive: 0.3 });
  assert.equal(nodesOf(tone, 'Vibrato')[0].setCalls.at(-1).wet, 1);
  assert.equal(nodesOf(tone, 'Distortion')[0].setCalls.at(-1).distortion, 0.3);
  assert.equal(voice.output, nodesOf(tone, 'Distortion')[0]);
  voice.dispose();
  assert.ok(tone.nodes.every((n) => n.disposed));
});

test('AcidVoice: time defaults to now', () => {
  const tone = createFakeTone();
  tone.now = () => 7;
  new AcidVoice(tone, defaultSynthParams()).playNote({ note: 'C2', durationSeconds: 0.1, velocity: 0.7, accent: 0, glideFromPrevious: false });
  assert.equal(nodesOf(tone, 'MonoSynth')[0].calls[0].time, 7);
});

// ---------- fx mapping and channel strip

test('toFxSettings: synced times follow the tempo, free times do not', () => {
  const fx = { ...defaultFxParams(), delaySync: true, delayDivision: '1/8', reverbSync: true, reverbLength: '1bar', reverbPreDivision: '1/16' };
  const at120 = toFxSettings(fx, 120);
  assert.equal(at120.delayTimeSeconds, 0.25);
  assert.equal(at120.reverbDecaySeconds, 2);
  assert.equal(at120.reverbPreDelaySeconds, 0.125);
  const at60 = toFxSettings(fx, 60);
  assert.equal(at60.delayTimeSeconds, 0.5);
  assert.equal(at60.reverbDecaySeconds, 4);
  const free = toFxSettings({ ...fx, delaySync: false, delayTimeMs: 330, reverbSync: false, reverbDecaySeconds: 3.3, reverbPreDelayMs: 40 }, 60);
  assert.deepEqual([free.delayTimeSeconds, free.reverbDecaySeconds, free.reverbPreDelaySeconds], [0.33, 3.3, 0.04]);
  assert.equal(toFxSettings({ ...fx, delayDivision: '1/2' }, MIN_BPM).delayTimeSeconds, Math.min(MAX_DELAY_SECONDS, syncedSeconds('1/2', MIN_BPM)));
});

/** A strip with manual timers so debounce can be driven by the test. */
function setupStrip(fx = defaultFxParams(), bpm = 120) {
  const tone = createFakeTone();
  const timers = [];
  const master = { input: { kind: 'masterInput' } };
  const strip = new ChannelStrip(tone, { master, fx, bpm, timers: {
    schedule: (fn, ms) => { timers.push({ fn, ms, cancelled: false }); return timers.length - 1; },
    cancelTimer: (id) => { if (id !== null && timers[id]) timers[id].cancelled = true; },
  } });
  const run = () => timers.filter((t) => !t.cancelled).forEach((t) => { t.cancelled = true; t.fn(); });
  return { tone, strip, timers, run, master, reverb: () => nodesOf(tone, 'Reverb')[0], delay: () => nodesOf(tone, 'FeedbackDelay')[0] };
}

test('ChannelStrip builds input -> sends -> pan -> fader -> gate -> master, with a meter', () => {
  const { tone, strip, master } = setupStrip();
  const [input, dry, delaySend, reverbSend, gateNode] = nodesOf(tone, 'Gain');
  const [pan] = nodesOf(tone, 'Panner');
  const [volume] = nodesOf(tone, 'Volume');
  assert.equal(strip.input, input);
  assert.deepEqual(input.connections, [dry, delaySend, reverbSend]);
  assert.ok(dry.connections.includes(pan));
  assert.deepEqual(delaySend.connections, [nodesOf(tone, 'FeedbackDelay')[0]]);
  assert.deepEqual(nodesOf(tone, 'FeedbackDelay')[0].connections, [nodesOf(tone, 'Filter')[0]]);
  assert.ok(nodesOf(tone, 'Filter')[0].connections.includes(pan));
  assert.ok(nodesOf(tone, 'Reverb')[0].connections.includes(pan));
  assert.deepEqual(pan.connections, [volume]);
  assert.deepEqual(volume.connections, [gateNode], 'the mute/solo gate follows the fader');
  assert.ok(gateNode.connections.includes(master.input) && gateNode.connections.includes(nodesOf(tone, 'Meter')[0]));
  assert.equal(strip.level(), 0.25);
});

test('ChannelStrip.applyMixer: fader in dB (bottom = silence), pan, and the mute/solo gate', () => {
  const { tone, strip } = setupStrip();
  const volume = nodesOf(tone, 'Volume')[0];
  const pan = nodesOf(tone, 'Panner')[0];
  const gate = nodesOf(tone, 'Gain')[4];
  strip.applyMixer({ volumeDb: -6, pan: -0.5, audible: true });
  assert.deepEqual([volume.volume.value, pan.pan.value, gate.gain.value], [-6, -0.5, 1]);
  strip.applyMixer({ volumeDb: -60, pan: 0.25, audible: false });
  assert.equal(volume.volume.value, -Infinity);
  assert.equal(gate.gain.value, 0);
  assert.equal(floorToSilence(-60), -Infinity);
  assert.equal(floorToSilence(-59.9), -59.9);
});

test('ChannelStrip.applyFx: delay time follows the tempo at once, sends and feedback are set', () => {
  const { strip, delay, tone } = setupStrip({ ...defaultFxParams(), delaySync: true, delayDivision: '1/8', delaySend: 0.4, delayFeedback: 0.5 }, 120);
  assert.equal(delay().delayTime.value, 0.25);
  const fx = { ...defaultFxParams(), delaySync: true, delayDivision: '1/8', delaySend: 0.4, delayFeedback: 0.5, delayTone: 2000 };
  strip.applyFx(fx, 60);
  assert.equal(delay().delayTime.value, 0.5, 'half the tempo, twice the delay time');
  assert.equal(delay().feedback.value, 0.5);
  assert.equal(nodesOf(tone, 'Gain')[2].gain.value, 0.4);
  assert.equal(nodesOf(tone, 'Filter')[0].frequency.value, 2000);
  strip.applyFx({ ...fx, delaySync: false, delayTimeMs: 300 }, 60);
  assert.equal(delay().delayTime.value, 0.3);
});

test('ChannelStrip: reverb regeneration is debounced and only for real changes', () => {
  const fx = { ...defaultFxParams(), reverbSync: true, reverbLength: '1bar', reverbPreDivision: '1/16' };
  const { strip, timers, run, reverb } = setupStrip(fx, 120);
  strip.applyFx(fx, 120);
  assert.equal(timers.length, 0, 'nothing changed: no regeneration scheduled');
  // a burst of tempo changes (dragging the BPM) -> one regeneration for the last value
  for (const bpm of [118, 116, 114, 112, 100]) strip.applyFx(fx, bpm);
  assert.equal(timers.length, 5);
  assert.ok(timers.slice(0, 4).every((t) => t.cancelled), 'earlier timers are cancelled');
  assert.ok(timers.every((t) => t.ms === REVERB_DEBOUNCE_MS));
  assert.deepEqual(reverb().generations, [], 'nothing is regenerated while the value is still moving');
  run();
  assert.deepEqual(reverb().generations.map(([k]) => k), ['preDelay', 'decay']);
  assert.ok(Math.abs(reverb().decay - 2.4) < 1e-9, '1 bar at 100 BPM = 2.4 s');
  assert.ok(Math.abs(reverb().preDelay - 0.15) < 1e-9);
  // same values again: no new generation
  strip.applyFx(fx, 100);
  run();
  assert.equal(reverb().generations.length, 2);
  // only the decay changes -> only the decay setter runs
  strip.applyFx({ ...fx, reverbSync: false, reverbDecaySeconds: 5, reverbPreDelayMs: 150 }, 100);
  run();
  assert.deepEqual(reverb().generations.slice(2), [['decay', 5]]);
});

test('ChannelStrip.dispose cancels a pending reverb regeneration and frees every node', () => {
  const fx = defaultFxParams();
  const { strip, timers, tone } = setupStrip(fx, 120);
  strip.applyFx(fx, 90);
  strip.applyFx(fx, 70);
  strip.dispose();
  assert.ok(timers.at(-1).cancelled);
  assert.ok(tone.nodes.every((n) => n.disposed));
});

test('ChannelStrip with the default timers regenerates once after the debounce', async () => {
  const tone = createFakeTone();
  const strip = new ChannelStrip(tone, { master: { input: {} }, fx: defaultFxParams(), bpm: 120 }); // no timers given: the real ones
  strip.applyFx(defaultFxParams(), 100);
  strip.applyFx(defaultFxParams(), 90);
  await new Promise((resolve) => setTimeout(resolve, REVERB_DEBOUNCE_MS + 80));
  assert.equal(nodesOf(tone, 'Reverb')[0].generations.length, 2);
});

test('InstrumentChannel wires voice -> strip and forwards everything', () => {
  const tone = createFakeTone();
  const master = { input: {} };
  const channel = new InstrumentChannel(tone, { master, params: defaultSynthParams(), fx: defaultFxParams(), mixer: { volumeDb: -3, pan: 0.2, audible: false }, bpm: 120 });
  assert.equal(nodesOf(tone, 'Volume')[0].volume.value, -3);
  assert.equal(nodesOf(tone, 'Gain')[4].gain.value, 0, 'starts muted when not audible');
  assert.equal(nodesOf(tone, 'Distortion')[0].connections[0], nodesOf(tone, 'Gain')[0], 'the voice feeds the strip');
  channel.playNote(note());
  assert.equal(nodesOf(tone, 'MonoSynth')[0].calls.length, 1);
  channel.applyParams({ ...defaultSynthParams(), cutoff: 1000 });
  channel.applyFx(defaultFxParams(), 90);
  channel.applyMixer({ volumeDb: 0, pan: 0, audible: true });
  channel.releaseAll();
  assert.equal(channel.level(), 0.25);
  channel.dispose();
  assert.ok(tone.nodes.every((n) => n.disposed));
});

test('MasterBus: volume -> limiter -> soft clip -> destination, with a meter', () => {
  const tone = createFakeTone();
  const master = new MasterBus(tone, { volumeDb: -6 });
  const [volume] = nodesOf(tone, 'Volume');
  assert.equal(volume.volume.value, -6);
  assert.deepEqual(master.input.connections, [volume]);
  assert.deepEqual(volume.connections, [nodesOf(tone, 'Limiter')[0]]);
  assert.deepEqual(nodesOf(tone, 'Limiter')[0].connections, [nodesOf(tone, 'WaveShaper')[0]]);
  assert.equal(nodesOf(tone, 'WaveShaper')[0].connections[0].kind, 'destination');
  master.setVolume(-60);
  assert.equal(volume.volume.value, -Infinity);
  assert.equal(master.level(), 0.25);
  master.dispose();
  assert.ok(tone.nodes.every((n) => n.disposed));
});

// ---------- player

/** A playable-note-producing event, as a NoteSource returns it. */
const ev = { note: 'C3', startCycle: 0, lengthCycles: 0.0625, velocity: 1, accent: 0, glideFromPrevious: false };

test('toPlayableNotes converts cycles to seconds and keeps accent and glide', () => {
  assert.equal(cycleSeconds(120), 2);
  const [t] = toPlayableNotes([{ note: 'C3', startCycle: 0.0625 + 1 / 64, lengthCycles: 0.125, velocity: 0.5, accent: 1, glideFromPrevious: true }],
    { tickTimeSeconds: 10, tickStartCycle: 0.0625, bpm: 120, gateFraction: 0.5 });
  assert.equal(t.note, 'C3');
  assert.ok(Math.abs(t.startTimeSeconds - (10 + 2 / 64)) < 1e-9);
  assert.ok(Math.abs(t.durationSeconds - 0.125) < 1e-9);
  assert.deepEqual([t.velocity, t.accent, t.glideFromPrevious], [0.5, 1, true]);
});

test('swing delays every second sixteenth (odd steps) by a fraction of a step, and nothing else', () => {
  const step = (n) => ({ ...ev, startCycle: n / 16 });
  const events = [0, 1, 2, 3].map(step);
  const at = (swing) => toPlayableNotes(events, { tickTimeSeconds: 0, tickStartCycle: 0, bpm: 120, gateFraction: 1, swing }).map((n) => n.startTimeSeconds);
  const straight = at(0);
  const swung = at(0.5);
  const stepSeconds = cycleSeconds(120) / 16;
  assert.deepEqual([swung[0] - straight[0], swung[2] - straight[2]], [0, 0], 'even steps stay on the grid');
  assert.ok(Math.abs(swung[1] - straight[1] - 0.5 * stepSeconds) < 1e-9);
  assert.ok(Math.abs(swung[3] - straight[3] - 0.5 * stepSeconds) < 1e-9);
  assert.deepEqual(at(undefined), straight, 'no swing by default');
});

function setupPlayer() {
  const tone = createFakeTone();
  const played = [];
  const engine = (name) => ({ playNote: (n) => played.push([name, n]), releaseAll: () => played.push([name, 'releaseAll']) });
  const player = new Player(tone);
  const events = [];
  player.subscribe((e) => events.push(e));
  return { tone, played, player, engine, events };
}
const idleSource = { eventsBetween: () => [] };

test('Player: swing and tempo start as given and are applied as they are (the application validates them)', () => {
  const tone = createFakeTone();
  const player = new Player(tone, { bpm: 90, swing: 0.2 });
  assert.equal(player._swing, 0.2);
  player.setSwing(0.3);
  assert.equal(player._swing, 0.3);
  assert.equal(MAX_SWING >= 0.3, true);
});

test('Player: start requires audio start, schedules one tick per 16th, stop clears and releases every lane', async () => {
  const { tone, player, played, engine } = setupPlayer();
  player.addLane('a', { source: idleSource, engine: engine('a') });
  player.addLane('b', { source: idleSource, engine: engine('b') });
  await player.start();
  await player.start();
  assert.equal(tone.startCalls, 1);
  assert.equal(tone.transport.scheduled.length, 1);
  assert.equal(tone.transport.scheduled[0].interval, STEP_NOTATION);
  assert.ok(tone.transport.started && player.isPlaying);
  player.stop();
  assert.deepEqual(tone.transport.cleared, [1]);
  assert.deepEqual(played.slice(-2), [['a', 'releaseAll'], ['b', 'releaseAll']]);
  player.stop();
  assert.equal(tone.transport.stopped, 1, 'stop is idempotent');
});

test('Player ticks query every lane slice by slice, play notes on its own engine and publish the position', async () => {
  const slices = [];
  const source = (note) => ({ eventsBetween: (from, to) => { slices.push([from, to]); return from === 0 ? [{ ...ev, note, accent: 1, velocity: 0.6 }] : []; } });
  const { tone, player, played, engine, events } = setupPlayer();
  player.addLane('bass', { source: source('C2'), engine: engine('bass') });
  player.addLane('lead', { source: source('C4'), engine: engine('lead') });
  player.setBpm(120);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(1.0); tick(1.125);
  assert.deepEqual(slices, [[0, 1 / 16], [0, 1 / 16], [1 / 16, 2 / 16], [1 / 16, 2 / 16]]);
  assert.deepEqual(played.map(([name, n]) => [name, n.note, n.startTimeSeconds, n.accent]), [['bass', 'C2', 1, 1], ['lead', 'C4', 1, 1]]);
  assert.ok(Math.abs(played[0][1].durationSeconds - 0.125 * 0.95) < 1e-9);
  assert.deepEqual(events, [{ type: 'bar', bar: 0 }, { type: 'step', step: 0, bar: 0 }, { type: 'step', step: 1, bar: 0 }]);
  for (let i = 0; i < 16; i++) tick(2 + i);
  assert.deepEqual(events.at(-1), { type: 'step', step: 1, bar: 1 });
  assert.deepEqual(events.filter((e) => e.type === 'bar'), [{ type: 'bar', bar: 0 }, { type: 'bar', bar: 1 }]);
});

test('Player: the bar line is published by the transport itself, after the lanes played; only the step events ride the display clock', async () => {
  const { tone, player, played, engine, events } = setupPlayer();
  player.addLane('a', { source: { eventsBetween: () => [ev] }, engine: engine('a') });
  tone.drawRuns = false; // a hidden tab: animation frames pause, the audio clock does not
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  for (let i = 0; i < 33; i++) tick(i);
  assert.deepEqual(events, [{ type: 'bar', bar: 0 }, { type: 'bar', bar: 1 }, { type: 'bar', bar: 2 }], 'no step events without the display clock, but every bar line');
  assert.equal(played.length, 33, 'and every tick played');

});

test('Player: a lane\'s onBar runs once at the start of every bar, before its source is asked, and in lane order', async () => {
  const log = [];
  const { tone, player, engine } = setupPlayer();
  for (const id of ['a', 'b']) {
    player.addLane(id, { source: { eventsBetween: (from) => { log.push(`${id}:query${from * 16}`); return []; } }, engine: engine(id), onBar: (bar) => log.push(`${id}:bar${bar}`) });
  }
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  for (let i = 0; i < 17; i++) tick(i);
  assert.deepEqual(log.slice(0, 4), ['a:bar0', 'a:query0', 'b:bar0', 'b:query0'], 'the hook runs first, per lane');
  assert.equal(log.filter((e) => e.includes(':bar')).length, 4, 'two lanes, two bars');
  const second = log.indexOf('a:bar1');
  assert.deepEqual(log.slice(second, second + 2), ['a:bar1', 'a:query16'], 'the new bar is made before its first query');
});

test('Player: sources are asked the same way whatever the listeners do (a throwing listener never costs a note)', async () => {
  const { tone, player, played, engine } = setupPlayer();
  const silenced = console.error;
  console.error = () => {};
  try {
    player.subscribe(() => { throw new Error('the display crashed'); });
    player.addLane('a', { source: { eventsBetween: () => [ev] }, engine: engine('a') });
    await player.start();
    const tick = tone.transport.scheduled[0].callback;
    for (let i = 0; i < 5; i++) tick(i);
  } finally {
    console.error = silenced;
  }
  assert.equal(played.length, 5, 'all five ticks played their note');
});

test('Player: tempo changes are live, also while playing', async () => {
  const { tone, player } = setupPlayer();
  player.setBpm(90);
  assert.equal(tone.transport.bpm.value, 90);
  await player.start();
  player.setBpm(150);
  assert.equal(tone.transport.bpm.value, 150);
});

test('Player: a failing bar hook, source or engine is reported once per lane and stage, and again only after recovery', async () => {
  const errors = [];
  let barBroken = true;
  let sourceBroken = true;
  let engineBroken = true;
  const { tone, player, events } = setupPlayer();
  player.subscribe((e) => { if (e.type === 'error') errors.push([e.laneId, e.stage, e.error.message]); });
  player.addLane('flaky', {
    source: { eventsBetween: () => { if (sourceBroken) throw new Error('boom'); return [ev]; } },
    engine: { playNote: () => { if (engineBroken) throw new Error('engine down'); }, releaseAll() {} },
    onBar: () => { if (barBroken) throw new Error('bar broke'); },
  });
  player.addLane('fine', { source: { eventsBetween: () => [ev] }, engine: { playNote() {}, releaseAll() {} } });
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  for (let i = 0; i < 20; i++) tick(i);
  assert.deepEqual(errors, [['flaky', 'bar', 'bar broke'], ['flaky', 'source', 'boom']], '20 failing ticks, one report per stage, and the healthy lane is not blamed');
  sourceBroken = false;
  for (let i = 0; i < 20; i++) tick(i);
  assert.deepEqual(errors.at(-1), ['flaky', 'engine', 'engine down'], 'an engine failure is not reported as a source error');
  assert.equal(errors.length, 3);
  engineBroken = false;
  tick(100);
  sourceBroken = true;
  tick(101);
  assert.equal(errors.length, 4, 'a new failure after recovery is reported again');
  assert.equal(tone.transport.stopped, 0, 'the transport keeps running');
  assert.ok(events.some((e) => e.type === 'step'), 'steps are still published');
});

test('Player: start() twice while audio is still starting schedules once; a failed Tone.start() leaves it stopped', async () => {
  const tone = createFakeTone();
  let resume;
  tone.start = function start() { this.startCalls++; return new Promise((resolve) => { resume = resolve; }); };
  const player = new Player(tone);
  const first = player.start();
  const second = player.start();
  assert.equal(tone.startCalls, 1);
  assert.equal(player.isPlaying, false);
  assert.equal(player.isStarting, true);
  resume();
  await Promise.all([first, second]);
  assert.equal(tone.transport.scheduled.length, 1);
  assert.ok(player.isPlaying);
  assert.equal(player.isStarting, false);

  const failing = createFakeTone();
  let fail = true;
  failing.start = async () => { if (fail) throw new Error('blocked by browser'); };
  const p2 = new Player(failing);
  await assert.rejects(p2.start(), /blocked by browser/);
  assert.equal(p2.isPlaying, false);
  assert.equal(p2.isStarting, false);
  fail = false;
  await p2.start();
  assert.ok(p2.isPlaying);
});

test('Player: a stop() that arrives while start() is waiting for audio wins; a later start still works', async () => {
  const tone = createFakeTone();
  const resumes = [];
  tone.start = () => new Promise((resolve) => { resumes.push(resolve); });
  const player = new Player(tone);
  const pending = player.start();
  player.stop();
  resumes[0]();
  await pending;
  assert.equal(player.isPlaying, false, 'stop won');
  assert.equal(tone.transport.scheduled.length, 0);
  const again = player.start();
  resumes[1]();
  await again;
  assert.ok(player.isPlaying, 'the stop request does not leak into the next start');
});

test('Player.dispose stops playback, clears the transport event and refuses to start again; also while a start is pending', async () => {
  const tone = createFakeTone();
  const player = new Player(tone);
  await player.start();
  player.dispose();
  assert.equal(player.isPlaying, false);
  assert.deepEqual(tone.transport.cleared, [1]);
  await player.start();
  assert.equal(tone.transport.scheduled.length, 1);

  const late = createFakeTone();
  let resume;
  late.start = () => new Promise((resolve) => { resume = resolve; });
  const p2 = new Player(late);
  const pending = p2.start();
  p2.dispose();
  resume();
  await pending;
  assert.equal(p2.isPlaying, false);
  assert.equal(late.transport.scheduled.length, 0);
});

test('Player: duplicate lane ids are a RangeError, and positions are never published after stop', async () => {
  const { tone, player, engine, events } = setupPlayer();
  player.addLane('a', { source: idleSource, engine: engine('a') });
  assert.throws(() => player.addLane('a', { source: idleSource, engine: engine('a') }), RangeError);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(0);
  player.stop();
  const before = events.length;
  tick(1);
  assert.equal(events.length, before);
});

test('Player: unsubscribe stops a listener', async () => {
  const { tone, player } = setupPlayer();
  let heard = 0;
  const off = player.subscribe(() => heard++);
  await player.start();
  const tick = tone.transport.scheduled[0].callback;
  tick(0);
  off();
  tick(1);
  assert.equal(heard, 2, "the bar line and the step of the first tick; nothing after unsubscribing");
});

test('Player.stop gives Tone an explicit time (a song that ends stops it from inside the transport tick)', async () => {
  const { tone, player } = setupPlayer();
  await player.start();
  player.stop();
  assert.deepEqual(tone.transport.stopTimes, [tone.now()]);
});
