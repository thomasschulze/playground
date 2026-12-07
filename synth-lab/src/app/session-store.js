// What survives a page reload, in one place: the persisted schema (hydrate / serialize) and the debounced writer.
// The storage backend is injected ({load, save}), so this is testable without a browser.

import { sanitizeParams } from '../domain/synth-params.js';
import { presetParams, PRESET_NAMES, DEFAULT_PRESET } from '../domain/presets.js';
import { sanitizeGeneratorOptions, generateMelody } from '../domain/generators.js';
import { StepPattern } from '../domain/step-pattern.js';
import { clampBpm } from '../domain/timing.js';
import { SOURCE_IDS, SOURCE_ID_LIST } from '../domain/source-ids.js';
import { randomSeed } from '../domain/rng.js';
import { STRUDEL_EXAMPLES } from '../sources/strudel-examples.js';

const DEFAULT_BPM = 110;
const DEFAULT_MELODY_SEED = 7;
const DEFAULT_PERSIST_DELAY_MS = 300;
/** Which sources are on in a fresh session. */
const DEFAULT_ENABLED = Object.freeze({ [SOURCE_IDS.SEQUENCER]: true, [SOURCE_IDS.STRUDEL]: false });

// Arrow wrappers, not the bare globals: browsers throw "Illegal invocation" when setTimeout is called as a method.
const defaultSchedule = (callback, ms) => setTimeout(callback, ms);
const defaultCancel = (id) => clearTimeout(id);

/**
 * Everything that is restored on load.
 * @typedef {object} SessionSnapshot
 * @property {import('../domain/synth-params.js').SynthParams} params
 * @property {string} [presetName]   set while the patch is still an unmodified preset
 * @property {number} bpm
 * @property {Record<import('../domain/source-ids.js').SourceId, boolean>} enabled
 * @property {boolean} evolve
 * @property {string} code           Strudel editor text
 * @property {import('../domain/generators.js').GeneratorOptions} generator
 * @property {StepPattern} pattern
 */

/**
 * Builds a complete, valid snapshot from whatever was saved (possibly nothing, an older version or garbage).
 * This is an I/O boundary: bad parts fall back to defaults instead of throwing.
 * @param {any} saved
 * @param {{randomSeed?: () => number}} [options] source of the first generator seed (injectable for tests)
 * @returns {SessionSnapshot}
 */
export function hydrateSession(saved, { randomSeed: newSeed = randomSeed } = {}) {
  const data = saved && typeof saved === 'object' ? saved : {};
  const hasParams = data.params && typeof data.params === 'object';
  const generator = sanitizeGeneratorOptions(data.generator ?? { seed: newSeed() });
  const bpm = Number(data.bpm);
  return {
    params: hasParams ? sanitizeParams(data.params) : presetParams(DEFAULT_PRESET),
    presetName: hasParams ? (PRESET_NAMES.includes(data.presetName) ? data.presetName : undefined) : DEFAULT_PRESET,
    bpm: Number.isFinite(bpm) ? clampBpm(bpm) : DEFAULT_BPM,
    enabled: Object.fromEntries(SOURCE_ID_LIST.map((id) => [id, typeof data.enabled?.[id] === 'boolean' ? data.enabled[id] : DEFAULT_ENABLED[id] ?? false])),
    evolve: data.evolve === true,
    code: typeof data.code === 'string' ? data.code : STRUDEL_EXAMPLES.Chords,
    generator,
    pattern: Array.isArray(data.pattern) ? StepPattern.fromJSON(data.pattern) : generateMelody({ ...generator, seed: DEFAULT_MELODY_SEED }),
  };
}

/** @param {SessionSnapshot} snapshot @returns {object} plain JSON, the inverse of `hydrateSession` */
export function serializeSession(snapshot) {
  return { ...snapshot, pattern: snapshot.pattern.toJSON() };
}

export class SessionStore {
  /**
   * @param {{storage: {load: () => any, save: (data: any) => void}, delayMs?: number,
   *   schedule?: (callback: () => void, ms: number) => any, cancel?: (id: any) => void}} options
   */
  constructor({ storage, delayMs = DEFAULT_PERSIST_DELAY_MS, schedule = defaultSchedule, cancel = defaultCancel }) {
    this._storage = storage;
    this._delayMs = delayMs;
    this._schedule = (callback, ms) => schedule(callback, ms);
    this._cancel = (id) => cancel(id);
    this._timer = null;
    this._pendingSnapshot = null;
  }

  /** @returns {SessionSnapshot} */
  load(options) {
    return hydrateSession(this._storage.load(), options);
  }

  /**
   * Saves soon: repeated calls within the delay collapse into one write of the latest snapshot.
   * @param {() => SessionSnapshot} getSnapshot called when the write happens, so it sees the newest state
   */
  scheduleSave(getSnapshot) {
    this._cancel(this._timer);
    this._pendingSnapshot = getSnapshot;
    this._timer = this._schedule(() => {
      this._timer = null;
      this.flush();
    }, this._delayMs);
  }

  /** Writes a pending save right now (call it when the page is going away). Does nothing when nothing is pending. */
  flush() {
    const getSnapshot = this._pendingSnapshot;
    if (!getSnapshot) return;
    this.cancel();
    this._storage.save(serializeSession(getSnapshot()));
  }

  /** Drops a pending save without writing it. */
  cancel() {
    if (this._timer !== null) this._cancel(this._timer);
    this._timer = null;
    this._pendingSnapshot = null;
  }
}
