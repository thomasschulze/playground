// Seeded chord progressions (roman numerals via Tonal) with compact voicings.

import { createRng, pick } from './rng.js';
import { progressionTemplates, chordSymbols, describeChord, chordNotes, noteToMidi } from './theory.js';

/**
 * @param {{root?: string, mode?: 'major'|'minor', seed?: number, octave?: number}} options
 * @returns {{numerals: string[], symbols: string[], voicings: string[][]}}
 *   `voicings[i]` are the note names of chord `i`, one chord per bar
 * @throws {RangeError} for an unknown mode
 */
export function generateProgression({ root = 'C', mode = 'minor', seed = 1, octave = 3 } = {}) {
  const rng = createRng(seed);
  const numerals = pick(rng, progressionTemplates(mode));
  const symbols = chordSymbols(root, numerals);
  const reference = noteToMidi(`${root}${octave}`);
  const voicings = symbols.map((symbol) => {
    const { root: chordRoot, type } = describeChord(symbol);
    const high = noteToMidi(`${chordRoot}${octave}`) - reference > 6;
    return chordNotes(chordRoot, type, high ? octave - 1 : octave);
  });
  return { numerals, symbols, voicings };
}
