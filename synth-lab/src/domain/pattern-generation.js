// Seeded generation of a whole pattern (one bar per bar of the progression) in one of three modes ported from Music Lab:
//   pattern   a bass rhythm that follows the chord root of each bar
//   arpeggio  an arpeggio over the chord tones
//   phrase    a melodic phrase spanning the progression
// plus the 303 layer on top: accents on strong steps, slides between notes that follow each other directly.
// Same key + progression + options + variation index => same pattern. Error policy: options are sanitised (this is where
// the UI and saved sessions enter); a bad key in `generatePattern` is a programmer error and throws.

import { createRng, variationSeed } from './rng.js';
import { clamp, finiteOr } from './math.js';
import { StepPattern } from './step-pattern.js';
import { STEPS_PER_CYCLE } from './timing.js';
import { SCALES, isScaleType, rootMidi, degreeToMidi, midiToNote } from './theory.js';
import { sanitizeProgression } from './progression.js';
import {
  BASS_PATTERNS, BASS_PATTERN_IDS, ARP_PATTERN_IDS, arpeggioBar, arpeggioDegree, generatePhrase, varyPhrase,
} from './music-generators.js';

/** @typedef {import('./theory.js').Key} Key */

export const MIN_OCTAVE = -3;
export const MAX_OCTAVE = 3;
export const MIN_DEGREE = -7;
export const MAX_DEGREE_LIMIT = 21;

/** @type {readonly {id: 'pattern'|'arpeggio'|'phrase', label: string}[]} */
export const GENERATOR_MODES = Object.freeze([
  Object.freeze({ id: 'pattern', label: 'Pattern' }),
  Object.freeze({ id: 'arpeggio', label: 'Arpeggio' }),
  Object.freeze({ id: 'phrase', label: 'Phrase' }),
]);

/** How the generated pattern changes from one pass through the progression to the next. */
export const VARIATIONS = Object.freeze([
  Object.freeze({ id: 'fresh', label: 'Fresh each cycle' }),
  Object.freeze({ id: 'vary', label: 'Vary every other cycle' }),
  Object.freeze({ id: 'keep', label: 'Keep (static)' }),
]);

/**
 * @typedef {object} GeneratorOptions
 * @property {number} seed                 same seed + options + key + progression => same pattern
 * @property {'pattern'|'arpeggio'|'phrase'} mode
 * @property {string} bassPattern          a BASS_PATTERN_IDS entry (mode `pattern`)
 * @property {string} arpPattern           an ARP_PATTERN_IDS entry (mode `arpeggio`)
 * @property {number} density              0..1: phrase: Music Lab's density; pattern/arpeggio: chance that a note is kept (each bar's first note always is)
 * @property {number} low                  lowest scale degree of a phrase
 * @property {number} high                 highest scale degree of a phrase
 * @property {number} octave               MIN_OCTAVE..MAX_OCTAVE, octaves above the register of the key's root (C3 octave)
 * @property {number} accentProbability    0..1, chance that a note on a strong step (1, 5, 9, 13) is accented
 * @property {number} slideProbability     0..1, chance that a note glides into a note that follows it directly
 * @property {number} humanize             0..1, random velocity variation at playback
 * @property {'fresh'|'vary'|'keep'} variation
 */

const numeric = (value, fallback) => finiteOr(typeof value === 'string' && value.trim() !== '' ? Number(value) : value, fallback);
const spec = (fallback, sanitize) => Object.freeze({ fallback, sanitize });
const oneOf = (list) => (v, fb) => (list.includes(v) ? v : fb);

/** Default and sanitiser of every option: the single definition of a valid GeneratorOptions. `sanitize(value, fallback)`. */
const OPTION_SPECS = Object.freeze({
  seed: spec(1, (v, fb) => Math.max(1, Math.round(numeric(v, fb)))),
  mode: spec('pattern', oneOf(GENERATOR_MODES.map((m) => m.id))),
  bassPattern: spec('eighths', oneOf(BASS_PATTERN_IDS)),
  arpPattern: spec('up8', oneOf(ARP_PATTERN_IDS)),
  density: spec(0.7, (v, fb) => clamp(numeric(v, fb), 0, 1)),
  low: spec(0, (v, fb) => clamp(Math.round(numeric(v, fb)), MIN_DEGREE, MAX_DEGREE_LIMIT)),
  high: spec(9, (v, fb) => clamp(Math.round(numeric(v, fb)), MIN_DEGREE, MAX_DEGREE_LIMIT)),
  octave: spec(0, (v, fb) => clamp(Math.round(numeric(v, fb)), MIN_OCTAVE, MAX_OCTAVE)),
  accentProbability: spec(0.25, (v, fb) => clamp(numeric(v, fb), 0, 1)),
  slideProbability: spec(0.2, (v, fb) => clamp(numeric(v, fb), 0, 1)),
  humanize: spec(0, (v, fb) => clamp(numeric(v, fb), 0, 1)),
  variation: spec('keep', oneOf(VARIATIONS.map((x) => x.id))),
});

