// Pure translation of the flat parameter object into Tone option objects (no Tone import, so it is unit-testable).

/** Options for each MonoSynth voice. @param {import('../domain/synth-params.js').SynthParams} p */
export function toVoiceOptions(p) {
  const oscillator = p.unison > 1
    ? { type: `fat${p.oscType}`, count: p.unison, spread: p.spread }
    : { type: p.oscType };
  return {
    oscillator,
    detune: p.detune,
    portamento: p.portamento,
    envelope: { attack: p.attack, decay: p.decay, sustain: p.sustain, release: p.release },
    filter: { type: p.filterType, rolloff: p.filterRolloff, Q: p.resonance },
    filterEnvelope: {
      attack: p.filterAttack,
      decay: p.filterDecay,
      sustain: p.filterSustain,
      release: p.filterRelease,
      baseFrequency: p.cutoff,
      octaves: p.filterEnvAmount,
    },
  };
}

/** Settings for each effect in the chain, keyed by effect name. @param {import('../domain/synth-params.js').SynthParams} p */
export function toEffectSettings(p) {
  return {
    vibrato: { frequency: p.vibratoRate, depth: p.vibratoDepth, wet: p.vibratoDepth > 0 ? 1 : 0 },
    distortion: { distortion: p.distortionDrive, wet: p.distortionMix },
    chorus: { frequency: p.chorusRate, depth: p.chorusDepth, wet: p.chorusMix },
    delay: { delayTime: p.delayTime, feedback: p.delayFeedback, wet: p.delayMix },
    reverb: { decay: p.reverbDecay, wet: p.reverbMix },
    master: { volume: p.volume },
  };
}
