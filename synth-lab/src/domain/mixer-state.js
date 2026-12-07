// The mixer's rules and shape: the state of one channel strip, its bounds, and which channels are heard given mute and solo.

import { rangeDef, toggleDef, sanitizeSet, patchSet, sanitizeValue, findDef } from './param-def.js';

export const MIN_VOLUME_DB = -60;
export const MAX_VOLUME_DB = 6;

/**
 * Channel strip state of one instrument.
 * @typedef {object} MixerState
 * @property {number} volumeDb  fader, MIN_VOLUME_DB..MAX_VOLUME_DB (the bottom of the fader is silence)
 * @property {number} pan       -1 (left) .. 1 (right)
 * @property {boolean} mute
 * @property {boolean} solo
 */

/** @type {readonly import('./param-def.js').ParamDef[]} */
export const MIXER_PARAMS = Object.freeze([
  rangeDef('volumeDb', 'Volume', MIN_VOLUME_DB, MAX_VOLUME_DB, 0.5, 0, { unit: 'dB' }),
  rangeDef('pan', 'Pan', -1, 1, 0.01, 0),
  toggleDef('mute', 'Mute', false),
  toggleDef('solo', 'Solo', false),
]);

/** The definitions of a channel's fader and of the pan knob. */
export const VOLUME_DEF = findDef(MIXER_PARAMS, 'volumeDb');
export const PAN_DEF = findDef(MIXER_PARAMS, 'pan');

/** The master volume's definition (same fader range as a channel, its own default). */
export const MASTER_VOLUME_DEF = rangeDef('masterVolumeDb', 'Master', VOLUME_DEF.min, VOLUME_DEF.max, VOLUME_DEF.step, -5, { unit: 'dB' });

/** Repairs a master volume from saved data. @returns {number} */
export const sanitizeMasterVolumeDb = (value) => sanitizeValue(MASTER_VOLUME_DEF, value);

/** @param {Partial<MixerState>} [data] @returns {MixerState} */
export const sanitizeMixer = (data) => /** @type {MixerState} */ (sanitizeSet(MIXER_PARAMS, data));

/** Applies a patch strictly (see `patchSet` in param-def.js). @param {MixerState} current @param {Partial<MixerState>} patch @returns {MixerState} */
export const patchMixer = (current, patch) => /** @type {MixerState} */ (patchSet(MIXER_PARAMS, current, patch));

/** What the fader says (dB) -> the gain to apply (dB): the bottom of the fader is silence (-Infinity), the rest is unchanged. */
export const floorToSilence = (db) => (db <= MIN_VOLUME_DB ? -Infinity : db);

/** @typedef {{mute: boolean, solo: boolean}} ChannelSwitches */

/**
 * Standard console behaviour: when any channel is soloed only the soloed channels are heard (several solos are allowed,
 * and a solo overrides that channel's own mute); otherwise every channel that is not muted is heard.
 * @param {ChannelSwitches[]} channels
 * @returns {boolean[]} one flag per channel: is it audible?
 */
export function audibleChannels(channels) {
  const anySolo = channels.some((channel) => channel.solo);
  return channels.map((channel) => (anySolo ? channel.solo : !channel.mute));
}

/**
 * What each channel is told: its fader and pan and whether it is heard, with mute and solo evaluated over all channels together.
 * @param {MixerState[]} mixers
 * @returns {{volumeDb: number, pan: number, audible: boolean}[]}
 */
export function channelMixes(mixers) {
  const audible = audibleChannels(mixers);
  return mixers.map(({ volumeDb, pan }, i) => ({ volumeDb, pan, audible: audible[i] }));
}
