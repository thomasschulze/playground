// Delay and reverb of one channel. Both can follow the header tempo ("sync") or run free.

import { defaultsOf, sanitizeSet } from './param-def.js';
import { DIVISIONS, REVERB_LENGTHS } from './tempo-sync.js';

/** @typedef {import('./param-def.js').ParamDef} ParamDef */

const range = (key, label, min, max, step, def, extra = {}) => Object.freeze({ key, label, kind: 'range', min, max, step, default: def, ...extra });
const select = (key, label, options, def) => Object.freeze({ key, label, kind: 'select', options, default: def });
const toggle = (key, label, def) => Object.freeze({ key, label, kind: 'toggle', default: def });

/**
 * @typedef {object} FxParams
 * @property {boolean} delaySync       true: the delay time is `delayDivision` of the header tempo
 * @property {string} delayDivision    a DIVISIONS id (used while synced)
 * @property {number} delayTimeMs      free delay time (used while not synced)
 * @property {number} delayFeedback    0..0.92
 * @property {number} delayTone        Hz, lowpass in the feedback path
 * @property {number} delayMix         0..1, send level
 * @property {boolean} reverbSync      true: the decay is `reverbLength` bars/beats at the header tempo
 * @property {string} reverbLength     a REVERB_LENGTHS id (used while synced)
 * @property {string} reverbPreDivision a DIVISIONS id: pre-delay while synced
 * @property {number} reverbDecay      seconds (used while not synced)
 * @property {number} reverbPreDelayMs pre-delay while not synced
 * @property {number} reverbMix        0..1, send level
 */

/** @type {readonly ParamDef[]} */
export const FX_PARAMS = Object.freeze([
  toggle('delaySync', 'Sync', true),
  select('delayDivision', 'Time', DIVISIONS.map((d) => d.id), '1/8d'),
  range('delayTimeMs', 'Time', 10, 1000, 1, 300, { unit: 'ms', scale: 'log' }),
  range('delayFeedback', 'Feedback', 0, 0.92, 0.01, 0.4),
  range('delayTone', 'Tone', 400, 12000, 1, 4000, { unit: 'Hz', scale: 'log' }),
  range('delayMix', 'Send', 0, 1, 0.01, 0.2),
  toggle('reverbSync', 'Sync', true),
  select('reverbLength', 'Length', REVERB_LENGTHS.map((d) => d.id), '1bar'),
  select('reverbPreDivision', 'Pre-delay', DIVISIONS.map((d) => d.id), '1/16'),
  range('reverbDecay', 'Decay', 0.2, 10, 0.1, 2.5, { unit: 's', scale: 'log' }),
  range('reverbPreDelayMs', 'Pre-delay', 0, 200, 1, 20, { unit: 'ms' }),
  range('reverbMix', 'Send', 0, 1, 0.01, 0.15),
]);

export const fxDef = (key) => FX_PARAMS.find((def) => def.key === key);

/** @returns {FxParams} */
export const defaultFxParams = () => /** @type {FxParams} */ (defaultsOf(FX_PARAMS));

/** @returns {FxParams} */
export const sanitizeFxParams = (data) => /** @type {FxParams} */ (sanitizeSet(FX_PARAMS, data));
