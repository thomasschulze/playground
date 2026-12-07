// The master bus: every channel feeds `input`; it ends in a volume, a limiter, a soft clip and the speakers.
// Tone is injected. Implements `Master` (see app/ports.js).

import { floorToSilence } from '../domain/mixer-state.js';

export class MasterBus {
  /** @param {typeof import('tone')} Tone @param {{volumeDb: number}} options  the master volume to start at (see `MASTER_VOLUME_DEF`) */
  constructor(Tone, { volumeDb }) {
    this.input = new Tone.Gain(1);
    this._volume = new Tone.Volume(floorToSilence(volumeDb));
    this._limiter = new Tone.Limiter(-3);
    // Tone's limiter is a fast compressor and can overshoot; tanh keeps whatever is left below full scale.
    this._softClip = new Tone.WaveShaper((x) => Math.tanh(x));
    this._meter = new Tone.Meter({ normalRange: true, smoothing: 0.85 });
    this.input.chain(this._volume, this._limiter, this._softClip, Tone.getDestination());
    this._softClip.connect(this._meter);
  }

  /** @param {number} db a validated master volume (see `MASTER_VOLUME_DEF`) */
  setVolume(db) {
    this._volume.volume.value = floorToSilence(db);
  }

  level() {
    return /** @type {number} */ (this._meter.getValue());
  }

  dispose() {
    for (const node of [this.input, this._volume, this._limiter, this._softClip, this._meter]) node.dispose();
  }
}
