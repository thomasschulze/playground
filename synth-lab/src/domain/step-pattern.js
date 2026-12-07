// A TB-303 style pattern: one or more bars of STEPS_PER_CYCLE steps, monophonic. Every step has a gate (on/off), a note, an
// accent flag, a slide flag and a length. The note of a step that is off is remembered, so switching it on again restores it.

import { STEPS_PER_CYCLE } from './timing.js';
import { canonicalNote } from './theory.js';
import { MIN_PROGRESSION_BARS, MAX_PROGRESSION_BARS } from './progression.js';
import { clamp } from './math.js';

/**
 * @typedef {object} Step
 * @property {boolean} on      the gate: does this step sound?
 * @property {string} note     canonical note name
 * @property {boolean} accent  accented step (louder, brighter)
 * @property {boolean} slide   glide into the NEXT note (only audible when that note starts right where this one ends)
 * @property {number} lengthSteps  how many steps the note is held, 1..STEPS_PER_CYCLE (it ends early where the next note starts)
 */

/**
 * A change to one step: any subset of a step's fields. @typedef {Partial<Step>} StepPatch
 */

/**
 * What views and sources get: the read half of a StepPattern, live (it follows edits), with no way to change it.
 * @typedef {Pick<StepPattern, 'bars'|'length'|'step'|'bar'|'heldSteps'|'glides'|'toJSON'>} ReadOnlyPattern
 */

export const DEFAULT_STEP_NOTE = 'C2';

const FLAGS = ['on', 'accent', 'slide'];
const newStep = () => ({ on: false, note: DEFAULT_STEP_NOTE, accent: false, slide: false, lengthSteps: 1 });

export class StepPattern {
  /**
   * @param {number} [bars=1]
   * @throws {TypeError} when `bars` is not a whole number
   * @throws {RangeError} when `bars` is outside MIN_PROGRESSION_BARS..MAX_PROGRESSION_BARS
   */
  constructor(bars = 1) {
    if (!Number.isInteger(bars)) throw new TypeError(`bars must be a whole number, got ${JSON.stringify(bars)}`);
    if (bars < MIN_PROGRESSION_BARS || bars > MAX_PROGRESSION_BARS) {
      throw new RangeError(`bars must be in ${MIN_PROGRESSION_BARS}..${MAX_PROGRESSION_BARS}, got ${bars}`);
    }
    /** @type {Step[]} */
    this._steps = Array.from({ length: bars * STEPS_PER_CYCLE }, newStep);
  }

  /**
   * Rebuilds a pattern from `toJSON()` output (a whole number of bars; extra steps beyond the longest pattern are ignored).
   * This is an I/O boundary: malformed steps are skipped and bad fields keep their defaults instead of throwing.
   */
  static fromJSON(data) {
    const list = Array.isArray(data) ? data : [];
    const bars = clamp(Math.ceil(list.length / STEPS_PER_CYCLE), MIN_PROGRESSION_BARS, MAX_PROGRESSION_BARS);
    const pattern = new StepPattern(bars);
    list.slice(0, pattern._steps.length).forEach((raw, index) => {
      if (!raw || typeof raw !== 'object') return;
      const step = pattern._steps[index];
      const note = canonicalNote(raw.note);
      if (note !== null) step.note = note;
      for (const flag of FLAGS) if (typeof raw[flag] === 'boolean') step[flag] = raw[flag];
      if (Number.isInteger(raw.lengthSteps)) step.lengthSteps = clamp(raw.lengthSteps, 1, STEPS_PER_CYCLE);
    });
    return pattern;
  }

  toJSON() {
    return this._steps.map((step) => ({ ...step }));
  }

  /** An independent copy (the steps are copied as they are, not re-read through `fromJSON`). */
  clone() {
    const copy = new StepPattern(this.bars);
    copy._steps = this._steps.map((step) => ({ ...step }));
    return copy;
  }

  /** A live, read-only window onto this pattern: it shows later edits but has no way to make any. @returns {ReadOnlyPattern} */
  readOnly() {
    const pattern = this;
    return Object.freeze({
      get bars() { return pattern.bars; },
      get length() { return pattern.length; },
      step: (index) => pattern.step(index),
      bar: (bar) => pattern.bar(bar),
      heldSteps: (index) => pattern.heldSteps(index),
      glides: () => pattern.glides(),
      toJSON: () => pattern.toJSON(),
    });
  }

  /** Number of bars. */
  get bars() { return this._steps.length / STEPS_PER_CYCLE; }

  /** Number of steps (`bars * STEPS_PER_CYCLE`). */
  get length() { return this._steps.length; }

  /** @returns {Step} a copy of the step */
  step(index) {
    this._assertStep(index);
    return { ...this._steps[index] };
  }

