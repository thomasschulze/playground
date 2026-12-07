// A NoteSource decorator that silences its source in the bars where `isActive(bar)` is false (the song form and the
// intensity threshold). Each event is judged by the bar its ONSET lies in, so a query that spans a bar line is still gated
// correctly. The wrapped source is queried either way, so it stays a pure pass-through of its own rhythm.

import { barOf } from '../domain/timing.js';
import { requireFunction } from '../domain/math.js';

export class GatedSource {
  /**
   * @param {import('../domain/note-event.js').NoteSource} inner
   * @param {{isActive: (bar: number) => boolean}} callbacks  `isActive` is asked with the bar (counted from the start of playback) an event starts in
   * @throws {TypeError} when `isActive` is not a function
   */
  constructor(inner, { isActive }) {
    this._inner = inner;
    this._isActive = requireFunction(isActive, 'GatedSource isActive');
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const verdicts = new Map();
    return this._inner.eventsBetween(fromCycle, toCycle).filter((event) => {
      const bar = barOf(event.startCycle);
      if (!verdicts.has(bar)) verdicts.set(bar, this._isActive(bar));
      return verdicts.get(bar);
    });
  }
}
