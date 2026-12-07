// The 303-style voice, described once. The first eight parameters are the classic panel; the rest are "advanced"
// and only shown when the instrument's Advanced switch is on. `SYNTH_PARAMS` drives the knobs, the sanitiser and the defaults.

import { defaultsOf, sanitizeSet, patchSet, findDef, rangeDef as range, selectDef as select } from './param-def.js';

/** @typedef {import('./param-def.js').ParamDef} ParamDef */

/**
 * @typedef {object} SynthParams
 * @property {'sawtooth'|'square'} waveform
 * @property {number} tuning        semitones, -12..12
 * @property {number} cutoff        Hz, the filter's base frequency (log knob)
 * @property {number} resonance     0..1
 * @property {number} envMod        0..1, how far the filter envelope opens the filter (0..5 octaves)
 * @property {number} decay         seconds, filter envelope decay (log knob)
 * @property {number} accentAmount  0..1, how much an accented step adds (loudness and envelope depth)
 * @property {number} slideSeconds  glide time of slid notes (log knob)
 * @property {number} unisonSpreadCents  cents of oscillator spread; 0 = a single oscillator (advanced)
 * @property {'lowpass'|'bandpass'|'highpass'} filterType  (advanced)
 * @property {-12|-24|-48} filterRolloff  dB per octave (advanced)
 * @property {number} filterAttack  seconds (advanced)
 * @property {number} ampAttack     seconds (advanced)
 * @property {number} ampDecay      seconds (advanced)
 * @property {number} ampSustain    0..1 (advanced)
 * @property {number} ampRelease    seconds (advanced)
 * @property {number} drive         0..1 distortion amount (advanced)
 * @property {number} vibratoRate   Hz (advanced)
 * @property {number} vibratoDepth  0..1, 0 = off (advanced)
 * @property {'slide'|'always'} portamentoMode  glide only slid notes (like a 303), or every note (advanced)
 */

/** @type {readonly ParamDef[]} */
export const SYNTH_PARAMS = Object.freeze([
  select('waveform', 'Wave', ['sawtooth', 'square'], 'sawtooth', { optionLabels: { sawtooth: 'Saw', square: 'Square' }, segmented: true }),
  range('tuning', 'Tuning', -12, 12, 0.1, 0, { unit: 'st' }),
  range('cutoff', 'Cutoff', 60, 10000, 1, 800, { scale: 'log', unit: 'Hz' }),
  range('resonance', 'Resonance', 0, 1, 0.01, 0.6),
  range('envMod', 'Env mod', 0, 1, 0.01, 0.6),
  range('decay', 'Decay', 0.06, 2.5, 0.01, 0.25, { scale: 'log', unit: 's' }),
  range('accentAmount', 'Accent', 0, 1, 0.01, 0.7),
  range('slideSeconds', 'Slide', 0.01, 0.4, 0.005, 0.08, { scale: 'log', unit: 's' }),

  range('unisonSpreadCents', 'Osc spread', 0, 60, 1, 0, { unit: 'ct', advanced: true }),
  select('filterType', 'Filter type', ['lowpass', 'bandpass', 'highpass'], 'lowpass', { advanced: true }),
  select('filterRolloff', 'Filter slope', [-12, -24, -48], -24, { advanced: true, unit: 'dB' }),
  range('filterAttack', 'Filter attack', 0.001, 0.3, 0.001, 0.003, { scale: 'log', unit: 's', advanced: true }),
  range('ampAttack', 'Amp attack', 0.001, 0.3, 0.001, 0.003, { scale: 'log', unit: 's', advanced: true }),
  range('ampDecay', 'Amp decay', 0.02, 2, 0.01, 0.4, { scale: 'log', unit: 's', advanced: true }),
  range('ampSustain', 'Amp sustain', 0, 1, 0.01, 1, { advanced: true }),
  range('ampRelease', 'Amp release', 0.01, 1, 0.005, 0.06, { scale: 'log', unit: 's', advanced: true }),
  range('drive', 'Drive', 0, 1, 0.01, 0, { advanced: true }),
  range('vibratoRate', 'LFO rate', 0.1, 12, 0.1, 5, { unit: 'Hz', advanced: true }),
  range('vibratoDepth', 'LFO depth', 0, 1, 0.01, 0, { advanced: true }),
  select('portamentoMode', 'Portamento', ['slide', 'always'], 'slide', { advanced: true }),
]);

export const BASIC_SYNTH_PARAMS = Object.freeze(SYNTH_PARAMS.filter((def) => !def.advanced));
export const ADVANCED_SYNTH_PARAMS = Object.freeze(SYNTH_PARAMS.filter((def) => def.advanced));

/** @returns {SynthParams} */
export const defaultSynthParams = () => /** @type {SynthParams} */ (defaultsOf(SYNTH_PARAMS));

/** Complete, valid params from whatever was saved or typed: unknown keys dropped, bad values repaired. @returns {SynthParams} */
export const sanitizeSynthParams = (data) => /** @type {SynthParams} */ (sanitizeSet(SYNTH_PARAMS, data));

/** The definition of one voice parameter. @param {string} key @returns {ParamDef} @throws {RangeError} for an unknown key */
export const synthDef = (key) => findDef(SYNTH_PARAMS, key);

/** Applies a patch strictly (see `patchSet` in param-def.js). @param {SynthParams} current @param {Partial<SynthParams>} patch @returns {SynthParams} */
export const patchSynthParams = (current, patch) => /** @type {SynthParams} */ (patchSet(SYNTH_PARAMS, current, patch));
