// One mixer channel: input -> (dry | delay send | reverb send) -> pan -> fader -> mute/solo gate -> master, with a level meter.
// Tone is injected. Delay and reverb follow the header tempo through `applyFx(fx, bpm)`.
//
// Tone.Reverb rebuilds its impulse response whenever its decay or pre-delay is set (an offline render that takes a moment),
// and keeps the old one until the new one is ready. So reverb changes are debounced: dragging a knob or the tempo triggers
// one regeneration, 250 ms after the last change, and never from inside an audio callback.

import { toFxSettings, MAX_DELAY_SECONDS } from '../domain/fx-params.js';
import { faderToDb } from '../domain/mixer-state.js';
import { defaultTimers } from '../shared/timers.js';

export const REVERB_DEBOUNCE_MS = 250;
const GATE_RAMP_SECONDS = 0.02;
const DELAY_RAMP_SECONDS = 0.05;
const REVERB_EPSILON = 1e-3;

export class ChannelStrip {
  /**
   * @param {typeof import('tone')} Tone
   * @param {import('../app/ports.js').MasterInput} master  the bus to feed
   * @param {import('../domain/fx-params.js').FxParams} fx
   * @param {number} bpm
   * @param {import('../shared/timers.js').Timers} [timers]  injectable for tests
   */
  constructor(Tone, master, fx, bpm, timers = defaultTimers) {
    const settings = toFxSettings(fx, bpm);
    this._timers = timers;
    this._timer = null;
    this._reverbTarget = null;

    this.input = new Tone.Gain(1);
    this._dry = new Tone.Gain(1);
    this._delaySend = new Tone.Gain(settings.delaySend);
    this._delay = new Tone.FeedbackDelay({ delayTime: settings.delayTimeSeconds, feedback: settings.delayFeedback, maxDelay: MAX_DELAY_SECONDS, wet: 1 });
    this._delayTone = new Tone.Filter(settings.delayToneHz, 'lowpass');
    this._reverbSend = new Tone.Gain(settings.reverbSend);
    this._reverb = new Tone.Reverb({ decay: settings.reverbDecaySeconds, preDelay: settings.reverbPreDelaySeconds, wet: 1 });
    this._pan = new Tone.Panner(0);
    this._volume = new Tone.Volume(0);
    this._gate = new Tone.Gain(1);
    this._meter = new Tone.Meter({ normalRange: true, smoothing: 0.85 });
    this._appliedReverb = { decay: settings.reverbDecaySeconds, preDelay: settings.reverbPreDelaySeconds };

    this.input.fan(this._dry, this._delaySend, this._reverbSend);
    this._dry.connect(this._pan);
    this._delaySend.chain(this._delay, this._delayTone, this._pan);
    this._reverbSend.chain(this._reverb, this._pan);
    this._pan.chain(this._volume, this._gate, master.input);
    this._gate.connect(this._meter);
  }

  /** Resolves when the reverb's impulse response matches the latest settings (needed before offline rendering). */
  get ready() { return this._reverb.ready; }

  /**
   * Re-derives every effect value from `fx` and the tempo. Delay values change at once; the reverb is regenerated
   * (debounced) only when its decay or pre-delay actually differ from what is applied.
   * @param {import('../domain/fx-params.js').FxParams} fx
   * @param {number} bpm
   */
  applyFx(fx, bpm) {
    const s = toFxSettings(fx, bpm);
    this._delaySend.gain.value = s.delaySend;
    this._reverbSend.gain.value = s.reverbSend;
    this._delay.delayTime.rampTo(s.delayTimeSeconds, DELAY_RAMP_SECONDS);
    this._delay.feedback.value = s.delayFeedback;
    this._delayTone.frequency.value = s.delayToneHz;
    this._requestReverb({ decay: s.reverbDecaySeconds, preDelay: s.reverbPreDelaySeconds });
  }

  /** @param {import('../app/ports.js').ChannelMix} mixer */
  applyMixer({ volumeDb, pan, audible }) {
    this._volume.volume.value = faderToDb(volumeDb);
    this._pan.pan.value = pan;
    this._gate.gain.rampTo(audible ? 1 : 0, GATE_RAMP_SECONDS);
  }

  /** Current output level 0..1. */
  level() {
    return /** @type {number} */ (this._meter.getValue());
  }

  dispose() {
    this._timers.cancelTimer(this._timer);
    this._timer = null;
    this._reverbTarget = null;
    for (const node of [this.input, this._dry, this._delaySend, this._delay, this._delayTone, this._reverbSend, this._reverb,
      this._pan, this._volume, this._gate, this._meter]) node.dispose();
  }

  _requestReverb(target) {
    const applied = this._appliedReverb;
    const unchanged = Math.abs(target.decay - applied.decay) < REVERB_EPSILON && Math.abs(target.preDelay - applied.preDelay) < REVERB_EPSILON;
    this._timers.cancelTimer(this._timer);
    this._timer = null;
    if (unchanged) {
      this._reverbTarget = null;
      return;
    }
    this._reverbTarget = target;
    this._timer = this._timers.schedule(() => {
      this._timer = null;
      this._regenerateReverb();
    }, REVERB_DEBOUNCE_MS);
  }

  _regenerateReverb() {
    const target = this._reverbTarget;
    this._reverbTarget = null;
    if (target === null) return;
    // each setter rebuilds the impulse response, so only touch what changed
    if (Math.abs(target.preDelay - this._appliedReverb.preDelay) >= REVERB_EPSILON) this._reverb.preDelay = target.preDelay;
    if (Math.abs(target.decay - this._appliedReverb.decay) >= REVERB_EPSILON) this._reverb.decay = target.decay;
    this._appliedReverb = target;
  }
}