  /** @returns {Step[]} copies of the steps of one bar @throws {RangeError} for a bad bar */
  bar(bar) {
    this._assertBar(bar);
    return this._steps.slice(bar * STEPS_PER_CYCLE, (bar + 1) * STEPS_PER_CYCLE).map((step) => ({ ...step }));
  }

  /** Replaces one bar by copies of `steps` (as returned by `bar`). @throws {RangeError} for a bad bar or a wrong number of steps */
  setBar(bar, steps) {
    this._assertBar(bar);
    if (steps.length !== STEPS_PER_CYCLE) throw new RangeError(`A bar has ${STEPS_PER_CYCLE} steps, got ${steps.length}`);
    steps.forEach((step, i) => { this._steps[bar * STEPS_PER_CYCLE + i] = { ...step }; });
    return this;
  }

  /**
   * Changes fields of one step. Returns `this` so calls chain.
   * @param {number} index 0..length-1
   * @param {StepPatch} patch
   * @throws {RangeError} for a step index outside the pattern, a `lengthSteps` outside 1..STEPS_PER_CYCLE, or a `note` string that is not a note name
   * @throws {TypeError} when a flag is not a boolean, `lengthSteps` is not a whole number or `note` is not a string
   * (structural values are rejected, never clamped; so is `resize`'s `bars`)
   */
  set(index, patch) {
    this._assertStep(index);
    const next = { ...this._steps[index] };
    for (const flag of FLAGS) {
      if (patch[flag] === undefined) continue;
      if (typeof patch[flag] !== 'boolean') throw new TypeError(`${flag} must be a boolean, got ${JSON.stringify(patch[flag])}`);
      next[flag] = patch[flag];
    }
    if (patch.note !== undefined) {
      if (typeof patch.note !== 'string') throw new TypeError(`note must be a string, got ${JSON.stringify(patch.note)}`);
      const note = canonicalNote(patch.note);
      if (note === null) throw new RangeError(`Not a note name: ${JSON.stringify(patch.note)}`);
      next.note = note;
    }
    if (patch.lengthSteps !== undefined) {
      if (!Number.isInteger(patch.lengthSteps)) throw new TypeError(`lengthSteps must be a whole number, got ${JSON.stringify(patch.lengthSteps)}`);
      if (patch.lengthSteps < 1 || patch.lengthSteps > STEPS_PER_CYCLE) throw new RangeError(`lengthSteps must be in 1..${STEPS_PER_CYCLE}, got ${patch.lengthSteps}`);
      next.lengthSteps = patch.lengthSteps;
    }
    this._steps[index] = next;
    return this;
  }

  /** Turns every step off (keeping the notes it remembers). */
  clear() {
    this._steps = this._steps.map((step) => ({ ...step, on: false, accent: false, slide: false, lengthSteps: 1 }));
    return this;
  }

  /**
   * Makes the pattern `bars` long: longer patterns repeat the existing bars, shorter ones drop the last bars.
   * @throws {RangeError} for a bad number of bars
   */
  resize(bars) {
    const target = new StepPattern(bars);
    const source = this._steps;
    target._steps = target._steps.map((_, i) => ({ ...source[i % source.length] }));
    this._steps = target._steps;
    return this;
  }

  /**
   * How many steps a sounding step is held: its `lengthSteps`, but only up to the next sounding step (the pattern wraps around).
   * @returns {number} 0 for a step that is off
   */
  heldSteps(index) {
    this._assertStep(index);
    if (!this._steps[index].on) return 0;
    return Math.min(this._steps[index].lengthSteps, this._gapToNext(index));
  }

  /**
   * Which steps really glide into their successor: the slide flag counts only when the next sounding step starts right
   * where this note ends (no rest in between; the pattern wraps around). A loop in which every note would glide has no
   * start, so the last note's glide is dropped.
   * @returns {boolean[]} one flag per step
   */
  glides() {
    const flags = this._steps.map((step, i) => step.on && step.slide && this._gapToNext(i) <= step.lengthSteps && this._gapToNext(i) < this.length);
    const sounding = this._steps.map((step, i) => (step.on ? i : -1)).filter((i) => i >= 0);
    if (sounding.length > 0 && sounding.every((i) => flags[i])) flags[sounding[sounding.length - 1]] = false;
    return flags;
  }

  /** Steps from `index` to the next sounding step (the step itself again when it is the only one: a full loop). */
  _gapToNext(index) {
    for (let gap = 1; gap < this.length; gap++) if (this._steps[(index + gap) % this.length].on) return gap;
    return this.length;
  }

  _assertStep(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.length) {
      throw new RangeError(`step must be an integer in 0..${this.length - 1}, got ${index}`);
    }
  }

  _assertBar(bar) {
    if (!Number.isInteger(bar) || bar < 0 || bar >= this.bars) throw new RangeError(`bar must be an integer in 0..${this.bars - 1}, got ${bar}`);
  }
}
