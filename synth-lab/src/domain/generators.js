// Deterministic pattern generators. Same options + seed => same StepPattern.
// Error policy: options are sanitised (this is where UI and persisted values enter), an unknown kind throws.

import { createRng, chance, pick, pickWeighted, randomInt } from './rng.js';
import { clamp, finiteOr } from './math.js';
import { StepPattern } from './step-pattern.js';
import { STEPS_PER_CYCLE } from './timing.js';
import { scaleRange, chordNotes, noteToMidi, ROOT_NOTES, isScaleType, isChordType } from './theory.js';

/**
 * Everything a generator can be asked for. Each kind reads only the options listed for it in GENERATORS.
 * @typedef {object} GeneratorOptions
 * @property {string} root        one of ROOT_NOTES, e.g. "C#"
 * @property {string} scaleType   a SCALE_TYPES id (melody, bassline, euclid)
 * @property {number} lowOctave   1..6, octave of the lowest note
 * @property {number} octaves     1..3, how many octaves the notes may span (not used by bassline, which stays in one)
 * @property {number} density     0..1, share of the 16 steps that carry a note (euclid: pulses = density x 16);
 *                                0 gives an empty pattern, 1 fills every step
 * @property {number} seed        same seed + options => same pattern
 * @property {string} chordType   a CHORD_TYPES id (arpeggio)
 * @property {'up'|'down'|'updown'|'random'} direction  (arpeggio)
 */

export const ARPEGGIO_DIRECTIONS = Object.freeze(['up', 'down', 'updown', 'random']);

/** A number, or a numeric string such as "3" from a form field; anything else (including "", null, "abc") is `fallback`. */
const numeric = (value, fallback) => finiteOr(typeof value === 'string' && value.trim() !== '' ? Number(value) : value, fallback);

/** `sanitize(value, fallback)` must return `fallback` itself for a missing or unusable value. */
const spec = (fallback, sanitize) => Object.freeze({ fallback, sanitize });

/** Default and sanitiser for every option, the single definition of what a valid GeneratorOptions looks like. */
const OPTION_SPECS = Object.freeze({
  root: spec('C', (v, fallback) => (ROOT_NOTES.includes(v) ? v : fallback)),
  scaleType: spec('minor', (v, fallback) => (isScaleType(v) ? v : fallback)),
  lowOctave: spec(3, (v, fallback) => clamp(Math.round(numeric(v, fallback)), 1, 6)),
  octaves: spec(2, (v, fallback) => clamp(Math.round(numeric(v, fallback)), 1, 3)),
  density: spec(0.6, (v, fallback) => clamp(numeric(v, fallback), 0, 1)),
  seed: spec(1, (v, fallback) => numeric(v, fallback)),
  chordType: spec('m7', (v, fallback) => (isChordType(v) ? v : fallback)),
  direction: spec('up', (v, fallback) => (ARPEGGIO_DIRECTIONS.includes(v) ? v : fallback)),
});

/** @type {Readonly<GeneratorOptions>} */
export const DEFAULT_GENERATOR_OPTIONS = Object.freeze(
  Object.fromEntries(Object.entries(OPTION_SPECS).map(([key, { fallback }]) => [key, fallback])),
);

/**
 * Fills in defaults and clamps every option into its valid range (unknown keys are dropped).
 * @param {Partial<GeneratorOptions>} [options]
 * @returns {GeneratorOptions}
 */
export function sanitizeGeneratorOptions(options = {}) {
  return Object.fromEntries(Object.entries(OPTION_SPECS).map(([key, { fallback, sanitize }]) => [key, sanitize(options?.[key], fallback)]));
}

/** Notes between `lowOctave` and `lowOctave + octaves` of the chosen scale: what melody-like generators draw from. */
export function generatorPool(options) {
  const o = sanitizeGeneratorOptions(options);
  return scaleRange(o.root, o.scaleType, o.lowOctave, o.octaves);
}

/** Rhythmic weight of each step (mean 1.0): downbeats attract notes, offbeat sixteenths less so. */
const STEP_WEIGHTS = Array.from({ length: STEPS_PER_CYCLE }, (_, step) => {
  if (step % 4 === 0) return 1.4;
  if (step % 2 === 0) return 1.1;
  return 0.75;
});

const BASS_STEP_WEIGHTS = Array.from({ length: STEPS_PER_CYCLE }, (_, step) => {
  if (step % 4 === 0) return 1.6;
  if (step % 2 === 0) return 1.2;
  return 0.5;
});

