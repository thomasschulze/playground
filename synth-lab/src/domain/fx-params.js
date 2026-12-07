// Delay and reverb of one channel. Both can follow the header tempo ("sync") or run free. `toFxSettings` turns the
// parameters and the tempo into the concrete values the audio layer applies (pure, so the UI shows the same numbers).

import { defaultsOf, sanitizeSet, patchSet, findDef, rangeDef as range, selectDef as select, toggleDef as toggle } from './param-def.js';
import { DIVISIONS, REVERB_LENGTHS, syncedSeconds, syncedDecaySeconds } from './tempo-sync.js';

/** @typedef {import('./param-def.js').ParamDef} ParamDef */

/** Longest delay time the delay line is built for (seconds). */
export const MAX_DELAY_SECONDS = 4;

/**
 * @typedef {object} FxParams
 * @property {boolean} delaySync       true: the delay time is `delayDivision` of the header tempo
 * @property {string} delayDivision    a DIVISIONS id (used while synced)
 * @property {number} delayTimeMs      free delay time (used while not synced)
 * @property {number} delayFeedback    0..0.92
 * @property {number} delayTone        Hz, lowpass in the feedback path
 * @property {number} delaySend        0..1, send level
 * @property {boolean} reverbSync      true: the decay is `reverbLength` bars/beats at the header tempo
 * @property {string} reverbLength     a REVERB_LENGTHS id (used while synced)
 * @property {string} reverbPreDivision a DIVISIONS id: pre-delay while synced
 * @property {number} reverbDecaySeconds  decay (used while not synced)
 * @property {number} reverbPreDelayMs pre-delay while not synced
 * @property {number} reverbSend       0..1, send level
 */

/** @type {readonly ParamDef[]} */
export const FX_PARAMS = Object.freeze([
  toggle('delaySync', 'Sync', true),
  select('delayDivision', 'Time', DIVISIONS.map((d) => d.id), '1/8d'),
  range('delayTimeMs', 'Time', 10, 1000, 1, 300, { unit: 'ms', scale: 'log' }),
  range('delayFeedback', 'Feedback', 0, 0.92, 0.01, 0.4),
  range('delayTone', 'Tone', 400, 12000, 1, 4000, { unit: 'Hz', scale: 'log' }),
  range('delaySend', 'Send', 0, 1, 0.01, 0.2),
  toggle('reverbSync', 'Sync', true),
  select('reverbLength', 'Length', REVERB_LENGTHS.map((d) => d.id), '1bar'),
  select('reverbPreDivision', 'Pre-delay', DIVISIONS.map((d) => d.id), '1/16'),
  range('reverbDecaySeconds', 'Decay', 0.2, 10, 0.1, 2.5, { unit: 's', scale: 'log' }),
  range('reverbPreDelayMs', 'Pre-delay', 0, 200, 1, 20, { unit: 'ms' }),
  range('reverbSend', 'Send', 0, 1, 0.01, 0.15),
]);

/** The definition of one effect parameter. @param {string} key @returns {ParamDef} @throws {RangeError} for an unknown key */
export const fxDef = (key) => findDef(FX_PARAMS, key);

/** @returns {FxParams} */
export const defaultFxParams = () => /** @type {FxParams} */ (defaultsOf(FX_PARAMS));

/** @returns {FxParams} */
export const sanitizeFxParams = (data) => /** @type {FxParams} */ (sanitizeSet(FX_PARAMS, data));

/** Applies a patch strictly (see `patchSet` in param-def.js). @param {FxParams} current @param {Partial<FxParams>} patch @returns {FxParams} */
export const patchFxParams = (current, patch) => /** @type {FxParams} */ (patchSet(FX_PARAMS, current, patch));

/**
 * The concrete delay and reverb values for `fx` at the header tempo `bpm`.
 * @param {FxParams} fx
 * @param {number} bpm
 * @returns {{delayTimeSeconds: number, delayFeedback: number, delayToneHz: number, delaySend: number,
 *   reverbDecaySeconds: number, reverbPreDelaySeconds: number, reverbSend: number}}
 */
export function toFxSettings(fx, bpm) {
  return {
    delayTimeSeconds: Math.min(MAX_DELAY_SECONDS, fx.delaySync ? syncedSeconds(fx.delayDivision, bpm) : fx.delayTimeMs / 1000),
    delayFeedback: fx.delayFeedback,
    delayToneHz: fx.delayTone,
    delaySend: fx.delaySend,
    reverbDecaySeconds: fx.reverbSync ? syncedDecaySeconds(fx.reverbLength, bpm) : fx.reverbDecaySeconds,
    reverbPreDelaySeconds: fx.reverbSync ? syncedSeconds(fx.reverbPreDivision, bpm) : fx.reverbPreDelayMs / 1000,
    reverbSend: fx.reverbSend,
  };
}
