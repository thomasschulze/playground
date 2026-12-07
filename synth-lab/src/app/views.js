// The places the main area can show, and the keys that select them: one ordered table that the sidebar, the shortcuts and the
// session all derive from, so adding an instrument cannot collide with the Song or Mixer key.

import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';

export const SONG_VIEW = 'song';
export const MIXER_VIEW = 'mixer';

/** What the main area shows: an instrument, the song form or the mixer. @typedef {import('../domain/instrument-definitions.js').InstrumentId|'song'|'mixer'} ViewId */

/**
 * @typedef {object} ViewEntry
 * @property {ViewId} id
 * @property {'instrument'|'song'|'mixer'} kind
 * @property {string|null} label     fixed name (instruments are named by their definition); null for an instrument
 * @property {string|null} shortcut  the key that selects it (1..9 in table order; none beyond the ninth)
 */

/** In sidebar order: the instruments, then Song, then Mixer. @type {readonly Readonly<ViewEntry>[]} */
export const VIEWS = Object.freeze([
  ...INSTRUMENT_IDS.map((id) => ({ id, kind: 'instrument', label: null })),
  { id: SONG_VIEW, kind: 'song', label: 'Song' },
  { id: MIXER_VIEW, kind: 'mixer', label: 'Mixer' },
].map((view, index) => Object.freeze({ ...view, shortcut: index < 9 ? String(index + 1) : null })));

/** Is `view` one of VIEWS? @returns {view is ViewId} */
export const isView = (view) => VIEWS.some((entry) => entry.id === view);

/** Is `view` an instrument (not the song or the mixer)? @returns {view is import('../domain/instrument-definitions.js').InstrumentId} */
export const isInstrumentView = (view) => INSTRUMENT_IDS.includes(view);
