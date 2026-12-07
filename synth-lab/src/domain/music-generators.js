// The generative building blocks of Music Lab, ported: bass rhythms, arpeggio patterns and melodic phrases. All of them are
// deterministic given an Rng and speak in scale degrees and steps; turning them into notes is `pattern-generation.js`.
//
// Every pattern family is one table entry `{id, label, bar(rng)}`: its ids and labels are derived from the table, so adding a
// family is adding one entry.

import { STEPS_PER_CYCLE } from './timing.js';
import { chordDegrees } from './theory.js';

/** @typedef {{step: number, lengthSteps: number, degree: number}} PhraseNote  `step` counts from the start of the phrase */
/** @typedef {{step: number, lengthSteps: number, octaveOffset: number}} BassNote  one note of a bass bar, `step` within the bar */
/** @typedef {{step: number, lengthSteps: number, toneIndex: number}} ArpNote  `toneIndex` indexes the chord tones over two octaves (0..2 triad, 3..5 an octave up) */
/** @typedef {{id: string, label: string, bar: (rng: import('./rng.js').Rng) => BassNote[]}} BassFamily */
/** @typedef {{id: string, label: string, bar: (rng: import('./rng.js').Rng) => ArpNote[]}} ArpFamily */

const family = (id, label, bar) => Object.freeze({ id, label, bar });
const fixed = (notes) => () => notes.map(([step, lengthSteps, octaveOffset]) => ({ step, lengthSteps, octaveOffset }));
const every = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const arpNotes = (list) => list.map(([step, lengthSteps, toneIndex]) => ({ step, lengthSteps, toneIndex }));

/** Bass line rhythms: one bar of notes each. @type {readonly BassFamily[]} */
export const BASS_FAMILIES = Object.freeze([
  family('whole', 'Whole notes', fixed([[0, 16, 0]])),
  family('half', 'Half notes', fixed([[0, 8, 0], [8, 8, 0]])),
  family('eighths', 'Eighths', fixed(every(8, (i) => [i * 2, 2, 0]))),
  family('octaves', 'Octave jumps', fixed(every(8, (i) => [i * 2, 2, i % 2 ? 1 : 0]))),
  family('pulse16', 'Sixteenth pulse', fixed(every(16, (i) => [i, 1, 0]))),
  family('offbeat', 'Offbeat', fixed([[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 0]])),
  family('gallop', 'Gallop', fixed([[0, 2, 0], [3, 1, 0], [4, 2, 0], [8, 2, 0], [11, 1, 0], [12, 2, 0]])),
  family('syncopated', 'Syncopated', fixed([[0, 3, 0], [3, 3, 0], [6, 2, 1], [10, 3, 0], [13, 3, 0]])),
]);

/** Arpeggio patterns: one bar each; only the random ones draw from the rng. @type {readonly ArpFamily[]} */
export const ARP_FAMILIES = Object.freeze([
  family('up16', 'Up, sixteenths', () => arpNotes(every(16, (i) => [i, 1, i % 4]))),
  family('updown16', 'Up and down, sixteenths', () => {
    const seq = [0, 1, 2, 3, 4, 3, 2, 1];
    return arpNotes(every(16, (i) => [i, 1, seq[i % seq.length]]));
  }),
  family('up8', 'Up, eighths', () => arpNotes(every(8, (i) => [i * 2, 2, i % 3]))),
  family('broken8', 'Broken, eighths', () => {
    const seq = [0, 2, 1, 3, 2, 4, 3, 5];
    return arpNotes(every(8, (i) => [i * 2, 2, seq[i]]));
  }),
  family('random8', 'Random, eighths', (rng) => arpNotes(every(8, (i) => [i * 2, 2, Math.floor(rng() * 5)]))),
  family('sparse', 'Sparse', (rng) => arpNotes([0, 3, 6, 10, 12].map((step) => [step, 2, Math.floor(rng() * 5)]))),
]);

export const BASS_PATTERN_IDS = Object.freeze(BASS_FAMILIES.map((f) => f.id));
export const ARP_PATTERN_IDS = Object.freeze(ARP_FAMILIES.map((f) => f.id));

/** Names for the pattern choosers, derived from the family tables. */
export const PATTERN_LABELS = Object.freeze(Object.fromEntries([...BASS_FAMILIES, ...ARP_FAMILIES].map((f) => [f.id, f.label])));

