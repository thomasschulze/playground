// A NoteSource decorator that lets the music change by itself: at the start of every `everyBars`-th bar it calls
// `evolve()` (which is expected to edit whatever the wrapped source reads) before querying the wrapped source.
// It runs on the player's scheduling clock, so the new bar already plays the evolved material.

import { CYCLE_EPSILON } from '../domain/timing.js';

export class EvolvingSource {
  /**
   * @param {import('../domain/note-event.js').NoteSource} inner  the source to wrap
   * @param {{evolve: () => void, everyBars: number, enabled?: boolean}} options
   *   `evolve` changes the material, `everyBars` (positive integer) how often, `enabled` the initial state
   * @throws {TypeError} when `evolve` is not a function
   * @throws {RangeError} when `everyBars` is not a positive integer
   */
  constructor(inner, { evolve, everyBars, enabled = false }) {
    if (typeof evolve !== 'function') throw new TypeError('EvolvingSource needs an evolve() function');
    if (!Number.isInteger(everyBars) || everyBars < 1) throw new RangeError(`everyBars must be a positive integer, got ${everyBars}`);
    this._inner = inner;
    this._evolve = evolve;
    this._everyBars = everyBars;
    this._lastBar = -1;
    this.enabled = enabled;
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const bar = Math.floor(fromCycle + CYCLE_EPSILON);
    if (bar !== this._lastBar) {
      this._lastBar = bar;
      if (this.enabled && bar > 0 && bar % this._everyBars === 0) this._evolve();
    }
    return this._inner.eventsBetween(fromCycle, toCycle);
  }
}
