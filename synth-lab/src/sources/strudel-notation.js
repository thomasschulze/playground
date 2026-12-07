// Everything that knows how Strudel writes notes and patterns: reading its note names, and turning step patterns
// and chord progressions into Strudel source text. Pure string work; nothing here imports a Strudel package.

import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { canonicalNote, midiToNote } from '../domain/theory.js';
import { pick } from '../domain/rng.js';

/** Optional one-line transformations a generated pattern may receive (all valid Strudel). */
export const VARIATIONS = Object.freeze([
  '',
  '.every(4, rev)',
  '.degradeBy(0.15)',
  '.sometimes(x => x.fast(2))',
  '.every(3, x => x.slow(2))',
]);

const LOOSE_NOTE = /^([a-g])([#bsf]*)(-?\d+)?$/i;
const STRUDEL_DEFAULT_OCTAVE = 3;

/**
 * Reads a note the way Strudel writes it: "c3", "eb3", "cs3", "f" (no octave means octave 3), or a MIDI number.
 * @returns {string|null} canonical note name, or null when the value is not a note.
 */
export function parseLooseNote(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? midiToNote(value) : null;
  if (typeof value !== 'string') return null;
  const match = LOOSE_NOTE.exec(value.trim());
  if (!match) return null;
  const [, letter, accidentals, octave] = match;
  const normalized = accidentals.replace(/s/gi, '#').replace(/f/gi, 'b');
  return canonicalNote(`${letter.toUpperCase()}${normalized}${octave ?? STRUDEL_DEFAULT_OCTAVE}`);
}

/** Note name as Strudel mini-notation spells it, e.g. "C#3" -> "c#3". */
export const noteToMini = (name) => name.toLowerCase();

/** A held note may not run past the bar or over the next onset. */
function holdLength(pattern, step, wanted) {
  for (let k = 1; k < wanted; k++) {
    if (step + k >= STEPS_PER_CYCLE || pattern.notesAt(step + k).length > 0) return k;
  }
  return wanted;
}

function stepToken(notes) {
  const names = notes.map((n) => noteToMini(n.note));
  return names.length === 1 ? names[0] : `[${names.join(',')}]`;
}

/**
 * Mini-notation for one bar: notes sound for their length (`@n`), `~` marks rests.
 * Chords use the longest note length of the step.
 * @param {import('../domain/step-pattern.js').StepPattern} pattern
 */
export function stepPatternToMini(pattern) {
  const tokens = [];
  for (let step = 0; step < STEPS_PER_CYCLE; step++) {
    const notes = pattern.notesAt(step);
    if (notes.length === 0) {
      tokens.push('~');
      continue;
    }
    const length = holdLength(pattern, step, Math.max(...notes.map((n) => n.lengthSteps)));
    tokens.push(length > 1 ? `${stepToken(notes)}@${length}` : stepToken(notes));
    step += length - 1;
  }
  return tokens.join(' ');
}

const commentLine = (title) => (title ? `// ${String(title).replace(/\s+/g, ' ').trim()}\n` : '');

/**
 * Strudel source for a step pattern, e.g. `note("c3 ~ e3 ...")`.
 * @param {import('../domain/step-pattern.js').StepPattern} pattern
 * @param {{title?: string, variationRng?: import('../domain/rng.js').Rng}} [options]
 *   `title` becomes a `//` comment (line breaks are flattened); with a `variationRng` one of VARIATIONS is appended
 */
export function patternToStrudelCode(pattern, { title = '', variationRng = null } = {}) {
  const variation = variationRng ? pick(variationRng, VARIATIONS) : '';
  return `${commentLine(title)}note("${stepPatternToMini(pattern)}")${variation}`;
}

/**
 * One chord per bar, cycling through the progression: `note("<[c3,e3,g3] [a2,c3,e3] ...>")`.
 * @param {string[][]} voicings note names of each chord, one array per bar
 * @param {{title?: string}} [options]
 */
export function progressionToStrudelCode(voicings, { title = '' } = {}) {
  const chords = voicings.map((notes) => `[${notes.map(noteToMini).join(',')}]`).join(' ');
  return `${commentLine(title)}note("<${chords}>")`;
}
