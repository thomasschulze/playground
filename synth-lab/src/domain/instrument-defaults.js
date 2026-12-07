// The three instruments every session starts with, and the shape of a complete instrument state.

import { defaultSynthParams, sanitizeSynthParams } from './synth-params.js';
import { defaultFxParams, sanitizeFxParams } from './fx-params.js';
import { DEFAULT_GENERATOR_OPTIONS, sanitizeGeneratorOptions, generatePattern } from './pattern-generation.js';
import { StepPattern } from './step-pattern.js';
import { sanitizeKey } from './theory.js';
import { sanitizeProgression } from './progression.js';
import { clamp, finiteOr } from './math.js';
import { INSTRUMENT_IDS } from './instrument-ids.js';

export { INSTRUMENT_IDS };

export const MIN_VOLUME_DB = -60;
export const MAX_VOLUME_DB = 6;
/** Definition of the pan knob (used by the mixer). @type {import('./param-def.js').ParamDef} */
export const PAN_DEF = Object.freeze({ key: 'pan', label: 'Pan', kind: 'range', min: -1, max: 1, step: 0.01, default: 0 });
export const EVOLVE_EVERY_BARS_CHOICES = Object.freeze([1, 2, 4, 8]);

/**
 * Channel strip state of one instrument.
 * @typedef {object} MixerState
 * @property {number} volumeDb  fader, -60..6 dB (-60 is the bottom of the fader)
 * @property {number} pan       -1 (left) .. 1 (right)
 * @property {boolean} mute
 * @property {boolean} solo
 */

/**
 * @typedef {object} EvolveSettings
 * @property {boolean} enabled
 * @property {number} everyBars    one of EVOLVE_EVERY_BARS_CHOICES
 * @property {number} probability  0..1, chance that each step is touched
 */

/**
 * Everything one instrument owns. The sequencer and the synth are two faces of this one object.
 * @typedef {object} InstrumentState
 * @property {string} name
 * @property {string} colour
 * @property {import('./synth-params.js').SynthParams} params
 * @property {'sequencer'|'synth'} face  which face of the instrument is showing
 * @property {boolean} advanced        show the advanced synth controls
 * @property {'steps'|'strudel'} source  where the notes come from
 * @property {boolean} linked          follow the song's key, scale and progression (false: use `key` and `progression` below)
 * @property {import('./theory.js').Key} key  the instrument's own key (used while it is not linked)
 * @property {number[]} progression    the instrument's own chord progression (used while it is not linked)
 * @property {StepPattern} pattern     one bar per bar of the progression in use
 * @property {boolean[]} edited        per bar: edited by hand, so generation leaves it alone until Generate is pressed again
 * @property {boolean} locked          freeze: neither Generate nor Evolve may replace the pattern
 * @property {number} minIntensity     the instrument plays only when the song's intensity reaches this (0 = always)
 * @property {import('./pattern-generation.js').GeneratorOptions} generator
 * @property {EvolveSettings} evolve
 * @property {string} code             Strudel editor text
 * @property {import('./fx-params.js').FxParams} fx
 * @property {MixerState} mixer
 */

export const DEFAULT_STRUDEL_CODE = 'note("c2 ~ c2 [~ eb2] g1 ~ c2 ~").gain("1 ~ .7 .7 1 ~ .7 ~")';

/** Sensible per-instrument starting points: what differs from the shared defaults. */
const DEFINITIONS = Object.freeze({
  bass: {
    name: 'Bass', colour: '#7c86e8',
    params: { waveform: 'sawtooth', cutoff: 380, resonance: 0.72, envMod: 0.72, decay: 0.26, accent: 0.8, slide: 0.09 },
    generator: { seed: 7, mode: 'pattern', bassPattern: 'octaves', density: 0.85, accentProbability: 0.3, slideProbability: 0.25, octave: -1, humanize: 0.1, variation: 'keep' },
    minIntensity: 0,
    fx: { delaySync: true, delayDivision: '1/8d', delayFeedback: 0.35, delayMix: 0.1, reverbMix: 0.06, reverbLength: '1/2bar' },
    mixer: { volumeDb: -8, pan: -0.2 },
  },
  lead: {
    name: 'Lead', colour: '#52b6ac',
    params: { waveform: 'square', cutoff: 1300, resonance: 0.5, envMod: 0.5, decay: 0.36, accent: 0.6, slide: 0.13 },
    generator: { seed: 21, mode: 'phrase', density: 0.5, low: 0, high: 9, accentProbability: 0.2, slideProbability: 0.35, octave: 1, humanize: 0.15, variation: 'vary' },
    minIntensity: 0.6,
    fx: { delaySync: true, delayDivision: '1/8d', delayFeedback: 0.45, delayMix: 0.3, reverbMix: 0.22, reverbLength: '1bar' },
    mixer: { volumeDb: -9, pan: 0 },
  },
  arp: {
    name: 'Arp', colour: '#d3a04b',
    params: { waveform: 'sawtooth', cutoff: 2300, resonance: 0.35, envMod: 0.45, decay: 0.13, accent: 0.5, slide: 0.03 },
    generator: { seed: 42, mode: 'arpeggio', arpPattern: 'broken8', density: 1, accentProbability: 0.3, slideProbability: 0.05, octave: 0, humanize: 0.1, variation: 'keep' },
    minIntensity: 0.3,
    fx: { delaySync: true, delayDivision: '1/8', delayFeedback: 0.4, delayMix: 0.32, reverbMix: 0.28, reverbLength: '2bars' },
    mixer: { volumeDb: -11, pan: 0.2 },
  },
});

