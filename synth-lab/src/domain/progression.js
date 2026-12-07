// A chord progression: one scale degree per bar. Its length is the length of an instrument's pattern.

import { clamp, finiteOr } from './math.js';

export const MIN_PROGRESSION_BARS = 1;
export const MAX_PROGRESSION_BARS = 8;
export const MAX_DEGREE = 6;
/** i VI III VII in a minor key. */
export const DEFAULT_PROGRESSION = Object.freeze([0, 5, 2, 6]);

/** Sanitises a progression from saved data or the UI: 1..8 whole degrees in 0..6 (anything else falls back to the default). @returns {number[]} */
export function sanitizeProgression(progression) {
  if (!Array.isArray(progression) || progression.length === 0) return [...DEFAULT_PROGRESSION];
  return progression.slice(0, MAX_PROGRESSION_BARS).map((d) => clamp(Math.round(finiteOr(d, 0)), 0, MAX_DEGREE));
}

/** One bar more (a copy of the last chord), at most MAX_PROGRESSION_BARS. @returns {number[]} */
export function addBar(progression) {
  return progression.length >= MAX_PROGRESSION_BARS ? [...progression] : [...progression, progression[progression.length - 1]];
}

/** The last bar removed, at least MIN_PROGRESSION_BARS stay. @returns {number[]} */
export function removeBar(progression) {
  return progression.length <= MIN_PROGRESSION_BARS ? [...progression] : progression.slice(0, -1);
}

/** One bar's degree changed by `delta`, wrapping around 0..MAX_DEGREE. @throws {RangeError} for a bad bar index @returns {number[]} */
export function stepDegree(progression, bar, delta) {
  if (!Number.isInteger(bar) || bar < 0 || bar >= progression.length) throw new RangeError(`No bar ${bar} in a progression of ${progression.length}`);
  const size = MAX_DEGREE + 1;
  return progression.map((d, i) => (i === bar ? (((d + delta) % size) + size) % size : d));
}
