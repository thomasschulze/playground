// How each instrument looks: its colour. Presentation only, so it lives here and not in the instrument's definition.
// A test checks that every instrument in INSTRUMENT_IDS has one.

/** @type {Readonly<Record<import('../domain/instrument-definitions.js').InstrumentId, string>>} */
export const INSTRUMENT_COLOURS = Object.freeze({
  bass: '#7c86e8',
  lead: '#52b6ac',
  arp: '#d3a04b',
});

const FALLBACK_COLOUR = '#8a8f98';

/** The colour of instrument `id`. @param {string} id */
export const instrumentColour = (id) => INSTRUMENT_COLOURS[id] ?? FALLBACK_COLOUR;
