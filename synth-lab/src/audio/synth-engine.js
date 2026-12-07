// The Tone.js synthesizer: PolySynth(MonoSynth) -> vibrato -> distortion -> chorus -> delay -> reverb -> volume -> limiter -> soft clip.
// Tone is injected so tests can substitute a fake. Implements SoundEngine (see sound-engine.js).

import { sanitizeParams, defaultParams } from '../domain/synth-params.js';
import { DEFAULT_VELOCITY } from '../domain/note-event.js';
import { toVoiceOptions, toEffectSettings } from './synth-mapping.js';

export class SynthEngine {
  /**
   * @param {typeof import('tone')} Tone
   * @param {import('../domain/synth-params.js').SynthParams} [params]
   */
  constructor(Tone, params = defaultParams()) {
    this._params = sanitizeParams(params);
    const voice = toVoiceOptions(this._params);
    const fx = toEffectSettings(this._params);

    this._poly = new Tone.PolySynth(Tone.MonoSynth, voice);
    this._effects = {
      vibrato: new Tone.Vibrato(fx.vibrato),
      distortion: new Tone.Distortion(fx.distortion),
      chorus: new Tone.Chorus(fx.chorus),
      delay: new Tone.FeedbackDelay(fx.delay),
      reverb: new Tone.Reverb(fx.reverb),
      master: new Tone.Volume(fx.master.volume),
    };
    this._limiter = new Tone.Limiter(-3);
    // Tone's limiter is a fast compressor and can overshoot; tanh keeps whatever is left below full scale.
    this._softClip = new Tone.WaveShaper((x) => Math.tanh(x));
    this._poly.chain(...Object.values(this._effects), this._limiter, this._softClip, Tone.getDestination());

    this._chorusStarted = false;
    this._applied = { voice: JSON.stringify(voice), ...Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, JSON.stringify(v)])) };
  }

  /** Resolves once the reverb's impulse response is ready (needed before offline rendering). */
  get ready() { return this._effects.reverb.ready; }

  /** A copy of the complete, sanitised patch currently in use. */
  get params() { return { ...this._params }; }

  /**
   * Applies a (possibly partial) patch on top of the current one. Only the parts that changed touch the audio graph.
   * @param {Partial<import('../domain/synth-params.js').SynthParams>} next
   */
  applyParams(next) {
    this._params = sanitizeParams({ ...this._params, ...next });
    this._update('voice', toVoiceOptions(this._params), (options) => this._poly.set(options));
    const fx = toEffectSettings(this._params);
    for (const [name, settings] of Object.entries(fx)) {
      this._update(name, settings, (s) => this._effects[name].set(s));
    }
  }

  /**
   * Plays one note of fixed length.
   * @param {import('./sound-engine.js').PlayableNote} note `time` is in AudioContext seconds (Tone.now() clock); omitted means now
   */
  playNote({ note, duration, time, velocity = DEFAULT_VELOCITY }) {
    this._startChorus(time);
    this._poly.triggerAttackRelease(note, duration, time, velocity);
  }

  /** Starts a note right now that sounds until `noteOff` (keyboard playing). */
  noteOn(note, { velocity = DEFAULT_VELOCITY } = {}) {
    this._startChorus();
    this._poly.triggerAttack(note, undefined, velocity);
  }

  noteOff(note) {
    this._poly.triggerRelease(note);
  }

  releaseAll() {
    this._poly.releaseAll();
  }

  dispose() {
    this._poly.dispose();
    Object.values(this._effects).forEach((node) => node.dispose());
    this._limiter.dispose();
    this._softClip.dispose();
  }

  /** The chorus LFO is started with the first note, when the audio context is already running (browsers require a gesture). */
  _startChorus(time) {
    if (this._chorusStarted) return;
    this._chorusStarted = true;
    this._effects.chorus.start(time);
  }

  _update(name, settings, apply) {
    const serialized = JSON.stringify(settings);
    if (this._applied[name] === serialized) return;
    this._applied[name] = serialized;
    apply(settings);
  }
}
