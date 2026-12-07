// The sound of one instrument: its 303 voice feeding its channel strip. Implements `Channel` (see app/ports.js).

import { AcidVoice } from './acid-voice.js';
import { ChannelStrip } from './channel-strip.js';

export class InstrumentChannel {
  /**
   * @param {typeof import('tone')} Tone
   * @param {import('../app/ports.js').MasterInput} master
   * @param {{params: import('../domain/synth-params.js').SynthParams, fx: import('../domain/fx-params.js').FxParams,
   *   mixer: import('../app/ports.js').ChannelMix, bpm: number}} initial
   * @param {import('../shared/timers.js').Timers} [timers]
   */
  constructor(Tone, master, { params, fx, mixer, bpm }, timers) {
    this._voice = new AcidVoice(Tone, params);
    this._strip = new ChannelStrip(Tone, master, fx, bpm, timers);
    this._voice.output.connect(this._strip.input);
    this._strip.applyMixer(mixer);
  }

  /** Resolves when the reverb is ready (offline rendering waits for it). */
  get ready() { return this._strip.ready; }

  playNote(note) { this._voice.playNote(note); }
  releaseAll() { this._voice.releaseAll(); }
  applyParams(params) { this._voice.applyParams(params); }
  applyFx(fx, bpm) { this._strip.applyFx(fx, bpm); }
  applyMixer(mixer) { this._strip.applyMixer(mixer); }
  level() { return this._strip.level(); }

  dispose() {
    this._voice.dispose();
    this._strip.dispose();
  }
}
