// The note sources the player mixes. Everything that enumerates sources (persistence, the header toggles, the
// "send to" menu) loops over SOURCE_ID_LIST and reads labels from SOURCE_LABELS; use SOURCE_IDS for a specific one.

/** @typedef {'sequencer'|'strudel'} SourceId */

export const SOURCE_IDS = Object.freeze({ SEQUENCER: 'sequencer', STRUDEL: 'strudel' });

/** @type {readonly SourceId[]} */
export const SOURCE_ID_LIST = Object.freeze(Object.values(SOURCE_IDS));

/** @type {Readonly<Record<SourceId, string>>} */
export const SOURCE_LABELS = Object.freeze({
  [SOURCE_IDS.SEQUENCER]: 'Sequencer',
  [SOURCE_IDS.STRUDEL]: 'Strudel',
});