const findFamily = (families, id, what) => {
  const found = families.find((f) => f.id === id);
  if (!found) throw new RangeError(`Unknown ${what} pattern: ${id}`);
  return found;
};

/**
 * One bar of a bass rhythm.
 * @param {import('./rng.js').Rng} rng  only the random patterns draw from it
 * @param {string} id a BASS_PATTERN_IDS entry
 * @throws {RangeError} for an unknown pattern
 * @returns {BassNote[]}
 */
export const bassBar = (rng, id) => findFamily(BASS_FAMILIES, id, 'bass').bar(rng);

/**
 * One bar of an arpeggio.
 * @param {import('./rng.js').Rng} rng  only the random patterns draw from it
 * @param {string} id one of ARP_PATTERN_IDS
 * @returns {ArpNote[]}
 * @throws {RangeError} for an unknown pattern
 */
export const arpeggioBar = (rng, id) => findFamily(ARP_FAMILIES, id, 'arpeggio').bar(rng);

/** The scale degree of arpeggio tone `toneIndex` over the triad on `chord`. */
export function arpeggioDegree(chord, toneIndex, scaleLength) {
  const tones = chordDegrees(chord);
  return tones[toneIndex % tones.length] + scaleLength * Math.floor(toneIndex / tones.length);
}

/**
 * How many bars of a `barCount`-bar pattern a variation keeps from the previous pass: the first half (rounded down), so a
 * one-bar pattern is replaced completely. Shared by phrase variation and by `generatePattern`'s variation of the other modes.
 */
export const keptBars = (barCount) => Math.floor(barCount / 2);

/**
 * A melodic phrase over `chords` (one chord degree per bar): chord tones on the strong beats, stepwise motion between.
 * @param {import('./rng.js').Rng} rng
 * @param {number[]} chords
 * @param {{density?: number, low?: number, high?: number}} [options]  `low`/`high`: lowest and highest scale degree
 * @returns {PhraseNote[]}
 */
export function generatePhrase(rng, chords, { density = 0.5, low = 0, high = 9 } = {}) {
  const notes = [];
  let degree = Math.round((low + high) / 2);
  const totalSteps = chords.length * STEPS_PER_CYCLE;
  let step = 0;
  while (step < totalSteps) {
    const inBar = step % STEPS_PER_CYCLE;
    const strong = inBar % 4 === 0;
    const play = rng() < (strong ? density + 0.35 : density * 0.6);
    const lengthSteps = [2, 2, 3, 4, 4, 6][Math.floor(rng() * 6)];
    if (play) {
      const chord = chords[Math.floor(step / STEPS_PER_CYCLE)];
      if (inBar === 0 || (strong && rng() < 0.5)) {
        // land on a chord tone near the current pitch
        const options = chordDegrees(chord).flatMap((d) => [d - 7, d, d + 7]).filter((d) => d >= low && d <= high);
        options.sort((a, b) => Math.abs(a - degree) - Math.abs(b - degree));
        degree = options[0] ?? degree;
      } else {
        degree += [-2, -1, -1, 1, 1, 2, 3, -3][Math.floor(rng() * 8)];
        degree = Math.min(high, Math.max(low, degree));
      }
      notes.push({ step, lengthSteps: Math.min(lengthSteps, totalSteps - step), degree });
    }
    step += play ? lengthSteps : 2;
  }
  return notes;
}

/**
 * Varies a phrase: keeps the first `keptBars` bars and generates the rest anew. A progression of one bar has no
 * kept half and gets a completely new phrase.
 * @param {import('./rng.js').Rng} rng
 * @param {PhraseNote[]} phrase
 * @param {number[]} chords
 * @param {{density?: number, low?: number, high?: number}} [options]
 * @returns {PhraseNote[]}
 */
export function varyPhrase(rng, phrase, chords, options) {
  const kept = keptBars(chords.length);
  if (kept === 0) return generatePhrase(rng, chords, options);
  const half = kept * STEPS_PER_CYCLE;
  const keptNotes = phrase.filter((n) => n.step < half);
  const fresh = generatePhrase(rng, chords.slice(kept), options).map((n) => ({ ...n, step: n.step + half }));
  return keptNotes.concat(fresh);
}