/**
 * Decides which steps carry a note. Step 0 always does when density > 0.
 * P(onset) = 1 - (1 - density)^weight: 0 at density 0, 1 at density 1, heavier steps fill first.
 */
function chooseOnsets(rng, density, weights) {
  if (density <= 0) return weights.map(() => false);
  return weights.map((weight, step) => step === 0 || chance(rng, 1 - Math.pow(1 - density, weight)));
}

/** Length in steps for each onset: usually 1, sometimes held until the next onset (max 4). */
function holdLengths(rng, onsets, holdChance) {
  return onsets.map((isOn, step) => {
    if (!isOn) return 0;
    let gap = 1;
    while (step + gap < onsets.length && !onsets[step + gap] && gap < 4) gap++;
    return gap > 1 && chance(rng, holdChance) ? randomInt(rng, 2, gap) : 1;
  });
}

const velocityFor = (rng, step) => clamp((step % 4 === 0 ? 0.9 : 0.72) + (rng() - 0.5) * 0.2, 0.3, 1);

/** Builds a pattern from per-step onset flags and a function that picks the note of each onset. */
function buildPattern(rng, onsets, holdChance, noteForOnset) {
  const lengths = holdLengths(rng, onsets, holdChance);
  const pattern = new StepPattern();
  onsets.forEach((isOn, step) => {
    if (isOn) pattern.add(step, noteForOnset(step), { velocity: velocityFor(rng, step), lengthSteps: lengths[step] });
  });
  return pattern;
}

/** Random walk over a pool of notes, preferring small steps and bouncing off both ends. */
function createWalker(rng, pool, leapChance) {
  const deltas = [-3, -2, -1, 0, 1, 2, 3];
  const weights = [0.7, 2, 4, 1, 4, 2, 0.7];
  let index = randomInt(rng, 0, Math.max(0, Math.floor(pool.length / 2)));
  return () => {
    const leap = chance(rng, leapChance);
    const delta = leap ? pick(rng, [-5, -4, 4, 5]) : pickWeighted(rng, deltas, weights);
    let next = index + delta;
    if (next < 0) next = -next;
    if (next >= pool.length) next = 2 * (pool.length - 1) - next;
    index = clamp(next, 0, pool.length - 1);
    return pool[index];
  };
}

/** @param {Partial<GeneratorOptions>} options @returns {StepPattern} */
export function generateMelody(options) {
  const o = sanitizeGeneratorOptions(options);
  const rng = createRng(o.seed);
  const walk = createWalker(rng, generatorPool(o), 0.08);
  return buildPattern(rng, chooseOnsets(rng, o.density, STEP_WEIGHTS), 0.3, walk);
}

/** @param {Partial<GeneratorOptions>} options @returns {StepPattern} */
export function generateBassline(options) {
  const o = sanitizeGeneratorOptions(options);
  const rng = createRng(o.seed);
  const pool = scaleRange(o.root, o.scaleType, o.lowOctave, 1);
  const fifth = pool[Math.min(pool.length - 1, Math.round((pool.length - 1) * 0.57))];
  const weights = pool.map((note, i) => (i === 0 ? 6 : note === fifth ? 3 : i === pool.length - 1 ? 1.5 : 0.6));
  return buildPattern(rng, chooseOnsets(rng, o.density, BASS_STEP_WEIGHTS), 0.5,
    (step) => (step === 0 ? pool[0] : pickWeighted(rng, pool, weights)));
}

/** Chord tones from `lowOctave` upwards over `octaves` octaves, lowest first, without duplicates. */
function arpeggioPool(o) {
  const tones = [];
  for (let k = 0; k < o.octaves; k++) tones.push(...chordNotes(o.root, o.chordType, o.lowOctave + k));
  return [...new Set(tones)].sort((a, b) => noteToMidi(a) - noteToMidi(b));
}

function arpeggioOrder(pool, direction) {
  if (direction === 'down') return [...pool].reverse();
  if (direction === 'updown') return [...pool, ...pool.slice(1, -1).reverse()];
  return pool;
}

/** @param {Partial<GeneratorOptions>} options @returns {StepPattern} */
export function generateArpeggio(options) {
  const o = sanitizeGeneratorOptions(options);
  const rng = createRng(o.seed);
  const pool = arpeggioPool(o);
  const order = arpeggioOrder(pool, o.direction);
  let cursor = 0;
  const next = () => {
    if (o.direction === 'random') return pick(rng, pool);
    return order[cursor++ % order.length];
  };
  return buildPattern(rng, chooseOnsets(rng, o.density, STEP_WEIGHTS), 0, next);
}

