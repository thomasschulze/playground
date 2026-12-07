// The shape of a complete instrument state (what is saved, what the model holds) and how to make one: the starting state of an
// instrument, one rebuilt from saved data, and its JSON. What the instruments are is in instrument-definitions.js.
//
// Only musical state lives here. What the screen shows (which face, advanced controls, colours, the selected view) is UI state:
// see app/ui-state.js.

import { defaultSynthParams, sanitizeSynthParams } from './synth-params.js';
import { defaultFxParams, sanitizeFxParams } from './fx-params.js';
import { DEFAULT_GENERATOR_OPTIONS, sanitizeGeneratorOptions, generatePattern } from './pattern-generation.js';
import { sanitizeEvolve, defaultEvolveSettings } from './evolve.js';
import { sanitizeMixer } from './mixer-state.js';
import { StepPattern } from './step-pattern.js';
import { sanitizeKey } from './theory.js';
import { sanitizeProgression } from './progression.js';
import { rangeDef, sanitizeValue } from './param-def.js';
import { instrumentDefinition } from './instrument-definitions.js';
import { DEFAULT_STRUDEL_CODE } from './strudel-examples.js';

export { DEFAULT_STRUDEL_CODE };

/** Where an instrument's notes come from: the step sequencer or Strudel code. @typedef {'steps'|'strudel'} SourceKind */
export const STEPS_SOURCE = 'steps';
export const STRUDEL_SOURCE = 'strudel';
export const SOURCE_KINDS = Object.freeze([
  Object.freeze({ id: STEPS_SOURCE, label: 'Steps' }),
  Object.freeze({ id: STRUDEL_SOURCE, label: 'Strudel' }),
]);
/** @param {any} id @returns {boolean} is `id` one of SOURCE_KINDS? */
export const isSourceKind = (id) => SOURCE_KINDS.some((kind) => kind.id === id);

/** Random velocity variation at playback, 0..1 (a playback setting: changing it never regenerates the pattern). */
export const HUMANIZE_DEF = rangeDef('humanize', 'Humanize', 0, 1, 0.01, 0);
/** The song intensity from which the instrument plays, 0..1 (0 = always). */
export const MIN_INTENSITY_DEF = rangeDef('minIntensity', 'From intensity', 0, 1, 0.05, 0);

/** Key and chord progression, as the song and an instrument both have them. @typedef {{key: import('./theory.js').Key, progression: number[]}} Harmony */
/** @typedef {import('./instrument-definitions.js').InstrumentId} InstrumentId */

/**
 * Everything one instrument owns. The sequencer and the synth are two faces of this one object.
 * @typedef {object} InstrumentState
 * @property {import('./synth-params.js').SynthParams} params
 * @property {SourceKind} source  where the notes come from
 * @property {boolean} linked          follow the song's key, scale and progression (false: use `key` and `progression` below)
 * @property {import('./theory.js').Key} key  the instrument's own key (used while it is not linked)
 * @property {number[]} progression    the instrument's own chord progression (used while it is not linked)
 * @property {import('./step-pattern.js').ReadOnlyPattern} pattern  one bar per bar of the progression in use
 * @property {boolean[]} edited        per bar: edited by hand, so generation leaves it alone until Generate is pressed again
 * @property {boolean} locked          freeze: neither Generate nor Evolve may replace the pattern
 * @property {number} minIntensity     the instrument plays only when the song's intensity reaches this (0 = always)
 * @property {number} humanize         0..1, random velocity variation at playback
 * @property {import('./pattern-generation.js').GeneratorOptions} generatorOptions
 * @property {import('./evolve.js').EvolveSettings} evolveSettings
 * @property {string} code             Strudel editor text
 * @property {import('./fx-params.js').FxParams} fx
 * @property {import('./mixer-state.js').MixerState} mixer
 */

/**
 * The same state with a pattern that can be changed: what an `Instrument` is built from (the model takes the pattern over).
 * `InstrumentState` (read-only pattern) is what the model hands out and what is persisted.
 * @typedef {Omit<InstrumentState, 'pattern'> & {pattern: StepPattern}} InstrumentInit
 */

