// A one-bar pattern of STEPS_PER_CYCLE steps. Each step holds any number of notes (so chords are possible).

import { STEPS_PER_CYCLE } from './timing.js';
import { clamp, finiteOr } from './math.js';
import { canonicalNote } from './theory.js';
import { DEFAULT_VELOCITY } from './note-event.js';

/** @typedef {{note: string, velocity: number, lengthSteps: number}} StepNote */

export class StepPattern {
  constructor() {
    /** @type {StepNote[][]} */
    this._steps = Array.from({ length: STEPS_PER_CYCLE }, () => []);
  }

  /**
   * Rebuilds a pattern from `toJSON()` output (also accepts the older `length` field).
   * This is an I/O boundary: malformed steps and notes are dropped, and bad velocities and lengths are repaired,
   * instead of throwing. (`add` itself is strict.)
   */
  static fromJSON(data) {
    const pattern = new StepPattern();
    if (!Array.isArray(data)) return pattern;
    data.slice(0, STEPS_PER_CYCLE).forEach((notes, step) => {
      if (!Array.isArray(notes)) return;
      for (const n of notes) {
        if (!n || canonicalNote(n.note) === null) continue; // drop anything that is not a note
        pattern.add(step, n.note, {
          velocity: clamp(finiteOr(n.velocity, DEFAULT_VELOCITY), 0, 1),
          lengthSteps: clamp(Math.round(finiteOr(n.lengthSteps ?? n.length, 1)), 1, STEPS_PER_CYCLE),
        });
      }
    });
    return pattern;
  }

  toJSON() {
    return this._steps.map((notes) => notes.map((n) => ({ ...n })));
  }

  clone() {
    return StepPattern.fromJSON(this.toJSON());
  }

  /** @returns {StepNote[]} copies of the notes starting on `step`. */
  notesAt(step) {
    this._assertStep(step);
    return this._steps[step].map((n) => ({ ...n }));
  }

  has(step, note) {
    this._assertStep(step);
    const name = this._canonical(note);
    return this._steps[step].some((n) => n.note === name);
  }

  /**
   * Adds a note (replacing it when that pitch is already on the step). The name is stored in canonical sharp spelling.
   * Mutators (`add`, `remove`, `toggle`, `clear`) all return `this` for chaining.
   * @param {number} step 0..STEPS_PER_CYCLE-1
   * @param {string} note any valid note name, e.g. "Eb3"
   * @param {{velocity?: number, lengthSteps?: number}} [options] velocity 0..1 (default 0.8), length in whole steps
   *   1..STEPS_PER_CYCLE (default 1). Values outside those ranges are programmer errors, not clamped.
   * @throws {RangeError} for a bad step index, a velocity outside 0..1 or a length that is not an integer in range
   * @throws {TypeError} when `note` is not a note name
   */
  add(step, note, { velocity = DEFAULT_VELOCITY, lengthSteps = 1 } = {}) {
    this._assertStep(step);
    const name = this._canonical(note);
    if (!Number.isFinite(velocity) || velocity < 0 || velocity > 1) throw new RangeError(`velocity must be in 0..1, got ${velocity}`);
    if (!Number.isInteger(lengthSteps) || lengthSteps < 1 || lengthSteps > STEPS_PER_CYCLE) {
      throw new RangeError(`lengthSteps must be an integer in 1..${STEPS_PER_CYCLE}, got ${lengthSteps}`);
    }
    this.remove(step, name);
    this._steps[step].push({ note: name, velocity, lengthSteps });
    return this;
  }

  remove(step, note) {
    this._assertStep(step);
    const name = this._canonical(note);
    this._steps[step] = this._steps[step].filter((n) => n.note !== name);
    return this;
  }

  /** Adds the note if absent, removes it otherwise. Use `has()` afterwards to see which happened. */
  toggle(step, note, options) {
    return this.has(step, note) ? this.remove(step, note) : this.add(step, note, options);
  }

  clear() {
    this._steps = this._steps.map(() => []);
    return this;
  }

  isEmpty() {
    return this._steps.every((notes) => notes.length === 0);
  }

  /** Every distinct note name used anywhere in the pattern. */
  usedNotes() {
    return [...new Set(this._steps.flatMap((notes) => notes.map((n) => n.note)))];
  }

  /** Number of steps that contain at least one note. */
  activeStepCount() {
    return this._steps.filter((notes) => notes.length > 0).length;
  }

  _canonical(note) {
    const name = typeof note === 'string' ? canonicalNote(note) : null;
    if (name === null) throw new TypeError(`Not a note name: ${JSON.stringify(note)}`);
    return name;
  }

  _assertStep(step) {
    if (!Number.isInteger(step) || step < 0 || step >= STEPS_PER_CYCLE) {
      throw new RangeError(`step must be an integer in 0..${STEPS_PER_CYCLE - 1}, got ${step}`);
    }
  }
}
