// Binds each instrument to its audio channel: when an instrument's voice, effects or mixer change, the channel is told. The
// mixer is the one part that crosses instruments: mute and solo of ALL channels are evaluated together (a solo silences the
// others), so any mixer change re-sends every channel's mix. The tempo changes the tempo-synced effect times of every channel.

import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { channelMixes } from '../domain/mixer-state.js';

export class ChannelBinding {
  /**
   * @param {object} deps
   * @param {Record<import('../domain/instrument-definitions.js').InstrumentId, import('./track.js').Track>} deps.tracks
   * @param {Record<import('../domain/instrument-definitions.js').InstrumentId, import('./ports.js').Channel>} deps.channels
   * @param {{bpm: number}} deps.session  read live: the tempo the synced effects follow
   */
  constructor({ tracks, channels, session }) {
    this._tracks = tracks;
    this._channels = channels;
    this._session = session;
    this._unsubscribe = INSTRUMENT_IDS.map((id) => tracks[id].instrument.subscribe((part) => this._onChange(id, part)));
  }

  /** Pushes every instrument's voice, effects and mix to its channel. */
  applyAll() {
    for (const id of INSTRUMENT_IDS) {
      this._channels[id].applyParams(this._tracks[id].instrument.get('params'));
      this._channels[id].applyFx(this._tracks[id].instrument.get('fx'), this._session.bpm);
    }
    this.applyMixers();
  }

  /** The tempo changed: every channel re-derives its tempo-synced times. */
  applyTempo() {
    for (const id of INSTRUMENT_IDS) this._channels[id].applyFx(this._tracks[id].instrument.get('fx'), this._session.bpm);
  }

  /** Every channel's fader, pan and audibility (mute and solo evaluated over all channels). */
  applyMixers() {
    const mixes = channelMixes(INSTRUMENT_IDS.map((id) => this._tracks[id].instrument.get('mixer')));
    INSTRUMENT_IDS.forEach((id, i) => this._channels[id].applyMixer(mixes[i]));
  }

  dispose() {
    this._unsubscribe.forEach((unsubscribe) => unsubscribe());
  }

  _onChange(id, part) {
    const instrument = this._tracks[id].instrument;
    if (part === 'params') this._channels[id].applyParams(instrument.get('params'));
    else if (part === 'fx') this._channels[id].applyFx(instrument.get('fx'), this._session.bpm);
    else if (part === 'mixer') this.applyMixers();
  }
}
