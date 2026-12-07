// The instruments of the app, defined once: their ids (in display order) and what makes each one itself. Everything else
// (INSTRUMENT_IDS, the standard form, the default states, the UI order) is derived from this list, so a fourth instrument
// is one more entry here.

/** @typedef {'bass'|'lead'|'arp'} InstrumentId  the ids defined below (kept in step with them by a test) */

/**
 * @typedef {object} InstrumentDefinition
 * @property {InstrumentId} id
 * @property {string} name
 * @property {Partial<import('./synth-params.js').SynthParams>} params
 * @property {Partial<import('./pattern-generation.js').GeneratorOptions>} generatorOptions
 * @property {number} humanize        0..1, random velocity variation at playback
 * @property {number} minIntensity    0..1, the instrument plays only from this song intensity
 * @property {Partial<import('./fx-params.js').FxParams>} fx
 * @property {Partial<import('./mixer-state.js').MixerState>} mixer
 * @property {readonly number[]} standardSections  indexes of the sections of the standard form (see form.js) it plays in
 */

/** @type {readonly Readonly<InstrumentDefinition>[]} */
export const INSTRUMENT_DEFINITIONS = Object.freeze([
  {
    id: 'bass', name: 'Bass',
    params: { waveform: 'sawtooth', cutoff: 380, resonance: 0.72, envMod: 0.72, decay: 0.26, accentAmount: 0.8, slideSeconds: 0.09 },
    generatorOptions: { seed: 7, mode: 'bass', bassPattern: 'octaves', density: 0.85, accentProbability: 0.3, slideProbability: 0.25, octave: -1, variation: 'keep' },
    humanize: 0.1,
    minIntensity: 0,
    fx: { delaySync: true, delayDivision: '1/8d', delayFeedback: 0.35, delaySend: 0.1, reverbSend: 0.06, reverbLength: '1/2bar' },
    mixer: { volumeDb: -8, pan: -0.2 },
    standardSections: [0, 1, 2, 4],
  },
  {
    id: 'lead', name: 'Lead',
    params: { waveform: 'square', cutoff: 1300, resonance: 0.5, envMod: 0.5, decay: 0.36, accentAmount: 0.6, slideSeconds: 0.13 },
    generatorOptions: { seed: 21, mode: 'phrase', density: 0.5, phraseLowDegree: 0, phraseHighDegree: 9, accentProbability: 0.2, slideProbability: 0.35, octave: 1, variation: 'vary' },
    humanize: 0.15,
    minIntensity: 0.6,
    fx: { delaySync: true, delayDivision: '1/8d', delayFeedback: 0.45, delaySend: 0.3, reverbSend: 0.22, reverbLength: '1bar' },
    mixer: { volumeDb: -9, pan: 0 },
    standardSections: [2, 4],
  },
  {
    id: 'arp', name: 'Arp',
    params: { waveform: 'sawtooth', cutoff: 2300, resonance: 0.35, envMod: 0.45, decay: 0.13, accentAmount: 0.5, slideSeconds: 0.03 },
    generatorOptions: { seed: 42, mode: 'arpeggio', arpPattern: 'broken8', density: 1, accentProbability: 0.3, slideProbability: 0.05, octave: 0, variation: 'keep' },
    humanize: 0.1,
    minIntensity: 0.3,
    fx: { delaySync: true, delayDivision: '1/8', delayFeedback: 0.4, delaySend: 0.32, reverbSend: 0.28, reverbLength: '2bars' },
    mixer: { volumeDb: -11, pan: 0.2 },
    standardSections: [1, 2, 3],
  },
].map((definition) => Object.freeze(definition)));

/** @type {readonly InstrumentId[]} */
export const INSTRUMENT_IDS = Object.freeze(INSTRUMENT_DEFINITIONS.map((definition) => definition.id));

/** @param {string} id @returns {Readonly<InstrumentDefinition>} @throws {RangeError} for an unknown id */
export function instrumentDefinition(id) {
  const found = INSTRUMENT_DEFINITIONS.find((definition) => definition.id === id);
  if (!found) throw new RangeError(`Unknown instrument: ${id}`);
  return found;
}

/** Is `id` one of INSTRUMENT_IDS? (A type guard for ids that come from saved data or from the UI.) @returns {id is InstrumentId} */
export const isInstrumentId = (id) => INSTRUMENT_IDS.includes(id);
