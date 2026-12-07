// The one shape every note source hands to the player.

import { clamp, finiteOr } from './math.js';
import { STEPS_PER_CYCLE } from './timing.js';

export const DEFAULT_VELOCITY = 0.7;

/**
 * @typedef {object} NoteEvent
 * @property {string} note          canonical note name, e.g. "C#2"
 * @property {number} start         onset in cycles (a cycle is one 4/4 bar)
 * @property {number} lengthCycles  how long the gate stays open, in cycles (a slid chain: from its first note to the end of its last)
 * @property {number} velocity      0..1, base loudness
 * @property {number} accent        0..1, how strongly the note is accented (0 = not at all); the voice scales it by its Accent knob
 * @property {boolean} slide        true when the note glides in from the previous one (legato: the gate is not re-opened)
 */

/**
 * Anything that can say which notes start in a slice of time.
 * The player queries consecutive, non-overlapping windows that follow the audio clock (one per step, in order,
 * restarting from cycle 0 on every Play), so an implementation may be stateful (see EvolvingSource).
 * @typedef {object} NoteSource
 * @property {(fromCycle: number, toCycle: number) => NoteEvent[]} eventsBetween
 *   all events whose onset lies in [fromCycle, toCycle)
 */

/**
 * Builds a NoteEvent. A non-finite `velocity`, `accent` or `lengthCycles` (e.g. NaN from user code) falls back to a
 * default, so no NaN can reach the audio engine.
 * @param {{note: string, start: number, lengthCycles?: number, velocity?: number, accent?: number, slide?: boolean}} fields
 * @returns {NoteEvent}
 * @throws {RangeError} when `start` is not finite
 */
export function createNoteEvent({ note, start, lengthCycles, velocity, accent, slide }) {
  if (!Number.isFinite(start)) throw new RangeError(`NoteEvent start must be finite, got ${start}`);
  return {
    note,
    start,
    lengthCycles: Math.max(0, finiteOr(lengthCycles, 1 / STEPS_PER_CYCLE)),
    velocity: clamp(finiteOr(velocity, DEFAULT_VELOCITY), 0, 1),
    accent: clamp(finiteOr(accent, 0), 0, 1),
    slide: slide === true,
  };
}
