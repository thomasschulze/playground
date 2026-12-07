// Describes one tweakable value (knob, switch, select) once, so the UI, the sanitiser and the defaults all follow it.

import { clamp } from './math.js';

/**
 * @typedef {object} ParamDef
 * @property {string} key
 * @property {string} label
 * @property {'range'|'select'|'toggle'} kind
 * @property {number} [min]        range only
 * @property {number} [max]        range only
 * @property {number} [step]       range only: resolution of keyboard steps and of the displayed value
 * @property {'linear'|'log'} [scale]  range only: how the knob travel maps to the value (default linear)
 * @property {string} [unit]       shown after the value, e.g. "Hz"
 * @property {readonly (string|number)[]} [options]  select only: allowed values
 * @property {number|string|boolean} default
 * @property {boolean} [advanced]  true: only shown when the instrument's Advanced switch is on
 */

/** Forces `value` into the definition's range or option list; anything unusable becomes the default. */
export function sanitizeValue(def, value) {
  if (def.kind === 'toggle') return typeof value === 'boolean' ? value : def.default;
  if (def.kind === 'select') return def.options.includes(value) ? value : def.default;
  return Number.isFinite(value) ? clamp(value, def.min, def.max) : def.default;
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

/** Knob position 0..1 of a range value (log-scaled when the def says so). Symmetric with `fromUnit`. */
export function toUnit(def, value) {
  const v = clamp(value, def.min, def.max);
  return def.scale === 'log'
    ? Math.log(v / def.min) / Math.log(def.max / def.min)
    : (v - def.min) / (def.max - def.min);
}

/** The range value at knob position `unit` (0..1). */
export function fromUnit(def, unit) {
  const u = clamp(unit, 0, 1);
  return def.scale === 'log' ? def.min * Math.pow(def.max / def.min, u) : def.min + u * (def.max - def.min);
}
