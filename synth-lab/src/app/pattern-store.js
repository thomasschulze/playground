// The single owner of an instrument's step pattern AND of which of its bars were edited by hand: the two always change
// together, in one operation that announces itself once. The sequencer, the step source and the session all read it, so
// nothing has to be kept in sync by hand.

import { createEmitter } from '../shared/emitter.js';
import { StepPattern } from '../domain/step-pattern.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';

const flagsFor = (flags, bars) => Array.from({ length: bars }, (_, i) => Array.isArray(flags) && flags[i] === true);

export class PatternStore {
  /** @param {StepPattern} [pattern] the store takes it over: change it only through the store @param {boolean[]} [edited] */
  constructor(pattern = new StepPattern(), edited = []) {
    this._pattern = pattern;
    this._view = pattern.readOnly();
    this._edited = flagsFor(edited, pattern.bars);
    this._changes = createEmitter();
  }

  /** A live, read-only view of the pattern (it shows later changes; it has no way to make any). @returns {import('../domain/step-pattern.js').ReadOnlyPattern} */
  get view() { return this._view; }

  /** Number of bars of the pattern. */
  get bars() { return this._pattern.bars; }

  /** Per bar: was it edited by hand? (a copy) @returns {boolean[]} */
  get edited() { return [...this._edited]; }

  /** An independent, changeable copy of the pattern. @returns {StepPattern} */
  copy() { return this._pattern.clone(); }

  /** The pattern and its edited flags as JSON. */
  toJSON() { return { pattern: this._pattern.toJSON(), edited: this.edited }; }

  /** @param {() => void} listener called once after every change @returns {() => void} unsubscribe */
  subscribe(listener) { return this._changes.subscribe(listener); }

  /** Swaps in a new pattern (taking it over) with its edited flags (missing flags are false; none at all = nothing edited). */
  replace(pattern, edited = []) {
    this._pattern = pattern;
    this._view = pattern.readOnly();
    this._edited = flagsFor(edited, pattern.bars);
    this._changes.emit();
  }

  /**
   * Changes one step by hand: its bar counts as edited, so generation leaves it alone until Generate is pressed again.
   * @param {number} index @param {{on?: boolean, note?: string, accent?: boolean, slide?: boolean, lengthSteps?: number}} patch
   * @throws {RangeError|TypeError} as `StepPattern.set` does (nothing changes then)
   */
  editStep(index, patch) {
    this._pattern.set(index, patch);
    this._edited[Math.floor(index / STEPS_PER_CYCLE)] = true;
    this._changes.emit();
  }

  /** Turns every step off; all bars count as edited. */
  clear() {
    this._pattern.clear();
    this._edited = new Array(this.bars).fill(true);
    this._changes.emit();
  }

  /** Makes the pattern `bars` long (longer ones repeat, shorter ones drop the last bars); new bars are not edited. Does nothing at the same length. */
  resize(bars) {
    if (bars === this.bars) return;
    this._pattern.resize(bars);
    this._edited = flagsFor(this._edited, bars);
    this._changes.emit();
  }
}
