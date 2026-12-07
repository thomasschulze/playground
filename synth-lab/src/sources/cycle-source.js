// A NoteSource decorator for the start of every pass through a pattern: when the first query of a new cycle (a multiple of the
// pattern's bars, not counting the very first one) arrives, `onCycle(cycle)` is called before the wrapped source is asked,
// so the new pass already plays what `onCycle` changed. It runs on the player's scheduling clock.

import { CYCLE_EPSILON } from '../domain/timing.js';

export class CycleSource {
  /**
   * @param {import('../domain/note-event.js').NoteSource} inner
   * @param {{bars: () => number, onCycle: (cycle: number) => void}} options  `bars` is asked on every bar boundary (the pattern may change length)
   * @throws {TypeError} when `onCycle` is not a function
   */
  constructor(inner, { bars, onCycle }) {
    if (typeof onCycle !== 'function') throw new TypeError('CycleSource needs an onCycle() function');
    this._inner = inner;
    this._bars = bars;
    this._onCycle = onCycle;
    this._lastBar = -1;
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const bar = Math.floor(fromCycle + CYCLE_EPSILON);
    if (bar !== this._lastBar) {
      this._lastBar = bar;
      const bars = this._bars();
      if (bar > 0 && bar % bars === 0) this._onCycle(bar / bars);
    }
    return this._inner.eventsBetween(fromCycle, toCycle);
  }
}
