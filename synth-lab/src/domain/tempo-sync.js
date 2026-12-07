// Musical time divisions for tempo-synced effects. Beats are quarter notes; the header BPM counts quarter notes.

import { CYCLE_BEATS } from './timing.js';

/** @typedef {{id: string, label: string, beats: number}} Division */

const division = (id, label, beats) => Object.freeze({ id, label, beats });

/** Note divisions usable for delay times and reverb pre-delay, longest first. @type {readonly Division[]} */
export const DIVISIONS = Object.freeze([
  division('1/2', '1/2', 2),
  division('1/4d', '1/4 dotted', 1.5),
  division('1/4', '1/4', 1),
  division('1/4t', '1/4 triplet', 2 / 3),
  division('1/8d', '1/8 dotted', 0.75),
  division('1/8', '1/8', 0.5),
  division('1/8t', '1/8 triplet', 1 / 3),
  division('1/16d', '1/16 dotted', 0.375),
  division('1/16', '1/16', 0.25),
  division('1/16t', '1/16 triplet', 1 / 6),
]);

/** Reverb lengths measured in bars, shortest first. @type {readonly Division[]} */
export const REVERB_LENGTHS = Object.freeze([
  division('1/2bar', '1/2 bar', CYCLE_BEATS / 2),
  division('1bar', '1 bar', CYCLE_BEATS),
  division('2bars', '2 bars', CYCLE_BEATS * 2),
  division('4bars', '4 bars', CYCLE_BEATS * 4),
]);

export const MIN_REVERB_SECONDS = 0.2;
export const MAX_REVERB_SECONDS = 12;

const lookup = (list, id, what) => {
  const found = list.find((entry) => entry.id === id);
  if (!found) throw new RangeError(`Unknown ${what}: ${id}`);
  return found;
};

/** Seconds that `beats` quarter notes last at `bpm`. */
const beatsToSeconds = (beats, bpm) => (beats * 60) / bpm;

/**
 * Length of a note division in seconds, e.g. "1/8" at 120 BPM = 0.25 s.
 * @throws {RangeError} for an unknown division id
 */
export function syncedSeconds(divisionId, bpm) {
  return beatsToSeconds(lookup(DIVISIONS, divisionId, 'division').beats, bpm);
}

/**
 * Reverb decay that is as long as `lengthId` bars/beats at `bpm`, kept within what a convolution reverb can generate.
 * @throws {RangeError} for an unknown length id
 */
export function syncedDecaySeconds(lengthId, bpm) {
  const seconds = beatsToSeconds(lookup(REVERB_LENGTHS, lengthId, 'reverb length').beats, bpm);
  return Math.min(MAX_REVERB_SECONDS, Math.max(MIN_REVERB_SECONDS, seconds));
}