/** @param {Partial<MixerState>} [data] @returns {MixerState} */
export function sanitizeMixer(data) {
  const d = data && typeof data === 'object' ? data : {};
  return {
    volumeDb: clamp(finiteOr(d.volumeDb, 0), MIN_VOLUME_DB, MAX_VOLUME_DB),
    pan: clamp(finiteOr(d.pan, 0), -1, 1),
    mute: d.mute === true,
    solo: d.solo === true,
  };
}

/** @returns {EvolveSettings} */
export function sanitizeEvolve(data) {
  const d = data && typeof data === 'object' ? data : {};
  return {
    enabled: d.enabled === true,
    everyBars: EVOLVE_EVERY_BARS_CHOICES.includes(d.everyBars) ? d.everyBars : 2,
    probability: clamp(finiteOr(d.probability, 0.25), 0, 1),
  };
}

/** @param {number} value @returns {number} 0..1 */
export const sanitizeMinIntensity = (value) => clamp(finiteOr(value, 0), 0, 1);

/** @param {any} flags @param {number} bars @returns {boolean[]} exactly `bars` flags */
export const sanitizeEdited = (flags, bars) => Array.from({ length: bars }, (_, i) => Array.isArray(flags) && flags[i] === true);

/**
 * The key and progression an instrument plays in: the song's while it is linked, its own otherwise.
 * @param {Pick<InstrumentState, 'linked'|'key'|'progression'>} state
 * @param {{key: import('./theory.js').Key, progression: number[]}} song
 * @returns {{key: import('./theory.js').Key, progression: number[]}}
 */
export function resolveContext(state, song) {
  const source = state.linked ? song : state;
  return { key: { ...source.key }, progression: [...source.progression] };
}

/**
 * The starting state of instrument `id`, linked to the song, with its pattern generated in the song's key and progression.
 * @param {InstrumentId} id
 * @param {{key: import('./theory.js').Key, progression: number[]}} [song]
 * @returns {InstrumentState}
 * @throws {RangeError} for an unknown id
 */
export function defaultInstrument(id, song = { key: sanitizeKey(undefined), progression: sanitizeProgression(undefined) }) {
  const def = DEFINITIONS[id];
  if (!def) throw new RangeError(`Unknown instrument: ${id}`);
  const generator = sanitizeGeneratorOptions({ ...DEFAULT_GENERATOR_OPTIONS, ...def.generator });
  const progression = sanitizeProgression(song.progression);
  const key = sanitizeKey(song.key);
  return {
    name: def.name,
    colour: def.colour,
    params: sanitizeSynthParams({ ...defaultSynthParams(), ...def.params }),
    face: 'sequencer',
    advanced: false,
    source: 'steps',
    linked: true,
    key,
    progression,
    pattern: generatePattern({ key, progression, options: generator }).pattern,
    edited: sanitizeEdited(undefined, progression.length),
    locked: false,
    minIntensity: sanitizeMinIntensity(def.minIntensity),
    generator,
    evolve: sanitizeEvolve(undefined),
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
 * @param {{key: import('./theory.js').Key, progression: number[]}} song  the song's key and progression
 * @returns {InstrumentState}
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
    name: base.name,
    colour: base.colour,
    params: sanitizeSynthParams(saved.params ?? base.params),
    face: saved.face === 'synth' ? 'synth' : 'sequencer',
    advanced: saved.advanced === true,
    source: saved.source === 'strudel' ? 'strudel' : 'steps',
    linked,
    ...own,
    pattern,
    edited: sanitizeEdited(saved.edited, bars),
    locked: saved.locked === true,
    minIntensity: sanitizeMinIntensity(saved.minIntensity ?? base.minIntensity),
    generator: sanitizeGeneratorOptions(saved.generator ?? base.generator),
    evolve: sanitizeEvolve(saved.evolve),
    code: typeof saved.code === 'string' ? saved.code : base.code,
    fx: sanitizeFxParams(saved.fx ?? base.fx),
    mixer: sanitizeMixer(saved.mixer ?? base.mixer),
  };
}

/** Plain JSON of an instrument, the inverse of `hydrateInstrument`. @param {InstrumentState} state */
export function serializeInstrument(state) {
  const { name, colour, ...saved } = state;
  return { ...saved, pattern: state.pattern.toJSON() };
}
