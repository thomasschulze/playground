// The synth's parameter schema. Everything else (engine, UI, presets, randomizer) is driven by this table.

import { clamp } from './math.js';

/**
 * A complete synth patch: parameter key -> value. Keys and ranges are defined by PARAM_GROUPS below.
 * Labels are relative to their group ("Cutoff" in "Filter"); use `${group.label} ${def.label}` where a full name is needed.
 * @typedef {Record<string, number|string>} SynthParams
 */

/**
 * @typedef {object} RangeParam
 * @property {string} key
 * @property {string} label
 * @property {'range'} kind
 * @property {number} min
 * @property {number} max
 * @property {number} step
 * @property {number} default
 * @property {'linear'|'log'} [curve]  how a slider position maps onto the value (log for Hz and times)
 * @property {string} [unit]
 * @property {[number, number]} [randomizeWindow]  slider-position window (0..1) the randomizer draws from
 * @property {number} [randomMax]  upper limit for randomized values (the slider itself still goes to `max`)
 * @property {boolean} [applyOnRelease]  true when changing the value is expensive: apply on release, not while dragging
 */
/**
 * @typedef {object} SelectParam
 * @property {string} key
 * @property {string} label
 * @property {'select'} kind
 * @property {(string|number)[]} options
 * @property {string|number} default
 * @property {(string|number)[]} [randomOptions]  subset the randomizer picks from (e.g. no highpass: it silences low notes)
 */

const range = (key, label, min, max, step, def, extra = {}) => ({ key, label, kind: 'range', min, max, step, default: def, ...extra });
const select = (key, label, options, def, extra = {}) => ({ key, label, kind: 'select', options, default: def, ...extra });

export const PARAM_GROUPS = Object.freeze([
  { id: 'osc', label: 'Oscillator', params: [
    select('oscType', 'Wave', ['sine', 'triangle', 'sawtooth', 'square'], 'sawtooth'),
    range('unison', 'Unison voices', 1, 5, 1, 1, { randomMax: 3 }),
    range('spread', 'Unison spread', 0, 100, 1, 20, { unit: 'ct' }),
    range('detune', 'Detune', -100, 100, 1, 0, { unit: 'ct' }),
    range('portamento', 'Glide', 0, 0.5, 0.005, 0, { unit: 's', randomizeWindow: [0, 0.3] }),
  ] },
  { id: 'amp', label: 'Amp envelope', params: [
    range('attack', 'Attack', 0.001, 4, 0.001, 0.01, { curve: 'log', unit: 's', randomizeWindow: [0, 0.6] }),
    range('decay', 'Decay', 0.01, 4, 0.01, 0.3, { curve: 'log', unit: 's', randomizeWindow: [0.1, 0.8] }),
    range('sustain', 'Sustain', 0, 1, 0.01, 0.6),
    range('release', 'Release', 0.01, 6, 0.01, 0.4, { curve: 'log', unit: 's', randomizeWindow: [0.1, 0.8] }),
  ] },
  { id: 'filter', label: 'Filter', params: [
    select('filterType', 'Type', ['lowpass', 'highpass', 'bandpass'], 'lowpass', { randomOptions: ['lowpass'] }),
    select('filterRolloff', 'Slope (dB/oct)', [-12, -24, -48], -24),
    range('cutoff', 'Cutoff', 20, 18000, 1, 1800, { curve: 'log', unit: 'Hz', randomizeWindow: [0.3, 0.85] }),
    range('resonance', 'Resonance', 0.1, 20, 0.1, 1, { randomizeWindow: [0, 0.4] }),
    range('filterEnvAmount', 'Env amount', 0, 7, 0.1, 2.5, { unit: 'oct' }),
  ] },
  { id: 'filterEnv', label: 'Filter envelope', params: [
    range('filterAttack', 'Attack', 0.001, 4, 0.001, 0.01, { curve: 'log', unit: 's', randomizeWindow: [0, 0.6] }),
    range('filterDecay', 'Decay', 0.01, 4, 0.01, 0.3, { curve: 'log', unit: 's', randomizeWindow: [0.1, 0.8] }),
    range('filterSustain', 'Sustain', 0, 1, 0.01, 0.2),
    range('filterRelease', 'Release', 0.01, 6, 0.01, 0.5, { curve: 'log', unit: 's', randomizeWindow: [0.1, 0.8] }),
  ] },
  { id: 'vibrato', label: 'Vibrato', params: [
    range('vibratoRate', 'Rate', 0.1, 12, 0.1, 5, { unit: 'Hz' }),
    range('vibratoDepth', 'Depth', 0, 1, 0.01, 0, { randomizeWindow: [0, 0.3] }),
  ] },
  { id: 'distortion', label: 'Distortion', params: [
    range('distortionDrive', 'Drive', 0, 1, 0.01, 0.4),
    range('distortionMix', 'Mix', 0, 1, 0.01, 0, { randomizeWindow: [0, 0.4] }),
  ] },
  { id: 'chorus', label: 'Chorus', params: [
    range('chorusRate', 'Rate', 0.1, 8, 0.1, 1.5, { unit: 'Hz' }),
    range('chorusDepth', 'Depth', 0, 1, 0.01, 0.5),
    range('chorusMix', 'Mix', 0, 1, 0.01, 0.2, { randomizeWindow: [0, 0.7] }),
  ] },
  { id: 'delay', label: 'Delay', params: [
    range('delayTime', 'Time', 0.01, 1, 0.005, 0.25, { curve: 'log', unit: 's' }),
    range('delayFeedback', 'Feedback', 0, 0.9, 0.01, 0.35, { randomizeWindow: [0, 0.7] }),
    range('delayMix', 'Mix', 0, 1, 0.01, 0.15, { randomizeWindow: [0, 0.5] }),
  ] },
  { id: 'reverb', label: 'Reverb', params: [
    range('reverbDecay', 'Decay', 0.3, 8, 0.1, 2.5, { unit: 's', randomizeWindow: [0, 0.7], applyOnRelease: true }),
    range('reverbMix', 'Mix', 0, 1, 0.01, 0.15, { randomizeWindow: [0, 0.6] }),
  ] },
  { id: 'master', label: 'Master', params: [
    range('volume', 'Volume', -40, 6, 0.5, -8, { unit: 'dB', randomizeWindow: [0.7, 0.7] }),
  ] },
]);

