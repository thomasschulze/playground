// A NoteSource that forwards to whichever of several sources is currently selected (an instrument's Steps or Strudel mode).

import { requireFunction } from '../domain/math.js';

export class SwitchingSource {
  /**
   * @param {Record<string, import('../domain/note-event.js').NoteSource>} sources
   * @param {{getActive: () => string}} callbacks  `getActive` gives the key of the source to use; asked on every query
   * @throws {TypeError} when `getActive` is not a function
   */
  constructor(sources, { getActive }) {
    this._sources = sources;
    this._getActive = requireFunction(getActive, 'SwitchingSource getActive');
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} @throws {RangeError} when `getActive` names no source */
  eventsBetween(fromCycle, toCycle) {
    const key = this._getActive();
    const source = this._sources[key];
    if (!source) throw new RangeError(`Unknown source: ${key}`);
    return source.eventsBetween(fromCycle, toCycle);
  }
}
