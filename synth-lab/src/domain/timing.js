// The time model, defined once. A *cycle* is one bar of 4/4 and is divided into STEPS_PER_CYCLE equal steps.
// Note sources speak in cycles, the player turns cycles into seconds.

import { clamp } from './math.js';

export const STEPS_PER_CYCLE = 16;
export const CYCLE_BEATS = 4;

export const MIN_BPM = 40;
export const MAX_BPM = 200;

/** Tolerance when mapping a floating-point cycle position to a whole bar or step index. */
export const CYCLE_EPSILON = 1e-9;

/** The whole bar (counted from 0) that the cycle position `cycle` lies in; tolerant of floating-point error just below a bar line. */
export const barOf = (cycle) => Math.floor(cycle + CYCLE_EPSILON) || 0; // `|| 0` turns -0 into 0

/** Seconds one cycle (bar) lasts at `bpm` beats per minute. */
export const cycleSeconds = (bpm) => (60 / bpm) * CYCLE_BEATS;

/** Keeps a tempo inside MIN_BPM..MAX_BPM. @throws {TypeError} when `bpm` is not a finite number */
export function clampBpm(bpm) {
  if (!Number.isFinite(bpm)) throw new TypeError(`bpm must be a finite number, got ${bpm}`);
  return clamp(bpm, MIN_BPM, MAX_BPM);
}
