// The sound of one instrument: its 303 voice feeding its channel strip. Implements `Channel` (see app/ports.js).

import { AcidVoice } from './acid-voice.js';
import { ChannelStrip } from './channel-strip.js';

export class InstrumentChannel {
  /**
   * @param {typeof import('tone')} Tone
   * @param {object} options
   * @param {import('../app/ports.js').MasterInput} options.master
   * @param {import('../domain/synth-params.js').SynthParams} options.params
   * @param {import('../domain/fx-params.js').FxParams} options.fx
   * @param {import('../app/ports.js').ChannelMix} options.mixer  the strip state to start from
   * @param {number} options.bpm  the tempo the synced effects start at
   * @param {import('../shared/timers.js').Timers} [options.timers]
   */
  constructor(Tone, { master, params, fx, mixer, bpm, timers }) {
    this._voice = new AcidVoice(Tone, params);
    this._strip = new ChannelStrip(Tone, { master, fx, bpm, timers });
    this._voice.output.connect(this._strip.input);
    this._strip.applyMixer(mixer);
  }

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
