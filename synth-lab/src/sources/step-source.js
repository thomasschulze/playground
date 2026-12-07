// NoteSource backed by an instrument's step pattern (re-read on every query, so edits are heard on the next tick). A pure query.
// The pattern is as long as its bars and repeats. A slid chain (notes that glide into each other) becomes ONE gate: its
// first event is long enough to hold through the whole chain and the following events are flagged `slide`, so the voice
// glides instead of re-triggering.

import { createNoteEvent, DEFAULT_VELOCITY } from '../domain/note-event.js';
import { STEPS_PER_CYCLE, CYCLE_EPSILON } from '../domain/timing.js';
import { hashUnit } from '../domain/rng.js';
import { requireFunction } from '../domain/math.js';

/** How much of a step the gate is open when a one-step note does not slide on (like a 303's short gate). */
const GATE_STEPS = 0.6;
/** A longer note leaves this much of a step before the next one. */
const NOTE_GAP_STEPS = 0.1;
/** At full humanize the velocity of a note is lowered by up to this fraction. */
const HUMANIZE_DEPTH = 0.4;

const gateSteps = (heldSteps) => (heldSteps <= 1 ? GATE_STEPS : heldSteps - NOTE_GAP_STEPS);

export class StepPatternSource {
  /**
   * @param {object} callbacks  both are asked on every query
   * @param {() => import('../domain/step-pattern.js').ReadOnlyPattern} callbacks.getPattern
   * @param {() => {humanize: number, seed: number}} [callbacks.getHumanize]  random velocity variation (0..1) and its seed
   * @throws {TypeError} when a callback is not a function
   */
  constructor({ getPattern, getHumanize = () => ({ humanize: 0, seed: 1 }) }) {
    this._getPattern = requireFunction(getPattern, 'StepPatternSource getPattern');
    this._getHumanize = requireFunction(getHumanize, 'StepPatternSource getHumanize');
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const pattern = this._getPattern();
    const total = pattern.length;
    const glides = pattern.glides();
    const { humanize, seed } = this._getHumanize();
    const glidedInto = new Array(total).fill(false);
    glides.forEach((glide, from) => { if (glide) glidedInto[(from + pattern.heldSteps(from)) % total] = true; });
    const events = [];
    const firstStep = Math.ceil(fromCycle * STEPS_PER_CYCLE - CYCLE_EPSILON) || 0; // `|| 0` turns -0 into 0
    const lastStep = Math.ceil(toCycle * STEPS_PER_CYCLE - CYCLE_EPSILON) - 1;
    for (let absoluteStep = firstStep; absoluteStep <= lastStep; absoluteStep++) {
      const index = ((absoluteStep % total) + total) % total;
      const step = pattern.step(index);
      if (!step.on) continue;
      // the first note of a chain holds the gate through the whole chain: up to the start of its last note plus that note's gate
      let last = index;
      let span = 0;
      if (!glidedInto[index]) {
        for (let hops = 0; glides[last] && hops < total; hops++) {
          span += pattern.heldSteps(last);
          last = (last + pattern.heldSteps(last)) % total;
        }
      }
      events.push(createNoteEvent({
        note: step.note,
        startCycle: absoluteStep / STEPS_PER_CYCLE,
        lengthCycles: (span + gateSteps(pattern.heldSteps(last))) / STEPS_PER_CYCLE,
        velocity: DEFAULT_VELOCITY * (1 - humanize * HUMANIZE_DEPTH * hashUnit(seed, absoluteStep)),
        accent: step.accent ? 1 : 0,
        glideFromPrevious: glidedInto[index],
      }));
    }
    return events;
  }
}
