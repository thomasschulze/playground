// Realtime synthesiser voices for the music sequencer (Web Audio nodes).
// A preset is pure data; playNote() turns one note of a preset into a short-lived node graph.

import { midiToHz } from './dsp.js';

/**
 * @typedef {object} InstrumentPreset
 * @property {{wave:string, detune?:number, octave?:number, gain?:number}[]} osc
 * @property {{a:number, d:number, s:number, r:number}} env  attack/decay/sustain(0..1)/release seconds
 * @property {{type:BiquadFilterType, freq:number, q:number, env?:number, keyTrack?:number}} filter
 * @property {{rate:number, depth:number}} [vibrato]   depth in cents
 * @property {number} gain
 * @property {number} [echo]  send level into the track echo (0..1)
 */

/** @type {Record<string, InstrumentPreset>} */
export const PRESETS = Object.freeze({
  bassSaw: {
    osc: [{ wave: 'sawtooth' }, { wave: 'square', octave: -1, gain: 0.5 }],
    env: { a: 0.005, d: 0.25, s: 0.55, r: 0.08 },
    filter: { type: 'lowpass', freq: 280, q: 7, env: 1400, keyTrack: 0.5 }, gain: 0.3,
  },
  bassSub: {
    osc: [{ wave: 'sine' }, { wave: 'triangle', gain: 0.5 }],
    env: { a: 0.01, d: 0.3, s: 0.8, r: 0.12 },
    filter: { type: 'lowpass', freq: 700, q: 1 }, gain: 0.3,
  },
  bassAcid: {
    osc: [{ wave: 'sawtooth' }],
    env: { a: 0.003, d: 0.12, s: 0.25, r: 0.05 },
    filter: { type: 'lowpass', freq: 220, q: 15, env: 2600 }, gain: 0.28,
  },
  bassPulse: {
    osc: [{ wave: 'pulse25' }, { wave: 'sine', octave: -1, gain: 0.6 }],
    env: { a: 0.004, d: 0.18, s: 0.5, r: 0.06 },
    filter: { type: 'lowpass', freq: 500, q: 4, env: 900 }, gain: 0.3,
  },
  padWarm: {
    osc: [{ wave: 'sawtooth', detune: -9 }, { wave: 'sawtooth', detune: 9 }, { wave: 'sawtooth', octave: -1, gain: 0.4 }],
    env: { a: 0.7, d: 1.2, s: 0.8, r: 1.4 },
    filter: { type: 'lowpass', freq: 1100, q: 1.2 }, gain: 0.075, echo: 0.2,
  },
  padDark: {
    osc: [{ wave: 'sawtooth', detune: -14 }, { wave: 'sawtooth', detune: 12 }],
    env: { a: 1.0, d: 1.5, s: 0.85, r: 1.8 },
    filter: { type: 'lowpass', freq: 520, q: 2 }, gain: 0.09, echo: 0.25,
  },
  padGlass: {
    osc: [{ wave: 'triangle', detune: -6 }, { wave: 'sine', octave: 1, detune: 6, gain: 0.6 }],
    env: { a: 0.5, d: 1.0, s: 0.75, r: 1.8 },
    filter: { type: 'lowpass', freq: 3500, q: 0.8 }, gain: 0.1, echo: 0.35,
  },
  arpPluck: {
    osc: [{ wave: 'pulse25' }],
    env: { a: 0.002, d: 0.12, s: 0.0, r: 0.08 },
    filter: { type: 'lowpass', freq: 900, q: 5, env: 2500 }, gain: 0.08, echo: 0.45,
  },
  arpBell: {
    osc: [{ wave: 'sine' }, { wave: 'sine', octave: 2, detune: 3, gain: 0.35 }],
    env: { a: 0.002, d: 0.35, s: 0.0, r: 0.3 },
    filter: { type: 'lowpass', freq: 6000, q: 0.7 }, gain: 0.1, echo: 0.55,
  },
  arpSaw: {
    osc: [{ wave: 'sawtooth', detune: -5 }, { wave: 'sawtooth', detune: 5 }],
    env: { a: 0.003, d: 0.1, s: 0.1, r: 0.06 },
    filter: { type: 'lowpass', freq: 1200, q: 6, env: 1800 }, gain: 0.06, echo: 0.4,
  },
  leadBrass: {
    osc: [{ wave: 'sawtooth', detune: -7 }, { wave: 'sawtooth', detune: 7 }],
    env: { a: 0.04, d: 0.4, s: 0.7, r: 0.25 },
    filter: { type: 'lowpass', freq: 900, q: 2, env: 1800 }, vibrato: { rate: 5.5, depth: 14 },
    gain: 0.11, echo: 0.3,
  },
  leadSquare: {
    osc: [{ wave: 'pulse25' }, { wave: 'square', octave: -1, gain: 0.3 }],
    env: { a: 0.01, d: 0.3, s: 0.6, r: 0.2 },
    filter: { type: 'lowpass', freq: 1800, q: 3 }, vibrato: { rate: 6, depth: 22 },
    gain: 0.09, echo: 0.35,
  },
  leadWhistle: {
    osc: [{ wave: 'sine' }, { wave: 'triangle', octave: 1, gain: 0.2 }],
    env: { a: 0.06, d: 0.5, s: 0.7, r: 0.4 },
    filter: { type: 'lowpass', freq: 5000, q: 0.7 }, vibrato: { rate: 4.5, depth: 18 },
    gain: 0.13, echo: 0.5,
  },
  stab: {
    osc: [{ wave: 'sawtooth', detune: -10 }, { wave: 'sawtooth', detune: 10 }, { wave: 'square', octave: -1, gain: 0.4 }],
    env: { a: 0.005, d: 0.35, s: 0.3, r: 0.3 },
    filter: { type: 'lowpass', freq: 1500, q: 2, env: 2500 }, gain: 0.08, echo: 0.3,
  },
});

