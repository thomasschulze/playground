// The 303-style voice: one Tone.MonoSynth (saw or square, 24 dB resonant filter, filter envelope) followed by vibrato and drive.
// Tone is injected so tests can substitute a fake. It is the voice half of an InstrumentChannel (channel.js, which implements
// `Channel` from app/ports.js).
//
// Gate model: a normal note opens the gate for `duration` (triggerAttackRelease). A slid note does NOT re-open it: if the
// previous gate is still open at the note's start the pitch glides there with `setNote`, otherwise it is played normally.
// The sequencer source sizes the first note of a slid chain to cover the whole chain, so nothing has to be released early.

import { toVoiceOptions, toVoiceEffects, oscillatorOptions, envelopeOctaves, noteVelocity } from './voice-mapping.js';

const GATE_EPSILON = 1e-3;

export class AcidVoice {
  /**
   * @param {typeof import('tone')} Tone
   * @param {import('../domain/synth-params.js').SynthParams} params
   */
  constructor(Tone, params) {
    this._Tone = Tone;
    this._params = params;
    this._oscillatorKey = JSON.stringify(oscillatorOptions(params));
    this._synth = new Tone.MonoSynth({ ...toVoiceOptions(params), oscillator: oscillatorOptions(params), portamento: 0 });
    const fx = toVoiceEffects(params);
    this._vibrato = new Tone.Vibrato(fx.vibrato);
    this._drive = new Tone.Distortion(fx.drive);
    this._synth.chain(this._vibrato, this._drive);
    this._gateEnd = null;
  }

  /** The node the channel strip connects from. */
  get output() { return this._drive; }

  /**
   * Applies a complete patch. Only the parts that changed touch the audio graph (swapping the oscillator type restarts it).
   * @param {import('../domain/synth-params.js').SynthParams} params
   */
  applyParams(params) {
    this._params = params;
    const oscillator = oscillatorOptions(params);
    const key = JSON.stringify(oscillator);
    const options = toVoiceOptions(params);
    this._synth.set(key === this._oscillatorKey ? options : { ...options, oscillator });
    this._oscillatorKey = key;
    const fx = toVoiceEffects(params);
    this._vibrato.set(fx.vibrato);
    this._drive.set(fx.drive);
  }

  /** @param {import('../domain/note-event.js').PlayableNote} note */
  playNote({ note, durationSeconds, startTimeSeconds = this._Tone.now(), velocity, accent, glideFromPrevious }) {
    const params = this._params;
    const glides = glideFromPrevious && this._gateEnd !== null && startTimeSeconds <= this._gateEnd + GATE_EPSILON;
    if (glides) {
      this._synth.portamento = params.slideSeconds;
      this._synth.setNote(note, startTimeSeconds);
      return;
    }
    this._synth.portamento = params.portamentoMode === 'always' ? params.slideSeconds : 0;
    this._synth.filterEnvelope.octaves = envelopeOctaves(params, accent);
    this._synth.triggerAttackRelease(note, durationSeconds, startTimeSeconds, noteVelocity(velocity, accent, params));
    this._gateEnd = startTimeSeconds + durationSeconds;
  }

  /** Closes the gate now. (The time is given explicitly: `stop()` can run inside a Transport callback, where Tone wants every time spelled out.) */
  releaseAll() {
    this._synth.triggerRelease(this._Tone.now());
    this._gateEnd = null;
  }

  dispose() {
    this._synth.dispose();
    this._vibrato.dispose();
    this._drive.dispose();
  }
}
