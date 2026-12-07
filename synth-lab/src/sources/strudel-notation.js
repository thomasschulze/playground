// Everything that knows how Strudel writes notes and patterns: reading its note names, and turning a step pattern
// into Strudel source text. Pure string work; nothing here imports a Strudel package.

import { canonicalNote, midiToNote } from '../domain/theory.js';

/** Strudel's `gain` of an accented step and of a normal one: the two values `patternToStrudelCode` writes and `StrudelSource` reads back. */
export const ACCENT_GAIN = 1;
export const NORMAL_GAIN = 0.7;

/** A gain as Strudel code writes it: "1" and ".7". */
const gainText = (gain) => String(gain).replace(/^0\./, '.');

/** How accented a hap with this `gain` is, 0..1: the normal gain reads as no accent, the accent gain as a full one (NaN stays NaN). */
export const gainToAccent = (gain) => (gain - NORMAL_GAIN) / (ACCENT_GAIN - NORMAL_GAIN);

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

/**
 * Strudel source for a step pattern: `note("c2 ~ e2 ...").gain("1 ~ .7 ...")`, one such pattern per bar joined with `cat(...)`
 * (a Strudel cycle is a bar). Accented steps get ACCENT_GAIN and the others NORMAL_GAIN, which StrudelSource reads back as the accent.
 * Slides and note lengths cannot be written like this and are left out.
 * @param {import('../domain/step-pattern.js').StepPattern} pattern
 * @param {{title?: string}} [options] `title` becomes a `//` comment (line breaks are flattened)
 */
export function patternToStrudelCode(pattern, { title = '' } = {}) {
  const bars = Array.from({ length: pattern.bars }, (_, bar) => {
    const steps = pattern.bar(bar);
    const notes = steps.map((step) => (step.on ? noteToMini(step.note) : '~'));
    const gains = steps.map((step) => (step.on ? (step.accent ? gainText(ACCENT_GAIN) : gainText(NORMAL_GAIN)) : '~'));
    return `note("${notes.join(' ')}").gain("${gains.join(' ')}")`;
  });
  const comment = title ? `// ${String(title).replace(/\s+/g, ' ').trim()}\n` : '';
  return `${comment}${bars.length === 1 ? bars[0] : `cat(\n  ${bars.join(',\n  ')}\n)`}`;
}
