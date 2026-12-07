// Binds each instrument to its audio channel: when an instrument's voice, effects or mixer change, the channel is told. The
// mixer is the one part that crosses instruments: mute and solo of ALL channels are evaluated together (a solo silences the
// others), so any mixer change re-sends every channel's mix. The tempo changes the tempo-synced effect times of every channel.
//
// A channel is BUILT in the state its instrument is in (`initialChannelStates`, used by the composition root), so there is no
// second initial push; from then on this binding keeps it up to date.

import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { channelMixes } from '../domain/mixer-state.js';

/** @typedef {import('../domain/instrument-definitions.js').InstrumentId} InstrumentId */
/** @typedef {Record<InstrumentId, import('./track.js').Track>} Tracks */

/**
 * What each channel is built with: its instrument's voice and effects, its mix (mute and solo already evaluated over all the
 * channels) and the tempo.
 * @param {{tracks: Tracks, session: {bpm: number}}} deps
 * @returns {Record<InstrumentId, {params: import('../domain/synth-params.js').SynthParams, fx: import('../domain/fx-params.js').FxParams, mixer: import('./ports.js').ChannelMix, bpm: number}>}
 */
export function initialChannelStates({ tracks, session }) {
  const mixes = channelMixes(INSTRUMENT_IDS.map((id) => tracks[id].get('mixer')));
  return /** @type {any} */ (Object.fromEntries(INSTRUMENT_IDS.map((id, i) => [id, {
    params: tracks[id].get('params'), fx: tracks[id].get('fx'), mixer: mixes[i], bpm: session.bpm,
  }])));
}

export class ChannelBinding {
  /**
   * @param {object} deps
   * @param {Tracks} deps.tracks
   * @param {Record<InstrumentId, import('./ports.js').Channel>} deps.channels
   * @param {{bpm: number}} deps.session  read live: the tempo the synced effects follow
   */
  constructor({ tracks, channels, session }) {
    this._tracks = tracks;
    this._channels = channels;
    this._session = session;
    this._unsubscribe = INSTRUMENT_IDS.map((id) => tracks[id].subscribe((part) => this._onChange(id, part)));
  }

  /** The tempo changed: every channel re-derives its tempo-synced times. */
  applyTempo() {
    for (const id of INSTRUMENT_IDS) this._channels[id].applyFx(this._tracks[id].get('fx'), this._session.bpm);
  }

  /** Every channel's fader, pan and audibility (mute and solo evaluated over all channels). */
  applyMixers() {
    const mixes = channelMixes(INSTRUMENT_IDS.map((id) => this._tracks[id].get('mixer')));
    INSTRUMENT_IDS.forEach((id, i) => this._channels[id].applyMixer(mixes[i]));
  }

  dispose() {
    this._unsubscribe.forEach((unsubscribe) => unsubscribe());
  }

  _onChange(id, part) {
    const track = this._tracks[id];
    if (part === 'params') this._channels[id].applyParams(track.get('params'));
    else if (part === 'fx') this._channels[id].applyFx(track.get('fx'), this._session.bpm);
    else if (part === 'mixer') this.applyMixers();
  }
}
