// Seeded generation of a whole pattern (one bar per bar of the progression) in one of three modes ported from Music Lab:
//   bass      a bass rhythm that follows the chord root of each bar
//   arpeggio  an arpeggio over the chord tones
//   phrase    a melodic phrase spanning the progression
// plus the 303 layer on top: accents on strong steps, slides between notes that follow each other directly.
//
// `generatePattern` is a dispatch over the MODES registry (notes of the mode -> thinning -> 303 layer -> variation).
// Determinism: the same key + progression + options + pass index gives the same pattern, and so does the same input plus the
// SAME `previous` pass (a "vary" pass keeps half of what came before, so it depends on it; pass 0 never does).
// Error policy: options are sanitised (this is where the UI and saved sessions enter) and so is the progression (an unusable
// one becomes the default progression, and it is cut to MAX_PROGRESSION_BARS bars; a header that wants a strict check calls
// `requireProgression` itself); a bad key in `generatePattern` is a programmer error and throws.

import { createRng, variationSeed } from './rng.js';
import { StepPattern } from './step-pattern.js';
import { STEPS_PER_CYCLE } from './timing.js';
import { SCALES, isScaleType, rootMidi, degreeToMidi, midiToNote } from './theory.js';
import { sanitizeProgression } from './progression.js';
import {
  BASS_PATTERN_IDS, ARP_PATTERN_IDS, PATTERN_LABELS, bassBar, arpeggioBar, arpeggioDegree, generatePhrase, varyPhrase, keptBars,
} from './music-generators.js';
import { rangeDef, selectDef, defaultsOf, sanitizeSet, patchSet, findDef } from './param-def.js';

/** @typedef {import('./theory.js').Key} Key */
/** @typedef {import('./music-generators.js').PhraseNote} PhraseNote */

export const MIN_OCTAVE = -3;
export const MAX_OCTAVE = 3;
/** Lowest and highest scale degree a phrase may use (a phrase's own range; not to be confused with the chord degrees 0..MAX_CHORD_DEGREE of a progression). */
export const MIN_PHRASE_DEGREE = -7;
export const MAX_PHRASE_DEGREE = 21;
export const MAX_SEED = 2_000_000_000;

/**
 * @typedef {object} GenerationNotes
 * @property {{step: number, lengthSteps: number, midi: number}[]} notes
 * @property {PhraseNote[]|null} phrase  set by the phrase mode only
 */

/**
 * Everything a mode needs to produce its notes.
 * @typedef {object} ModeContext
 * @property {number[]} chords   one chord degree per bar
 * @property {GeneratorOptions} options
 * @property {import('./rng.js').Rng} rng  the stream the mode draws its notes from
 * @property {(degree: number, octaves?: number) => number} midiOf
 * @property {number} scaleLength
 * @property {boolean} varying   this is a "vary" pass that keeps half of `previous`
 * @property {{pattern: StepPattern, phrase: PhraseNote[]|null}|null} previous
 */

/**
 * The generator modes. `thinned`: the density thins the notes of the mode (a phrase uses density itself); `options`: the keys of
 * the GeneratorOptions that shape this mode (the UI shows exactly these, besides the ones every mode has).
 * @type {readonly {id: 'bass'|'arpeggio'|'phrase', label: string, thinned: boolean, options: readonly string[], notes: (context: ModeContext) => GenerationNotes}[]}
 */
export const MODES = Object.freeze([
  Object.freeze({
    id: 'bass', label: 'Bass', thinned: true, options: Object.freeze(['bassPattern']),
    notes: ({ chords, options, rng, midiOf }) => ({
      phrase: null,
      notes: chords.flatMap((chord, bar) => bassBar(rng, options.bassPattern).map((n) => ({
        step: bar * STEPS_PER_CYCLE + n.step, lengthSteps: n.lengthSteps, midi: midiOf(chord, n.octaveOffset),
      }))),
    }),
  }),
  Object.freeze({
    id: 'arpeggio', label: 'Arpeggio', thinned: true, options: Object.freeze(['arpPattern']),
    notes: ({ chords, options, rng, midiOf, scaleLength }) => ({
      phrase: null,
      notes: chords.flatMap((chord, bar) => arpeggioBar(rng, options.arpPattern).map((n) => ({
        step: bar * STEPS_PER_CYCLE + n.step, lengthSteps: n.lengthSteps, midi: midiOf(arpeggioDegree(chord, n.toneIndex, scaleLength)),
      }))),
    }),
  }),
  Object.freeze({
    id: 'phrase', label: 'Phrase', thinned: false, options: Object.freeze(['phraseLowDegree', 'phraseHighDegree']),
    notes: ({ chords, options, rng, midiOf, varying, previous }) => {
      const phraseOptions = { density: options.density, low: options.phraseLowDegree, high: options.phraseHighDegree };
      const phrase = varying && previous?.phrase ? varyPhrase(rng, previous.phrase, chords, phraseOptions) : generatePhrase(rng, chords, phraseOptions);
      return { phrase, notes: phrase.map((n) => ({ step: n.step, lengthSteps: n.lengthSteps, midi: midiOf(n.degree) })) };
    },
  }),
]);