/** key -> parameter definition */
export const PARAM_DEFS = Object.freeze(
  Object.fromEntries(PARAM_GROUPS.flatMap((group) => group.params.map((def) => [def.key, def]))),
);

export function defaultParams() {
  return Object.fromEntries(Object.values(PARAM_DEFS).map((def) => [def.key, def.default]));
}

const snap = (value, def) => {
  const stepped = def.min + Math.round((value - def.min) / def.step) * def.step;
  // trim floating-point noise such as 0.30000000000000004
  return Number(clamp(stepped, def.min, def.max).toFixed(6));
};

function sanitizeValue(def, value) {
  if (def.kind === 'select') {
    return def.options.includes(value) ? value : def.default;
  }
  const number = Number(value);
  return Number.isFinite(number) ? snap(number, def) : def.default;
}

/**
 * Returns a complete, valid patch: unknown keys dropped, missing or invalid values defaulted, numbers clamped and snapped.
 * Used wherever outside data enters (persisted state, imported files, UI).
 * @param {Partial<SynthParams>} [input]
 * @returns {SynthParams}
 */
export function sanitizeParams(input = {}) {
  return Object.fromEntries(Object.values(PARAM_DEFS).map((def) => [def.key, sanitizeValue(def, input?.[def.key])]));
}

/** Slider position (0..1) of a value, honouring the parameter's curve. Out-of-range values are clamped first. */
export function valueToPosition(def, value) {
  const v = clamp(value, def.min, def.max);
  const t = def.curve === 'log'
    ? (Math.log(v) - Math.log(def.min)) / (Math.log(def.max) - Math.log(def.min))
    : (v - def.min) / (def.max - def.min);
  return clamp(t, 0, 1);
}

/** Value for a slider position (0..1, clamped), snapped to the parameter's step. */
export function positionToValue(def, position) {
  const t = clamp(position, 0, 1);
  const raw = def.curve === 'log'
    ? Math.exp(Math.log(def.min) + t * (Math.log(def.max) - Math.log(def.min)))
    : def.min + t * (def.max - def.min);
  return snap(raw, def);
}

/**
 * A fresh random sound. Range parameters are drawn from their `randomizeWindow` (and capped by `randomMax`),
 * selects from `randomOptions` or all options.
 * @param {import('./rng.js').Rng} rng
 * @returns {SynthParams}
 */
export function randomizeParams(rng) {
  const result = {};
  for (const def of Object.values(PARAM_DEFS)) {
    if (def.kind === 'select') {
      const choices = def.randomOptions ?? def.options;
      result[def.key] = choices[Math.floor(rng() * choices.length)];
    } else {
      const [lo, hi] = def.randomizeWindow ?? [0, 1];
      const value = positionToValue(def, lo + rng() * (hi - lo));
      result[def.key] = def.randomMax === undefined ? value : Math.min(value, def.randomMax);
    }
  }
  return sanitizeParams(result);
}
