// NoteSource backed by Strudel code. This is the only module that imports a Strudel package.
// A hap's `gain` becomes the accent (about 1 = accented); Strudel patterns do not slide.

import * as strudelCore from '@strudel/core';
import * as strudelMini from '@strudel/mini';
import * as strudelTonal from '@strudel/tonal';
import { evaluate as evaluateStrudel } from '@strudel/transpiler';
import { createNoteEvent } from '../domain/note-event.js';
import { parseLooseNote } from './strudel-notation.js';

let scopeReady = null;

/** Registers Strudel's functions (note, n, scale, mini-notation, ...) for evaluated code. Runs once. */
function ensureStrudelScope() {
  scopeReady ??= strudelCore.evalScope(strudelCore, strudelMini, strudelTonal);
  return scopeReady;
}

const firstDefined = (...values) => values.find((v) => v !== undefined && v !== null);

/** Strudel's `gain` of an accented step is 1 and of a normal step about 0.7: 0.8 and below is no accent, 1 is full. */
const ACCENT_GAIN_FLOOR = 0.8;
const ACCENT_GAIN_SPAN = 0.2;

/** Hap value -> { note, accent } or null when it does not describe a pitch. A bad gain becomes NaN, which createNoteEvent defaults. */
function readHapValue(value) {
  if (value !== null && typeof value === 'object') {
    const note = parseLooseNote(firstDefined(value.note, value.n));
    return note ? { note, accent: (Number(firstDefined(value.gain, value.velocity)) - ACCENT_GAIN_FLOOR) / ACCENT_GAIN_SPAN } : null;
  }
  const note = parseLooseNote(value);
  return note ? { note, accent: 0 } : null;
}

export class StrudelSource {
  constructor() {
    this._pattern = null;
    this._activeCode = '';
  }

  /** The code of the pattern that is currently sounding (the last one that evaluated successfully). */
  get activeCode() { return this._activeCode; }

  /**
   * Evaluates `code` (never rejects). On success the new pattern replaces the old one; on failure the old one keeps sounding.
   * @returns {Promise<{ok: true} | {ok: false, error: string}>}
   */
  async evaluate(code) {
    try {
      await ensureStrudelScope();
      const result = await evaluateStrudel(code);
      if (!result?.pattern || typeof result.pattern.queryArc !== 'function') {
        return { ok: false, error: 'The code did not produce a pattern. End it with a pattern expression such as note("c3 e3 g3").' };
      }
      result.pattern.queryArc(0, 1); // surface runtime errors now, not on the audio clock
      this._pattern = result.pattern;
      this._activeCode = code;
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error?.message ?? String(error) };
    }
  }

  /** @returns {import('../domain/note-event.js').NoteEvent[]} */
  eventsBetween(fromCycle, toCycle) {
    if (!this._pattern) return [];
    const events = [];
    for (const hap of this._pattern.queryArc(fromCycle, toCycle)) {
      if (!hap.whole || !hap.hasOnset()) continue;
      const reading = readHapValue(hap.value);
      if (!reading) continue;
      const start = hap.whole.begin.valueOf();
      events.push(createNoteEvent({
        note: reading.note,
        start,
        lengthCycles: hap.whole.end.valueOf() - start,
        accent: reading.accent,
      }));
    }
    return events;
  }
}
