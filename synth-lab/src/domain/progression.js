// A chord progression: one scale degree per bar. Its length is the length of an instrument's pattern.
// Naming: `with*` returns a changed copy; `sanitize*` repairs anything (I/O boundary); `require*` is the strict check for values from code.

import { clamp, finiteOr } from './math.js';

export const MIN_PROGRESSION_BARS = 1;
export const MAX_PROGRESSION_BARS = 8;
export const MAX_CHORD_DEGREE = 6;
/** i VI III VII in a minor key. */
export const DEFAULT_PROGRESSION = Object.freeze([0, 5, 2, 6]);

/** Sanitises a progression from saved data or the UI: 1..8 whole degrees in 0..6 (anything else falls back to the default). @returns {number[]} */
export function sanitizeProgression(progression) {
  if (!Array.isArray(progression) || progression.length === 0) return [...DEFAULT_PROGRESSION];
  return progression.slice(0, MAX_PROGRESSION_BARS).map((d) => clamp(Math.round(finiteOr(d, 0)), 0, MAX_CHORD_DEGREE));
}

/** One bar more (a copy of the last chord), at most MAX_PROGRESSION_BARS. @returns {number[]} */
export function withBarAdded(progression) {
  return progression.length >= MAX_PROGRESSION_BARS ? [...progression] : [...progression, progression[progression.length - 1]];
}

/** The last bar removed, at least MIN_PROGRESSION_BARS stay. @returns {number[]} */
export function withBarRemoved(progression) {
  return progression.length <= MIN_PROGRESSION_BARS ? [...progression] : progression.slice(0, -1);
}

/** One bar's degree changed by `delta`, wrapping around 0..MAX_CHORD_DEGREE. @throws {RangeError} for a bad bar index @returns {number[]} */
export function withDegreeStepped(progression, bar, delta) {
  if (!Number.isInteger(bar) || bar < 0 || bar >= progression.length) throw new RangeError(`No bar ${bar} in a progression of ${progression.length}`);
  const size = MAX_CHORD_DEGREE + 1;
  return progression.map((d, i) => (i === bar ? (((d + delta) % size) + size) % size : d));
}

/**
 * Checks a progression coming from code (the strict counterpart of `sanitizeProgression`).
 * @param {any} progression
 * @returns {number[]} a copy
 * @throws {TypeError} unless it is an array of whole numbers
 * @throws {RangeError} for a length outside MIN_PROGRESSION_BARS..MAX_PROGRESSION_BARS or a degree outside 0..MAX_CHORD_DEGREE
 */
export function requireProgression(progression) {
  if (!Array.isArray(progression) || !progression.every(Number.isInteger)) throw new TypeError(`A progression is a list of whole scale degrees, got ${JSON.stringify(progression)}`);
  if (progression.length < MIN_PROGRESSION_BARS || progression.length > MAX_PROGRESSION_BARS) {
    throw new RangeError(`A progression has ${MIN_PROGRESSION_BARS}..${MAX_PROGRESSION_BARS} bars, got ${progression.length}`);
  }
  if (progression.some((d) => d < 0 || d > MAX_CHORD_DEGREE)) throw new RangeError(`Chord degrees are 0..${MAX_CHORD_DEGREE}, got ${JSON.stringify(progression)}`);
  return [...progression];
}
