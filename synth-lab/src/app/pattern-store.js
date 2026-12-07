// The single owner of the sequencer's StepPattern. The sequencer panel, the step source and the session all
// work with this object, so nothing has to be kept in sync by hand.

import { createEmitter } from './emitter.js';
import { StepPattern } from '../domain/step-pattern.js';

export class PatternStore {
  /** @param {StepPattern} [pattern] */
  constructor(pattern = new StepPattern()) {
    this._pattern = pattern;
    this._changes = createEmitter();
  }

  /** The live pattern. Read it freely; change it only through `set` or `edit` so listeners hear about it. */
  get() {
    return this._pattern;
  }

  /** Replaces the pattern. */
  set(pattern) {
    this._pattern = pattern;
    this._changes.emit(pattern);
  }

  /** Changes the pattern in place: `edit((pattern) => pattern.toggle(0, 'C3'))`. */
  edit(mutator) {
    mutator(this._pattern);
    this._changes.emit(this._pattern);
  }

  /** @param {(pattern: StepPattern) => void} listener called after every `set` and `edit` @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._changes.subscribe(listener);
  }
}
