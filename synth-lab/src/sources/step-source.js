// NoteSource backed by the sequencer's PatternStore (re-read on every query, so edits are heard on the next tick).

import { createNoteEvent } from '../domain/note-event.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';

export class StepPatternSource {
  /** @param {{get: () => import('../domain/step-pattern.js').StepPattern}} patternStore */
  constructor(patternStore) {
    this._store = patternStore;
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    const pattern = this._store.get();
    const events = [];
    const firstStep = Math.ceil(fromCycle * STEPS_PER_CYCLE - 1e-9);
    const lastStep = Math.ceil(toCycle * STEPS_PER_CYCLE - 1e-9) - 1;
    for (let absoluteStep = firstStep; absoluteStep <= lastStep; absoluteStep++) {
      const step = ((absoluteStep % STEPS_PER_CYCLE) + STEPS_PER_CYCLE) % STEPS_PER_CYCLE;
      for (const n of pattern.notesAt(step)) {
        events.push(createNoteEvent({
          note: n.note,
          start: absoluteStep / STEPS_PER_CYCLE,
          lengthCycles: n.lengthSteps / STEPS_PER_CYCLE,
          velocity: n.velocity,
        }));
      }
    }
    return events;
  }
}
