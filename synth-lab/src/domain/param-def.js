// Describes one tweakable value (knob, switch, select) once, so the UI, the sanitiser and the defaults all follow it.
//
// Naming convention for the values these definitions describe: the unit lives in `ParamDef.unit` (and in the doc comment of the
// typedef), and persisted keys stay unsuffixed ("cutoff", "decay"). Only names where a bare word would be ambiguous in code
// carry a unit (`slideSeconds`, `delayTimeMs`, `unisonSpreadCents`).
//
// Error policy: `sanitizeValue` / `sanitizeSet` are the lenient I/O boundary (saved data, files): anything unusable becomes the
// default. `patchSet` is the strict one used by the model setters: an unknown key or option is a RangeError, a value of the
// wrong kind (non-finite number, non-boolean) a TypeError, and a number outside the range is clamped.

import { clamp } from './math.js';

/**
 * @typedef {object} ParamDefBase
 * @property {string} key
 * @property {string} label
 * @property {string} [unit]       shown after the value, e.g. "Hz"
 * @property {boolean} [advanced]  true: only shown when the instrument's Advanced switch is on
 */

/**
 * @typedef {ParamDefBase & {kind: 'range', min: number, max: number, step: number, default: number,
 *   scale?: 'linear'|'log', integer?: boolean}} RangeDef
 *   `step`: resolution of keyboard steps and of the displayed value; `scale`: how the knob travel maps to the value (default
 *   linear); `integer`: the value is rounded to a whole number.
 * @typedef {ParamDefBase & {kind: 'select', options: readonly (string|number)[], default: string|number,
 *   optionLabels?: Readonly<Record<string, string>>, segmented?: boolean}} SelectDef
 *   `optionLabels`: names for options that are not self-explanatory; `segmented`: a hint for the UI to show the few options side by side
 * @typedef {ParamDefBase & {kind: 'toggle', default: boolean}} ToggleDef
 * @typedef {RangeDef|SelectDef|ToggleDef} ParamDef
 */

/** @param {string} key @param {string} label @param {number} min @param {number} max @param {number} step @param {number} def @param {object} [extra] @returns {RangeDef} */
export const rangeDef = (key, label, min, max, step, def, extra = {}) => Object.freeze({ key, label, kind: 'range', min, max, step, default: def, ...extra });
/** @param {string} key @param {string} label @param {readonly (string|number)[]} options @param {string|number} def @param {object} [extra] @returns {SelectDef} */
export const selectDef = (key, label, options, def, extra = {}) => Object.freeze({ key, label, kind: 'select', options: Object.freeze([...options]), default: def, ...extra });
/** @param {string} key @param {string} label @param {boolean} def @param {object} [extra] @returns {ToggleDef} */
export const toggleDef = (key, label, def, extra = {}) => Object.freeze({ key, label, kind: 'toggle', default: def, ...extra });

/** The definition of `key` in `defs`. @param {readonly ParamDef[]} defs @throws {RangeError} for an unknown key */
export function findDef(defs, key) {
  const def = defs.find((d) => d.key === key);
  if (!def) throw new RangeError(`Unknown parameter: ${key}`);
  return def;
}

/** Name of one option of a select: its `optionLabels` entry, else the value with its unit. */
export const optionLabel = (def, option) => def.optionLabels?.[option] ?? (def.unit ? `${option} ${def.unit}` : String(option));

const fitRange = (def, value) => {
  const clamped = clamp(value, def.min, def.max);
  return def.integer ? Math.round(clamped) : clamped;
};

/**
 * Strict counterpart of `sanitizeValue` for ONE range value from code: a number outside the range is clamped (and rounded for an
 * integer def), anything that is not a finite number is a TypeError.
 * @param {RangeDef} def @param {any} value @returns {number}
 * @throws {TypeError} for a value that is not a finite number
 */
export function requireInRange(def, value) {
  if (!Number.isFinite(value)) throw new TypeError(`${def.key} must be a finite number, got ${JSON.stringify(value)}`);
  return fitRange(def, value);
}

/** Forces `value` into the definition's range or option list; anything unusable becomes the default. */
export function sanitizeValue(def, value) {
  if (def.kind === 'toggle') return typeof value === 'boolean' ? value : def.default;
  if (def.kind === 'select') return def.options.includes(value) ? value : def.default;
  return Number.isFinite(value) ? fitRange(def, value) : def.default;
}

/** @param {readonly ParamDef[]} defs @returns {Record<string, any>} every key with its default */
export function defaultsOf(defs) {
  return Object.fromEntries(defs.map((def) => [def.key, def.default]));
}

/** Keeps known keys only, fills missing ones with defaults and repairs bad values. @param {readonly ParamDef[]} defs */
export function sanitizeSet(defs, data) {
  const source = data && typeof data === 'object' ? data : {};
  return Object.fromEntries(defs.map((def) => [def.key, sanitizeValue(def, source[def.key])]));
}

/**
 * Applies a patch to a complete set, strictly (see the error policy above); the result is complete and valid.
 * @param {readonly ParamDef[]} defs
 * @param {Record<string, any>} current
 * @param {Record<string, any>} patch
 * @throws {RangeError} for an unknown key or an option that is not allowed
 * @throws {TypeError} for a value of the wrong kind
 */
export function patchSet(defs, current, patch) {
  const next = { ...current };
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value === undefined) continue;
    const def = findDef(defs, key);
    if (def.kind === 'toggle') {
      if (typeof value !== 'boolean') throw new TypeError(`${key} must be a boolean, got ${JSON.stringify(value)}`);
      next[key] = value;
    } else if (def.kind === 'select') {
      if (!def.options.includes(value)) throw new RangeError(`${key} must be one of ${def.options.join(', ')}, got ${JSON.stringify(value)}`);
      next[key] = value;
    } else {
      next[key] = requireInRange(def, value);
    }
  }
  return next;
}