export const GENERATOR_MODES = Object.freeze(MODES.map(({ id, label, options }) => Object.freeze({ id, label, options })));

/** The name of generator mode `id`. @param {string} id @throws {RangeError} for an unknown mode */
export function modeLabel(id) {
  const mode = MODES.find((m) => m.id === id);
  if (!mode) throw new RangeError(`Unknown generator mode: ${id}`);
  return mode.label;
}

/** How the generated pattern changes from one pass through the progression to the next. */
export const VARIATIONS = Object.freeze([
  Object.freeze({ id: 'fresh', label: 'Fresh each pass' }),
  Object.freeze({ id: 'vary', label: 'Vary every other pass' }),
  Object.freeze({ id: 'keep', label: 'Keep (static)' }),
]);

const labelsOf = (list) => Object.fromEntries(list.map((x) => [x.id, x.label]));

/**
 * @typedef {object} GeneratorOptions
 * @property {number} seed                 same seed + options + key + progression => same pattern
 * @property {'bass'|'arpeggio'|'phrase'} mode
 * @property {string} bassPattern          a BASS_PATTERN_IDS entry (mode `bass`)
 * @property {string} arpPattern           an ARP_PATTERN_IDS entry (mode `arpeggio`)
 * @property {number} density              0..1: phrase: Music Lab's density; bass/arpeggio: chance that a note is kept (each bar's first note always is)
 * @property {number} phraseLowDegree      lowest scale degree of a phrase (mode `phrase` only; ignored otherwise)
 * @property {number} phraseHighDegree     highest scale degree of a phrase (mode `phrase` only; never below `phraseLowDegree`)
 * @property {number} octave               MIN_OCTAVE..MAX_OCTAVE, octaves above the register of the key's root (C3 octave)
 * @property {number} accentProbability    0..1, chance that a note on a strong step (1, 5, 9, 13) is accented
 * @property {number} slideProbability     0..1, chance that a note glides into a note that follows it directly
 * @property {'fresh'|'vary'|'keep'} variation
 */

/**
 * The generator options as parameter definitions: the single definition of a valid GeneratorOptions, used by the sanitiser
 * and by the generator panel (its sliders, selects and number fields are derived from these).
 * @type {readonly import('./param-def.js').ParamDef[]}
 */
export const GENERATOR_PARAMS = Object.freeze([
  rangeDef('seed', 'Seed', 1, MAX_SEED, 1, 1, { integer: true }),
  selectDef('mode', 'Generator mode', MODES.map((m) => m.id), 'bass', { optionLabels: labelsOf(MODES) }),
  selectDef('bassPattern', 'Pattern', BASS_PATTERN_IDS, 'eighths', { optionLabels: PATTERN_LABELS }),
  selectDef('arpPattern', 'Pattern', ARP_PATTERN_IDS, 'up8', { optionLabels: PATTERN_LABELS }),
  rangeDef('density', 'Density', 0, 1, 0.01, 0.7),
  rangeDef('phraseLowDegree', 'Low degree', MIN_PHRASE_DEGREE, MAX_PHRASE_DEGREE, 1, 0, { integer: true }),
  rangeDef('phraseHighDegree', 'High degree', MIN_PHRASE_DEGREE, MAX_PHRASE_DEGREE, 1, 9, { integer: true }),
  rangeDef('octave', 'Octave', MIN_OCTAVE, MAX_OCTAVE, 1, 0, { integer: true }),
  rangeDef('accentProbability', 'Accents', 0, 1, 0.01, 0.25),
  rangeDef('slideProbability', 'Slides', 0, 1, 0.01, 0.2),
  selectDef('variation', 'Variation', VARIATIONS.map((x) => x.id), 'keep', { optionLabels: labelsOf(VARIATIONS) }),
]);

