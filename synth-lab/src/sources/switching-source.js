// A NoteSource that forwards to whichever of several sources is currently selected (an instrument's Steps or Strudel mode).

export class SwitchingSource {
  /**
   * @param {Record<string, import('../domain/note-event.js').NoteSource>} sources
   * @param {() => string} getActive  the key of the source to use; asked on every query
   */
  constructor(sources, getActive) {
    this._sources = sources;
    this._getActive = getActive;
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const key = this._getActive();
    const source = this._sources[key];
    if (!source) throw new RangeError(`Unknown source: ${key}`);
    return source.eventsBetween(fromCycle, toCycle);
  }
}
