// The time model, defined once. A *cycle* is one bar of 4/4 and is divided into STEPS_PER_CYCLE equal steps.
// Note sources speak in cycles, the player turns cycles into seconds.

import { rangeDef, sanitizeValue, requireInRange } from './param-def.js';

export const STEPS_PER_CYCLE = 16;
export const CYCLE_BEATS = 4;

/** The tempo, in beats (quarter notes) per minute: the one definition of its range, default and step. */
export const BPM_DEF = rangeDef('bpm', 'BPM', 40, 200, 1, 124);
export const MIN_BPM = BPM_DEF.min;
export const MAX_BPM = BPM_DEF.max;

/** Tolerance when mapping a floating-point cycle position to a whole bar or step index. */
export const CYCLE_EPSILON = 1e-9;

/** The whole bar (counted from 0) that the cycle position `cycle` lies in; tolerant of floating-point error just below a bar line. */
export const barOf = (cycle) => Math.floor(cycle + CYCLE_EPSILON) || 0; // `|| 0` turns -0 into 0

/** Seconds one cycle (bar) lasts at `bpm` beats per minute. */
export const cycleSeconds = (bpm) => (60 / bpm) * CYCLE_BEATS;

/** Repairs a tempo from saved data: out of range is clamped, anything unusable gives the default. @returns {number} */
export const sanitizeBpm = (value) => sanitizeValue(BPM_DEF, value);

/** Keeps a tempo from code inside MIN_BPM..MAX_BPM. @throws {TypeError} when `bpm` is not a finite number @returns {number} */
export const requireBpm = (bpm) => requireInRange(BPM_DEF, bpm);
