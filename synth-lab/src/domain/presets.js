// Named starting points. Each preset only lists what differs from the defaults.

import { sanitizeParams } from './synth-params.js';

const PRESET_DEFINITIONS = {
  'Saw Lead': {
    oscType: 'sawtooth', unison: 3, spread: 18, attack: 0.01, decay: 0.2, sustain: 0.7, release: 0.35,
    cutoff: 2800, resonance: 2, filterEnvAmount: 2, vibratoDepth: 0.15, delayMix: 0.25, reverbMix: 0.2, volume: -10,
  },
  'Sub Bass': {
    oscType: 'sine', unison: 1, attack: 0.005, decay: 0.2, sustain: 0.9, release: 0.15,
    cutoff: 500, resonance: 0.7, filterEnvAmount: 0.5, distortionMix: 0.15, chorusMix: 0, delayMix: 0, reverbMix: 0, volume: -14,
  },
  'Soft Pad': {
    oscType: 'triangle', unison: 4, spread: 35, attack: 1.2, decay: 1.5, sustain: 0.8, release: 2.5,
    cutoff: 1500, resonance: 0.8, filterEnvAmount: 1, filterAttack: 1.5, filterDecay: 2, filterSustain: 0.6, filterRelease: 2,
    chorusMix: 0.5, delayMix: 0.2, reverbDecay: 5, reverbMix: 0.45, volume: -5,
  },
  'Pluck': {
    oscType: 'square', unison: 2, spread: 8, attack: 0.002, decay: 0.25, sustain: 0, release: 0.2,
    cutoff: 700, resonance: 3, filterEnvAmount: 3.5, filterAttack: 0.001, filterDecay: 0.2, filterSustain: 0, filterRelease: 0.2,
    chorusMix: 0.25, delayTime: 0.19, delayMix: 0.3, reverbMix: 0.2, volume: -5,
  },
  'Acid': {
    oscType: 'sawtooth', unison: 1, portamento: 0.06, attack: 0.003, decay: 0.2, sustain: 0.4, release: 0.1,
    cutoff: 350, resonance: 12, filterEnvAmount: 4, filterDecay: 0.18, filterSustain: 0.05, filterRelease: 0.1,
    distortionDrive: 0.7, distortionMix: 0.35, chorusMix: 0, delayTime: 0.19, delayFeedback: 0.45, delayMix: 0.25, reverbMix: 0.08, volume: -17,
  },
  'Glass Bell': {
    oscType: 'sine', unison: 3, spread: 6, detune: 0, attack: 0.002, decay: 1.2, sustain: 0, release: 1.5,
    cutoff: 9000, resonance: 0.5, filterEnvAmount: 0, vibratoDepth: 0.1, vibratoRate: 6,
    chorusMix: 0.4, delayTime: 0.375, delayFeedback: 0.5, delayMix: 0.35, reverbDecay: 4, reverbMix: 0.4, volume: -1,
  },
};

export const PRESET_NAMES = Object.freeze(Object.keys(PRESET_DEFINITIONS));
export const DEFAULT_PRESET = 'Saw Lead';

/**
 * @param {string} name one of PRESET_NAMES
 * @returns {import('./synth-params.js').SynthParams} complete, valid parameters for a preset
 * @throws {RangeError} for an unknown preset name
 */
export function presetParams(name) {
  const definition = PRESET_DEFINITIONS[name];
  if (!definition) throw new RangeError(`Unknown preset: ${name}`);
  return sanitizeParams(definition);
}
