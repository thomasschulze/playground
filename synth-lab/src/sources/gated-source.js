// A NoteSource decorator that silences its source in the bars where `isActive(bar)` is false (the song form and the
// intensity threshold). The wrapped source is queried either way, so whatever it does by itself (varying, evolving)
// keeps its rhythm while the instrument is out.

import { CYCLE_EPSILON } from '../domain/timing.js';

export class GatedSource {
  /**
   * @param {import('../domain/note-event.js').NoteSource} inner
   * @param {(bar: number) => boolean} isActive  asked with the bar (counted from the start of playback) of each query
   */
  constructor(inner, isActive) {
    this._inner = inner;
    this._isActive = isActive;
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const events = this._inner.eventsBetween(fromCycle, toCycle);
    return this._isActive(Math.floor(fromCycle + CYCLE_EPSILON)) ? events : [];
  }
}