/** The definition of one generator option. @param {string} key @throws {RangeError} for an unknown key */
export const generatorDef = (key) => findDef(GENERATOR_PARAMS, key);

/** @type {Readonly<GeneratorOptions>} */
export const DEFAULT_GENERATOR_OPTIONS = Object.freeze(/** @type {GeneratorOptions} */ (defaultsOf(GENERATOR_PARAMS)));

const withOrderedDegrees = (options) => ({ ...options, phraseHighDegree: Math.max(options.phraseHighDegree, options.phraseLowDegree) });

/** Fills in defaults and clamps every option into its range (unknown keys are dropped; the high degree is never below the low one). @returns {GeneratorOptions} */
export const sanitizeGeneratorOptions = (options = {}) => withOrderedDegrees(sanitizeSet(GENERATOR_PARAMS, options));

/**
 * Applies a patch strictly (see `patchSet` in param-def.js).
 * @param {GeneratorOptions} current
 * @param {Partial<GeneratorOptions>} patch
 * @returns {GeneratorOptions}
 */
export const patchGeneratorOptions = (current, patch) => withOrderedDegrees(patchSet(GENERATOR_PARAMS, current, patch));

/**
 * @param {{key: Key, progression: number[], options: Partial<GeneratorOptions>}} context
 * @param {object} [take]
 * @param {number} [take.passIndex=0]  which pass through the progression this is: 0 is the seed's own music, later passes are variations of it
 * @param {{pattern: StepPattern, phrase: PhraseNote[]|null}|null} [take.previous]  the previous pass (for `vary`, and the source of frozen bars)
 * @param {boolean[]} [take.frozen]  bars (by index) to take over from `previous.pattern` unchanged
 * @returns {{pattern: StepPattern, phrase: PhraseNote[]|null}}  `phrase` is set in mode `phrase` only
 * @throws {RangeError} for an unknown scale or root in `key`
 */
export function generatePattern({ key, progression, options }, { passIndex = 0, previous = null, frozen = [] } = {}) {
  if (!isScaleType(key.scaleType)) throw new RangeError(`Unknown scale: ${key.scaleType}`);
  const o = sanitizeGeneratorOptions(options);
  const mode = MODES.find((m) => m.id === o.mode);
  const chords = sanitizeProgression(progression);
  const seed = variationSeed(o.seed, passIndex);
  // separate streams: changing a probability never changes which notes are drawn, and vice versa
  const noteRng = createRng(seed);
  const thinRng = createRng(seed ^ 0x51ed270b);
  const layerRng = createRng(seed ^ 0x2545f491);
  const root = rootMidi(key.root) + 12 * o.octave;
  const midiOf = (degree, octaves = 0) => degreeToMidi(root, key.scaleType, degree) + 12 * octaves;
  const varying = o.variation === 'vary' && passIndex % 2 === 1;

  const generated = mode.notes({ chords, options: o, rng: noteRng, midiOf, scaleLength: SCALES[key.scaleType].length, varying, previous });
  const notes = mode.thinned
    ? generated.notes.filter((n) => {
      const roll = thinRng(); // drawn for every note, so the survivors of a higher density are a superset
      return n.step % STEPS_PER_CYCLE === 0 || roll < o.density;
    })
    : generated.notes;

  const pattern = new StepPattern(chords.length);
  notes.forEach((n, i) => {
    const accentRoll = layerRng();
    const slideRoll = layerRng();
    const next = notes[i + 1];
    pattern.set(n.step, {
      on: true,
      note: midiToNote(n.midi),
      lengthSteps: n.lengthSteps,
      accent: n.step % 4 === 0 && accentRoll < o.accentProbability,
      slide: next !== undefined && next.step === n.step + n.lengthSteps && slideRoll < o.slideProbability,
    });
  });

  if (varying && previous?.pattern) copyBars(pattern, previous.pattern, (bar) => bar < keptBars(chords.length));
  if (previous?.pattern) copyBars(pattern, previous.pattern, (bar) => frozen[bar] === true);
  return { pattern, phrase: generated.phrase };
}

/** Copies the bars of `from` selected by `which` into `into` (bars `from` does not have are left alone). */
function copyBars(into, from, which) {
  for (let bar = 0; bar < Math.min(into.bars, from.bars); bar++) if (which(bar)) into.setBar(bar, from.bar(bar));
}
