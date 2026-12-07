// Pure mixer rules: which channels are heard, given their mute and solo buttons.

/**
 * @typedef {object} ChannelSwitches
 * @property {boolean} mute
 * @property {boolean} solo
 */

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
