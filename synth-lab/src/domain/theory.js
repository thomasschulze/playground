// Music-theory helpers. This is the only module that talks to Tonal.
// Notes are passed around as canonical sharp names like "C#4".
// Error policy: unknown scales, chords and modes are programmer errors and throw; note parsers return null.

import { Note, Scale, Chord, Progression } from 'tonal';
import { clamp } from './math.js';

export const ROOT_NOTES = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);

/** @typedef {{id: string, label: string}} Choice  `id` is what Tonal and persisted data use, `label` is for people */
const choice = (id, label) => Object.freeze({ id, label });

/** @type {readonly Choice[]} */
export const SCALE_TYPES = Object.freeze([
  choice('major', 'Major'),
  choice('minor', 'Natural minor'),
  choice('dorian', 'Dorian'),
  choice('phrygian', 'Phrygian'),
  choice('lydian', 'Lydian'),
  choice('mixolydian', 'Mixolydian'),
  choice('major pentatonic', 'Major pentatonic'),
  choice('minor pentatonic', 'Minor pentatonic'),
  choice('blues', 'Blues'),
  choice('harmonic minor', 'Harmonic minor'),
  choice('whole tone', 'Whole tone'),
]);

/** @type {readonly Choice[]} */
export const CHORD_TYPES = Object.freeze([
  choice('M', 'Major'),
  choice('m', 'Minor'),
  choice('maj7', 'Major 7'),
  choice('m7', 'Minor 7'),
  choice('7', 'Dominant 7'),
  choice('sus2', 'Sus 2'),
  choice('sus4', 'Sus 4'),
  choice('dim', 'Diminished'),
]);

export const isScaleType = (id) => SCALE_TYPES.some((c) => c.id === id);
export const isChordType = (id) => CHORD_TYPES.some((c) => c.id === id);

/** @throws {RangeError} for an unknown scale id */
export function scaleTypeLabel(id) {
  const found = SCALE_TYPES.find((c) => c.id === id);
  if (!found) throw new RangeError(`Unknown scale type: ${id}`);
  return found.label;
}

const MIN_MIDI = 0;
const MAX_MIDI = 127;

/** @returns {number|null} MIDI number of a note name, or null if it is not a note. */
export function noteToMidi(name) {
  const midi = Note.midi(name);
  return midi === null || midi === undefined ? null : midi;
}

/** @returns {string} canonical sharp note name for a MIDI number (clamped to 0..127). */
export function midiToNote(midi) {
  return Note.fromMidiSharps(clamp(Math.round(midi), MIN_MIDI, MAX_MIDI));
}

/** Rewrites any valid note name (e.g. "Eb3") as the canonical sharp spelling ("D#3"); null when it is not a note. */
export function canonicalNote(name) {
  const midi = noteToMidi(name);
  return midi === null ? null : midiToNote(midi);
}

/** "C#4" -> "C#" */
export const pitchClass = (note) => Note.pitchClass(note);

/**
 * Notes of a scale from `root` at `lowOctave` up to `root` `octaves` higher (inclusive), lowest first.
 * @returns {string[]}
 * @throws {RangeError} for an unknown scale type or root
 */
export function scaleRange(root, scaleType, lowOctave, octaves = 1) {
  const from = `${root}${lowOctave}`;
  const to = `${root}${lowOctave + octaves}`;
  const notes = Scale.rangeOf(`${root} ${scaleType}`)(from, to);
  if (notes.length === 0) throw new RangeError(`Unknown scale or range: ${root} ${scaleType} ${from}-${to}`);
  return notes.map(canonicalNote).filter(Boolean);
}

/**
 * Chord tones of `root` + chord type, stacked upwards starting in `octave`.
 * @throws {RangeError} for an unknown chord type
 */
export function chordNotes(root, chordType, octave) {
  const chord = Chord.get(`${root}${chordType}`);
  if (chord.empty) throw new RangeError(`Unknown chord: ${root}${chordType}`);
  const base = `${root}${octave}`;
  return chord.intervals.map((interval) => canonicalNote(Note.transpose(base, interval)));
}

const PROGRESSION_NUMERALS = Object.freeze({
  major: [['I', 'V', 'vi', 'IV'], ['I', 'vi', 'IV', 'V'], ['ii', 'V', 'I', 'vi'], ['I', 'IV', 'V', 'IV'], ['vi', 'IV', 'I', 'V']],
  minor: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'iv', 'v', 'i'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bIII', 'iv', 'bVI'], ['i', 'iv', 'bVI', 'v']],
});

export const PROGRESSION_MODES = Object.freeze(Object.keys(PROGRESSION_NUMERALS));

/** @throws {RangeError} for an unknown mode */
export function progressionTemplates(mode) {
  const templates = PROGRESSION_NUMERALS[mode];
  if (!templates) throw new RangeError(`Unknown progression mode: ${mode}`);
  return templates;
}

/** Resolves roman numerals to chord symbols such as "Am" in the key of `root`. */
export function chordSymbols(root, numerals) {
  return Progression.fromRomanNumerals(root, numerals);
}

/** Splits a chord symbol like "F#m7" into its root and Tonal chord type. */
export function describeChord(symbol) {
  const chord = Chord.get(symbol);
  if (chord.empty) throw new RangeError(`Unknown chord symbol: ${symbol}`);
  return { root: chord.tonic, type: chord.aliases[0] ?? '' };
}
