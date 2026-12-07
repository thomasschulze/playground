// The one shape every note source hands to the player, and the shape the player hands to a voice.

import { clamp, finiteOr } from './math.js';
import { STEPS_PER_CYCLE } from './timing.js';

export const DEFAULT_VELOCITY = 0.7;

/**
 * @typedef {object} NoteEvent
 * @property {string} note          canonical note name, e.g. "C#2"
 * @property {number} startCycle    onset in cycles (a cycle is one 4/4 bar)
 * @property {number} lengthCycles  how long the gate stays open, in cycles (a slid chain: from its first note to the end of its last)
 * @property {number} velocity      0..1, base loudness
 * @property {number} accent        0..1, how strongly the note is accented (0 = not at all); the voice scales it by its Accent knob
 * @property {boolean} glideFromPrevious  true when the note glides in from the previous one (legato: the gate is not re-opened)
 */

/**
 * A note ready to be played by a voice: a NoteEvent with its time resolved to seconds.
 * @typedef {object} PlayableNote
 * @property {string} note              canonical note name, e.g. "C#2"
 * @property {number} durationSeconds   seconds the gate stays open (for a slid chain: through its last note)
 * @property {number} [startTimeSeconds]  start in AudioContext seconds; omit to start now
 * @property {number} velocity          0..1, base loudness
 * @property {number} accent            0..1, strength of the accent
 * @property {boolean} glideFromPrevious  glide in from the previous note instead of re-opening the gate
 */

/**
 * Anything that can say which notes start in a slice of time. It is a PURE QUERY: the same window gives the same events and
 * asking changes nothing. (Whatever changes the music by itself - variation, evolve - happens in the player's per-bar hook,
 * see `Lane.onBar` in audio/player.js, before the sources are asked.)
 * @typedef {object} NoteSource
 * @property {(fromCycle: number, toCycle: number) => NoteEvent[]} eventsBetween
 *   all events whose onset lies in [fromCycle, toCycle)
 */

/**
 * Builds a NoteEvent. A non-finite `velocity`, `accent` or `lengthCycles` (e.g. NaN from user code) falls back to a
 * default, so no NaN can reach the audio engine.
 * @param {{note: string, startCycle: number, lengthCycles?: number, velocity?: number, accent?: number, glideFromPrevious?: boolean}} fields
 * @returns {NoteEvent}
 * @throws {RangeError} when `startCycle` is not finite
 */
export function createNoteEvent({ note, startCycle, lengthCycles, velocity, accent, glideFromPrevious }) {
  if (!Number.isFinite(startCycle)) throw new RangeError(`NoteEvent startCycle must be finite, got ${startCycle}`);
  return {
    note,
    startCycle,
    lengthCycles: Math.max(0, finiteOr(lengthCycles, 1 / STEPS_PER_CYCLE)),
    velocity: clamp(finiteOr(velocity, DEFAULT_VELOCITY), 0, 1),
    accent: clamp(finiteOr(accent, 0), 0, 1),
    glideFromPrevious: glideFromPrevious === true,
  };
}