const PULSE_DUTY = Object.freeze({ pulse25: 0.25, pulse12: 0.125 });
const periodicWaveCache = new WeakMap();

/** Band-limited pulse waves via PeriodicWave (Fourier series), cached per context. */
function pulseWave(ctx, kind) {
  let cache = periodicWaveCache.get(ctx);
  if (!cache) { cache = {}; periodicWaveCache.set(ctx, cache); }
  if (!cache[kind]) {
    const duty = PULSE_DUTY[kind];
    const harmonics = 48;
    const real = new Float32Array(harmonics);
    const imag = new Float32Array(harmonics);
    for (let n = 1; n < harmonics; n++) {
      real[n] = (2 / (n * Math.PI)) * Math.sin(2 * Math.PI * n * duty);
      imag[n] = (2 / (n * Math.PI)) * (1 - Math.cos(2 * Math.PI * n * duty));
    }
    cache[kind] = ctx.createPeriodicWave(real, imag);
  }
  return cache[kind];
}

function createOscillator(ctx, wave) {
  const osc = ctx.createOscillator();
  if (PULSE_DUTY[wave]) osc.setPeriodicWave(pulseWave(ctx, wave));
  else osc.type = wave;
  return osc;
}

/**
 * Schedule one note.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} destination  dry output
 * @param {AudioNode|null} echoSend send bus (optional)
 * @param {number} when    start time (ctx seconds)
 * @param {number} midi    MIDI note
 * @param {number} dur     gate length in seconds
 * @param {InstrumentPreset} preset
 * @param {number} [velocity]
 */
export function playNote(ctx, destination, echoSend, when, midi, dur, preset, velocity = 1) {
  const freq = midiToHz(midi);
  const { a, d, s, r } = preset.env;
  const peak = preset.gain * velocity;
  const gateEnd = when + Math.max(dur, a + 0.01);
  const stopAt = gateEnd + r * 4 + 0.05;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, when);
  amp.gain.linearRampToValueAtTime(peak, when + a);
  amp.gain.setTargetAtTime(peak * s, when + a, Math.max(0.005, d / 3));
  amp.gain.setTargetAtTime(0, gateEnd, Math.max(0.005, r / 3));

  const f = preset.filter;
  const filter = ctx.createBiquadFilter();
  filter.type = f.type;
  filter.Q.value = f.q;
  const baseCutoff = Math.min(18000, f.freq + (f.keyTrack || 0) * freq);
  if (f.env) {
    filter.frequency.setValueAtTime(Math.min(18000, baseCutoff + f.env * velocity), when);
    filter.frequency.setTargetAtTime(baseCutoff, when + a, Math.max(0.01, d / 2));
  } else {
    filter.frequency.setValueAtTime(baseCutoff, when);
  }
  filter.connect(amp);
  amp.connect(destination);
  if (echoSend && preset.echo) {
    const send = ctx.createGain();
    send.gain.value = preset.echo;
    amp.connect(send);
    send.connect(echoSend);
  }

  let vibratoDepth = null;
  if (preset.vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = preset.vibrato.rate;
    vibratoDepth = ctx.createGain();
    vibratoDepth.gain.setValueAtTime(0, when);
    vibratoDepth.gain.linearRampToValueAtTime(preset.vibrato.depth, when + Math.min(0.3, dur));
    lfo.connect(vibratoDepth);
    lfo.start(when);
    lfo.stop(stopAt);
  }

  let last = null;
  for (const o of preset.osc) {
    const osc = createOscillator(ctx, o.wave);
    osc.frequency.value = freq * Math.pow(2, o.octave || 0);
    osc.detune.value = o.detune || 0;
    if (vibratoDepth) vibratoDepth.connect(osc.detune);
    const g = ctx.createGain();
    g.gain.value = o.gain ?? 1;
    osc.connect(g);
    g.connect(filter);
    osc.start(when);
    osc.stop(stopAt);
    last = osc;
  }
  if (last) last.onended = () => { amp.disconnect(); filter.disconnect(); };
}
