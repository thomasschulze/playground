// Pure translation of the 303 parameters into Tone option values (no Tone import, so it is unit-testable).

/** How far an Env mod of 1 opens the filter, in octaves. */
export const MAX_ENV_OCTAVES = 5;
/** Extra envelope depth of a fully accented note, as a fraction of the normal depth (at Accent knob = 1). */
const ACCENT_ENV_BOOST = 0.6;
/** Extra loudness of a fully accented note (at Accent knob = 1), as a fraction of its velocity. */
const ACCENT_LEVEL_BOOST = 0.45;
const MIN_Q = 0.7;
const MAX_Q = 14;

/** Filter Q from the Resonance knob (0..1). */
export const filterQ = (resonance) => MIN_Q + resonance * (MAX_Q - MIN_Q);

/** Filter envelope depth in octaves; an accented note opens the filter further. */
export function envelopeOctaves(params, accent = 0) {
  return params.envMod * MAX_ENV_OCTAVES * (1 + ACCENT_ENV_BOOST * params.accentAmount * accent);
}

/** Loudness of one note (0..1): base velocity, boosted by the accent scaled by the Accent knob. */
export function noteVelocity(velocity, accent, params) {
  return Math.min(1, velocity * (1 + ACCENT_LEVEL_BOOST * params.accentAmount * accent));
}

/** The oscillator part of the voice options. Unison spread > 0 turns the oscillator into a pair of detuned ones. */
export function oscillatorOptions(params) {
  return params.unisonSpreadCents > 0
    ? { type: `fat${params.waveform}`, count: 2, spread: params.unisonSpreadCents }
    : { type: params.waveform };
}

/** Options for the Tone.MonoSynth that is the voice (everything except the oscillator, which is swapped separately). */
export function toVoiceOptions(params) {
  return {
    detune: params.tuning * 100,
    envelope: { attack: params.ampAttack, decay: params.ampDecay, sustain: params.ampSustain, release: params.ampRelease },
    filter: { type: params.filterType, rolloff: params.filterRolloff, Q: filterQ(params.resonance) },
    filterEnvelope: {
      attack: params.filterAttack,
      decay: params.decay,
      sustain: 0,
      release: params.decay,
      baseFrequency: params.cutoff,
      octaves: envelopeOctaves(params),
    },
  };
}

/** Settings of the voice's vibrato and drive. */
export function toVoiceEffects(params) {
  return {
    vibrato: { frequency: params.vibratoRate, depth: params.vibratoDepth, wet: params.vibratoDepth > 0 ? 1 : 0 },
    drive: { distortion: params.drive, wet: params.drive > 0 ? 1 : 0 },
  };
}