/** @type {Readonly<GeneratorOptions>} */
export const DEFAULT_GENERATOR_OPTIONS = Object.freeze(Object.fromEntries(Object.entries(OPTION_SPECS).map(([k, { fallback }]) => [k, fallback])));

/** Fills in defaults and clamps every option into its range (unknown keys are dropped; `high` is never below `low`). @returns {GeneratorOptions} */
export function sanitizeGeneratorOptions(options = {}) {
  const result = Object.fromEntries(Object.entries(OPTION_SPECS).map(([key, { fallback, sanitize }]) => [key, sanitize(options?.[key], fallback)]));
  result.high = Math.max(result.high, result.low);
  return result;
}

/**
 * @param {{key: Key, progression: number[], options: Partial<GeneratorOptions>}} context
 * @param {object} [take]
 * @param {number} [take.cycle=0]  which pass through the progression this is: 0 is the seed's own music, later cycles are variations of it
 * @param {{pattern: StepPattern, phrase: import('./music-generators.js').PhraseNote[]|null}} [take.previous]  the previous cycle (for `vary`)
 * @param {boolean[]} [take.frozen]  bars (by index) to take over from `previous.pattern` unchanged
 * @returns {{pattern: StepPattern, phrase: import('./music-generators.js').PhraseNote[]|null}}  `phrase` is set in mode `phrase` only
 * @throws {RangeError} for an unknown scale or root in `key` (an unknown mode in `options` is repaired to the default)
 */
export function generatePattern({ key, progression, options }, { cycle = 0, previous = null, frozen = [] } = {}) {
  if (!isScaleType(key.scaleType)) throw new RangeError(`Unknown scale: ${key.scaleType}`);
  const o = sanitizeGeneratorOptions(options);
  const chords = sanitizeProgression(progression);
  const seed = variationSeed(o.seed, cycle);
  const rng = createRng(seed);
  // separate streams: changing a probability never changes which notes are drawn, and vice versa
  const thinRng = createRng(seed ^ 0x51ed270b);
  const layerRng = createRng(seed ^ 0x2545f491);
  const root = rootMidi(key.root) + 12 * o.octave;
  const scaleLength = SCALES[key.scaleType].length;
  const midiOf = (degree, octaves = 0) => degreeToMidi(root, key.scaleType, degree) + 12 * octaves;
  const varying = o.variation === 'vary' && cycle % 2 === 1;

  let phrase = null;
  /** @type {{step: number, len: number, midi: number}[]} */
  let notes = [];
  if (o.mode === 'pattern') {
    chords.forEach((chord, bar) => {
      for (const [step, len, octaves] of BASS_PATTERNS[o.bassPattern]) notes.push({ step: bar * STEPS_PER_CYCLE + step, len, midi: midiOf(chord, octaves) });
    });
  } else if (o.mode === 'arpeggio') {
    chords.forEach((chord, bar) => {
      for (const n of arpeggioBar(o.arpPattern, rng)) notes.push({ step: bar * STEPS_PER_CYCLE + n.step, len: n.len, midi: midiOf(arpeggioDegree(chord, n.toneIndex, scaleLength)) });
    });
  } else {
    const opts = { density: o.density, low: o.low, high: o.high };
    phrase = varying && previous?.phrase ? varyPhrase(rng, previous.phrase, chords, opts) : generatePhrase(rng, chords, opts);
    notes = phrase.map((n) => ({ step: n.step, len: n.len, midi: midiOf(n.degree) }));
  }

  if (o.mode !== 'phrase') {
    notes = notes.filter((n) => {
      const roll = thinRng(); // drawn for every note, so the survivors of a higher density are a superset
      return n.step % STEPS_PER_CYCLE === 0 || roll < o.density;
    });
  }

  const pattern = new StepPattern(chords.length);
  notes.forEach((n, i) => {
    const accentRoll = layerRng();
    const slideRoll = layerRng();
    const next = notes[i + 1];
    pattern.set(n.step, {
      on: true,
      note: midiToNote(n.midi),
      len: n.len,
      accent: n.step % 4 === 0 && accentRoll < o.accentProbability,
      slide: next !== undefined && next.step === n.step + n.len && slideRoll < o.slideProbability,
    });
  });

  if (varying && previous?.pattern) copyBars(pattern, previous.pattern, (bar) => bar < Math.floor(chords.length / 2));
  if (previous?.pattern) copyBars(pattern, previous.pattern, (bar) => frozen[bar] === true);
  return { pattern, phrase };
}

/** Copies the bars of `from` selected by `which` into `into` (bars `from` does not have are left alone). */
function copyBars(into, from, which) {
  for (let bar = 0; bar < Math.min(into.bars, from.bars); bar++) if (which(bar)) into.setBar(bar, from.bar(bar));
}