/**
 * Evenly spread hits: `pulses` onsets over `steps` slots.
 * @returns {boolean[]}
 */
export function euclideanRhythm(pulses, steps = STEPS_PER_CYCLE) {
  const hits = clamp(Math.round(pulses), 0, steps);
  return Array.from({ length: steps }, (_, i) => (i * hits) % steps < hits);
}

/** @param {Partial<GeneratorOptions>} options @returns {StepPattern} */
export function generateEuclid(options) {
  const o = sanitizeGeneratorOptions(options);
  const rng = createRng(o.seed);
  const walk = createWalker(rng, generatorPool(o), 0.05);
  const base = euclideanRhythm(o.density * STEPS_PER_CYCLE, STEPS_PER_CYCLE);
  const rotation = randomInt(rng, 0, STEPS_PER_CYCLE - 1);
  const onsets = base.map((_, step) => base[(step + rotation) % STEPS_PER_CYCLE]);
  return buildPattern(rng, onsets, 0, walk);
}

const MELODIC = ['root', 'scaleType', 'lowOctave', 'octaves', 'density', 'seed'];

/**
 * The generator registry: one descriptor per kind. GENERATOR_KINDS and the option visibility in the UI derive from it.
 * `options` lists the GeneratorOptions keys the kind actually reads.
 */
const GENERATORS = Object.freeze({
  melody: { generate: generateMelody, options: MELODIC },
  bassline: { generate: generateBassline, options: ['root', 'scaleType', 'lowOctave', 'density', 'seed'] },
  arpeggio: { generate: generateArpeggio, options: ['root', 'chordType', 'direction', 'lowOctave', 'octaves', 'density', 'seed'] },
  euclid: { generate: generateEuclid, options: MELODIC },
});

export const GENERATOR_KINDS = Object.freeze(Object.keys(GENERATORS));

function descriptorOf(kind) {
  const descriptor = GENERATORS[kind];
  if (!descriptor) throw new RangeError(`Unknown generator kind: ${kind}`);
  return descriptor;
}

/** Does generator `kind` read option `key`? (The UI hides the fields that it does not.) */
export function generatorUsesOption(kind, key) {
  return descriptorOf(kind).options.includes(key);
}

/**
 * @param {'melody'|'bassline'|'arpeggio'|'euclid'} kind
 * @param {Partial<GeneratorOptions>} options
 * @throws {RangeError} for an unknown kind
 */
export function generatePattern(kind, options) {
  return descriptorOf(kind).generate(options);
}

/**
 * Returns a varied copy: some notes move to a neighbouring pool note, some are dropped, some rests gain a note.
 * Steps are visited in order, so the result depends only on `seed`.
 * @param {StepPattern} pattern
 * @param {{pool: string[], seed?: number, probability?: number}} options
 *   `pool` (required, non-empty, else RangeError) the notes new material may use; `probability` 0..1, the chance that each note (and a quarter of that for
 *   each rest) is touched. 0 returns an identical copy.
 */
export function evolvePattern(pattern, { pool, seed = 1, probability = 0.2 } = {}) {
  if (!Array.isArray(pool) || pool.length === 0) throw new RangeError('evolvePattern needs a non-empty pool of notes');
  const rng = createRng(seed);
  const result = new StepPattern();
  const poolMidi = pool.map(noteToMidi);
  const nearestIndex = (note) => {
    const midi = noteToMidi(note);
    return poolMidi.reduce((best, m, i) => (Math.abs(m - midi) < Math.abs(poolMidi[best] - midi) ? i : best), 0);
  };
  let lastIndex = Math.floor(pool.length / 2);
  for (let step = 0; step < STEPS_PER_CYCLE; step++) {
    const notes = pattern.notesAt(step);
    for (const n of notes) {
      if (chance(rng, probability * 0.2)) continue;
      if (chance(rng, probability)) {
        lastIndex = clamp(nearestIndex(n.note) + pick(rng, [-2, -1, 1, 2]), 0, pool.length - 1);
        result.add(step, pool[lastIndex], { velocity: n.velocity, lengthSteps: n.lengthSteps });
      } else {
        lastIndex = nearestIndex(n.note);
        result.add(step, n.note, { velocity: n.velocity, lengthSteps: n.lengthSteps });
      }
    }
    if (notes.length === 0 && chance(rng, probability * 0.25)) {
      lastIndex = clamp(lastIndex + pick(rng, [-1, 0, 1]), 0, pool.length - 1);
      result.add(step, pool[lastIndex], { velocity: 0.65, lengthSteps: 1 });
    }
  }
  return result;
}
