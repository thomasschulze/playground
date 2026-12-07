// The generative building blocks of Music Lab, ported: bass rhythms, arpeggio patterns and melodic phrases. All of them are
// deterministic given an Rng and speak in scale degrees and steps; turning them into notes is `pattern-generation.js`.

import { STEPS_PER_CYCLE } from './timing.js';
import { chordDegrees } from './theory.js';

/** @typedef {{step: number, len: number, degree: number}} PhraseNote  `step` counts from the start of the phrase */

/** Bass line rhythms: [step, length in steps, octave offset]. */
export const BASS_PATTERNS = Object.freeze({
  whole: [[0, 16, 0]],
  half: [[0, 8, 0], [8, 8, 0]],
  eighths: Array.from({ length: 8 }, (_, i) => [i * 2, 2, 0]),
  octaves: Array.from({ length: 8 }, (_, i) => [i * 2, 2, i % 2 ? 1 : 0]),
  pulse16: Array.from({ length: 16 }, (_, i) => [i, 1, 0]),
  offbeat: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 0]],
  gallop: [[0, 2, 0], [3, 1, 0], [4, 2, 0], [8, 2, 0], [11, 1, 0], [12, 2, 0]],
  syncopated: [[0, 3, 0], [3, 3, 0], [6, 2, 1], [10, 3, 0], [13, 3, 0]],
});

export const BASS_PATTERN_IDS = Object.freeze(Object.keys(BASS_PATTERNS));
export const ARP_PATTERN_IDS = Object.freeze(['up16', 'updown16', 'up8', 'broken8', 'random8', 'sparse']);

/** Names for the pattern choosers. */
export const PATTERN_LABELS = Object.freeze({
  whole: 'Whole notes', half: 'Half notes', eighths: 'Eighths', octaves: 'Octave jumps', pulse16: 'Sixteenth pulse',
  offbeat: 'Offbeat', gallop: 'Gallop', syncopated: 'Syncopated',
  up16: 'Up, sixteenths', updown16: 'Up and down, sixteenths', up8: 'Up, eighths', broken8: 'Broken, eighths',
  random8: 'Random, eighths', sparse: 'Sparse',
});

/**
 * One bar of an arpeggio: `toneIndex` indexes the chord tones extended over two octaves of the triad
 * (0..2 are the triad, 3..5 the same notes an octave up).
 * @param {string} pattern one of ARP_PATTERN_IDS
 * @param {import('./rng.js').Rng} rng  only the random patterns draw from it
 * @returns {{step: number, len: number, toneIndex: number}[]}
 * @throws {RangeError} for an unknown pattern
 */
export function arpeggioBar(pattern, rng) {
  const tones = [0, 1, 2, 3, 4, 5];
  const notes = [];
  const push = (step, len, toneIndex) => notes.push({ step, len, toneIndex });
  switch (pattern) {
    case 'up16': for (let i = 0; i < 16; i++) push(i, 1, tones[i % 4]); break;
    case 'updown16': {
      const seq = [0, 1, 2, 3, 4, 3, 2, 1];
      for (let i = 0; i < 16; i++) push(i, 1, seq[i % seq.length]);
      break;
    }
    case 'up8': for (let i = 0; i < 8; i++) push(i * 2, 2, tones[i % 3]); break;
    case 'broken8': {
      const seq = [0, 2, 1, 3, 2, 4, 3, 5];
      for (let i = 0; i < 8; i++) push(i * 2, 2, seq[i]);
      break;
    }
    case 'random8': for (let i = 0; i < 8; i++) push(i * 2, 2, Math.floor(rng() * 5)); break;
    case 'sparse': for (const s of [0, 3, 6, 10, 12]) push(s, 2, Math.floor(rng() * 5)); break;
    default: throw new RangeError(`Unknown arpeggio pattern: ${pattern}`);
  }
  return notes;
}

/** The scale degree of arpeggio tone `toneIndex` over the triad on `chord`. */
export function arpeggioDegree(chord, toneIndex, scaleLength) {
  const tones = chordDegrees(chord);
  return tones[toneIndex % tones.length] + scaleLength * Math.floor(toneIndex / tones.length);
}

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
    const len = [2, 2, 3, 4, 4, 6][Math.floor(rng() * 6)];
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
      notes.push({ step, len: Math.min(len, totalSteps - step), degree });
    }
    step += play ? len : 2;
  }
  return notes;
}

/**
 * Varies a phrase: keeps the first half (in bars) and generates the second half anew. A progression of one bar has no
 * second half and gets a completely new phrase; of an odd number of bars, the first `floor(bars / 2)` bars are kept.
 * @param {import('./rng.js').Rng} rng
 * @param {PhraseNote[]} phrase
 * @param {number[]} chords
 * @param {{density?: number, low?: number, high?: number}} [options]
 * @returns {PhraseNote[]}
 */
export function varyPhrase(rng, phrase, chords, options) {
  const keptBars = Math.floor(chords.length / 2);
  if (keptBars === 0) return generatePhrase(rng, chords, options);
  const half = keptBars * STEPS_PER_CYCLE;
  const kept = phrase.filter((n) => n.step < half);
  const fresh = generatePhrase(rng, chords.slice(keptBars), options).map((n) => ({ ...n, step: n.step + half }));
  return kept.concat(fresh);
}