/** @param {number} value @returns {number} 0..1 */
export const sanitizeMinIntensity = (value) => sanitizeValue(MIN_INTENSITY_DEF, value);
/** @param {number} value @returns {number} 0..1 */
export const sanitizeHumanize = (value) => sanitizeValue(HUMANIZE_DEF, value);

/** @param {any} flags @param {number} bars @returns {boolean[]} exactly `bars` flags */
export const sanitizeEdited = (flags, bars) => Array.from({ length: bars }, (_, i) => Array.isArray(flags) && flags[i] === true);

/**
 * The key and progression an instrument plays in: the song's while it is linked, its own otherwise.
 * @param {Pick<InstrumentState, 'linked'|'key'|'progression'>} state
 * @param {Harmony} song
 * @returns {Harmony}
 */
export function resolveContext(state, song) {
  const source = state.linked ? song : state;
  return { key: { ...source.key }, progression: [...source.progression] };
}

const defaultHarmony = () => ({ key: sanitizeKey(undefined), progression: sanitizeProgression(undefined) });

/**
 * The starting state of instrument `id`, linked to the song, with its pattern generated in the song's key and progression.
 * @param {InstrumentId} id
 * @param {Harmony} [song]
 * @returns {InstrumentInit}
 * @throws {RangeError} for an unknown id
 */
export function defaultInstrument(id, song = defaultHarmony()) {
  const def = instrumentDefinition(id);
  const generatorOptions = sanitizeGeneratorOptions({ ...DEFAULT_GENERATOR_OPTIONS, ...def.generatorOptions });
  const progression = sanitizeProgression(song.progression);
  const key = sanitizeKey(song.key);
  return {
    params: sanitizeSynthParams({ ...defaultSynthParams(), ...def.params }),
    source: STEPS_SOURCE,
    linked: true,
    key,
    progression,
    pattern: generatePattern({ key, progression, options: generatorOptions }).pattern,
    edited: sanitizeEdited(undefined, progression.length),
    locked: false,
    minIntensity: sanitizeMinIntensity(def.minIntensity),
    humanize: sanitizeHumanize(def.humanize),
    generatorOptions,
    evolveSettings: defaultEvolveSettings(),
    code: DEFAULT_STRUDEL_CODE,
    fx: sanitizeFxParams({ ...defaultFxParams(), ...def.fx }),
    mixer: sanitizeMixer(def.mixer),
  };
}

/**
 * Rebuilds a complete instrument from saved data. I/O boundary: bad parts fall back to the defaults of `id`; a saved pattern
 * is stretched or cut to the number of bars of the progression it plays over.
 * @param {InstrumentId} id
 * @param {any} saved
 * @param {Harmony} song  the song's key and progression
 * @returns {InstrumentInit}
 */
export function hydrateInstrument(id, saved, song) {
  const base = defaultInstrument(id, song);
  if (!saved || typeof saved !== 'object') return base;
  const linked = saved.linked !== false;
  const own = { key: sanitizeKey(saved.key ?? base.key), progression: sanitizeProgression(saved.progression ?? base.progression) };
  const bars = resolveContext({ linked, ...own }, song).progression.length;
  const pattern = Array.isArray(saved.pattern) ? StepPattern.fromJSON(saved.pattern) : base.pattern;
  if (pattern.bars !== bars) pattern.resize(bars);
  return {
    params: sanitizeSynthParams(saved.params ?? base.params),
    source: isSourceKind(saved.source) ? saved.source : STEPS_SOURCE,
    linked,
    ...own,
    pattern,
    edited: sanitizeEdited(saved.edited, bars),
    locked: saved.locked === true,
    minIntensity: sanitizeMinIntensity(saved.minIntensity ?? base.minIntensity),
    humanize: sanitizeHumanize(saved.humanize ?? base.humanize),
    generatorOptions: sanitizeGeneratorOptions(saved.generatorOptions ?? base.generatorOptions),
    evolveSettings: sanitizeEvolve(saved.evolveSettings),
    code: typeof saved.code === 'string' ? saved.code : base.code,
    fx: sanitizeFxParams(saved.fx ?? base.fx),
    mixer: sanitizeMixer(saved.mixer ?? base.mixer),
  };
}

/** Plain JSON of an instrument, the inverse of `hydrateInstrument`. @param {InstrumentState} state */
export function serializeInstrument(state) {
  return { ...state, pattern: state.pattern.toJSON() };
}
