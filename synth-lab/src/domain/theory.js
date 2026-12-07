// Music-theory helpers. Tonal (note names and MIDI numbers) is only used here. The scales are interval tables (the ten of
// Music Lab); notes are passed around as canonical sharp names like "C#4".
// Error policy: unknown scales are programmer errors and throw; note parsers return null; `sanitizeKey` is an I/O boundary.

import { Note } from 'tonal';
import { clamp } from './math.js';

export const ROOT_NOTES = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);

/** Semitones above the root, one entry per scale degree. */
export const SCALES = Object.freeze({
  ionian: Object.freeze([0, 2, 4, 5, 7, 9, 11]),
  lydian: Object.freeze([0, 2, 4, 6, 7, 9, 11]),
  dorian: Object.freeze([0, 2, 3, 5, 7, 9, 10]),
  aeolian: Object.freeze([0, 2, 3, 5, 7, 8, 10]),
  phrygian: Object.freeze([0, 1, 3, 5, 7, 8, 10]),
  phrygianDominant: Object.freeze([0, 1, 4, 5, 7, 8, 10]),
  harmonicMinor: Object.freeze([0, 2, 3, 5, 7, 8, 11]),
  locrian: Object.freeze([0, 1, 3, 5, 6, 8, 10]),
  wholeTone: Object.freeze([0, 2, 4, 6, 8, 10]),
  pentaMinor: Object.freeze([0, 3, 5, 7, 10]),
});

/** @typedef {{id: keyof typeof SCALES, label: string}} Choice  `id` is what persisted data uses, `label` is for people */
const choice = (id, label) => Object.freeze({ id, label });

/** @type {readonly Choice[]} */
export const SCALE_TYPES = Object.freeze([
  choice('ionian', 'Ionian (major)'),
  choice('lydian', 'Lydian'),
  choice('dorian', 'Dorian'),
  choice('aeolian', 'Aeolian (minor)'),
  choice('phrygian', 'Phrygian'),
  choice('phrygianDominant', 'Phrygian dominant'),
  choice('harmonicMinor', 'Harmonic minor'),
  choice('locrian', 'Locrian'),
  choice('wholeTone', 'Whole tone'),
  choice('pentaMinor', 'Minor pentatonic'),
]);

export const isScaleType = (id) => Object.hasOwn(SCALES, id);

/** @throws {RangeError} for an unknown scale id */
export function scaleTypeLabel(id) {
  const found = SCALE_TYPES.find((c) => c.id === id);
  if (!found) throw new RangeError(`Unknown scale type: ${id}`);
  return found.label;
}

/** @typedef {{root: string, scaleType: keyof typeof SCALES}} Key  a ROOT_NOTES entry and a SCALE_TYPES id */

export const DEFAULT_KEY = Object.freeze({ root: 'C', scaleType: 'aeolian' });

/**
 * Applies a patch to a key, strictly (the counterpart of the lenient `sanitizeKey`).
 * @param {Key} current
 * @param {Partial<Key>} patch
 * @returns {Key}
 * @throws {RangeError} for a root or scale that does not exist
 */
export function patchKey(current, patch) {
  const next = { ...current, ...Object.fromEntries(Object.entries(patch ?? {}).filter(([, v]) => v !== undefined)) };
  if (!ROOT_NOTES.includes(next.root)) throw new RangeError(`Unknown root: ${JSON.stringify(next.root)}`);
  if (!isScaleType(next.scaleType)) throw new RangeError(`Unknown scale: ${JSON.stringify(next.scaleType)}`);
  return { root: next.root, scaleType: next.scaleType };
}

/** Sanitises a key from saved data or the UI. @returns {Key} */
export function sanitizeKey(key) {
  return {
    root: ROOT_NOTES.includes(key?.root) ? key.root : DEFAULT_KEY.root,
    scaleType: isScaleType(key?.scaleType) ? key.scaleType : DEFAULT_KEY.scaleType,
  };
}

const MIN_MIDI = 0;
const MAX_MIDI = 127;
/** MIDI number of C3: the roots are placed in the octave above it, and an instrument's octave offset is relative to that. */
const ROOT_OCTAVE_BASE = 48;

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

/** MIDI number of the key's root in the octave of C3 (C = 48 ... B = 59). @throws {RangeError} for an unknown root */
export function rootMidi(root) {
  const pitch = ROOT_NOTES.indexOf(root);
  if (pitch < 0) throw new RangeError(`Unknown root note: ${root}`);
  return ROOT_OCTAVE_BASE + pitch;
}

/**
 * Scale degree (may be negative or exceed the scale length) -> MIDI note.
 * @param {number} root  MIDI number of degree 0
 * @param {keyof typeof SCALES} scaleType
 * @throws {RangeError} for an unknown scale type
 */
export function degreeToMidi(root, scaleType, degree) {
  const scale = SCALES[scaleType];
  if (!scale) throw new RangeError(`Unknown scale type: ${scaleType}`);
  const n = scale.length;
  const octave = Math.floor(degree / n);
  return root + octave * 12 + scale[((degree % n) + n) % n];
}

/** Stacked-thirds chord on a scale degree, as scale degrees. */
export function chordDegrees(degree, size = 3) {
  return Array.from({ length: size }, (_, i) => degree + i * 2);
}

const NUMERALS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

/** Roman numeral of the triad on `degree` in a scale: upper case for a major triad, lower case otherwise, `°` for diminished. */
export function chordLabel(scaleType, degree) {
  const root = degreeToMidi(0, scaleType, degree);
  const third = degreeToMidi(0, scaleType, degree + 2) - root;
  const fifth = degreeToMidi(0, scaleType, degree + 4) - root;
  const numeral = NUMERALS[((degree % NUMERALS.length) + NUMERALS.length) % NUMERALS.length];
  if (third === 4) return numeral.toUpperCase();
  return third === 3 && fifth === 6 ? `${numeral}°` : numeral;
}

/**
 * Every note of the key across four octaves around an instrument's register, lowest first: what the sequencer rows offer.
 * @param {Key} key
 * @param {number} octave  the instrument's octave offset
 * @returns {string[]}
 */
export function scalePool(key, octave) {
  const n = SCALES[key.scaleType].length;
  const root = rootMidi(key.root) + 12 * octave;
  return Array.from({ length: 4 * n }, (_, i) => midiToNote(degreeToMidi(root, key.scaleType, i - n)));
}

/**
 * The note one pool position above (`direction` 1) or below (-1) `note`. A note outside the pool (e.g. after a key change)
 * moves to the nearest pool note in that direction; at either end of the pool it stays at the end.
 * @param {string[]} pool  notes of the key, lowest first
 * @param {string} note
 * @param {1|-1} direction
 */
export function shiftNote(pool, note, direction) {
  const midi = noteToMidi(note);
  const poolMidi = pool.map(noteToMidi);
  if (direction > 0) return pool[poolMidi.findIndex((m) => m > midi)] ?? pool[pool.length - 1];
  const below = poolMidi.map((m, i) => (m < midi ? i : -1)).filter((i) => i >= 0);
  return pool[below.length > 0 ? below[below.length - 1] : 0];
}
