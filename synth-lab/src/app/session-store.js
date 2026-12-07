// What survives a page reload, in one place: the persisted schema (hydrate / serialize) and the debounced writer.
// The storage backend is injected ({load, save}), so this is testable without a browser. The schema is versioned: saved state
// of another version is simply not recognised and the defaults are used (there is no migration). The storage key carries the
// version too, so a new schema starts in a fresh slot.

import { sanitizeKey } from '../domain/theory.js';
import { sanitizeProgression } from '../domain/progression.js';
import { sanitizeIntensity, sanitizeSwing } from '../domain/song.js';
import { sanitizeForm } from '../domain/form.js';
import { clampBpm } from '../domain/timing.js';
import { clamp, finiteOr } from '../domain/math.js';
import { MIN_VOLUME_DB, MAX_VOLUME_DB } from '../domain/mixer-state.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { hydrateInstrument, serializeInstrument } from '../domain/instrument-state.js';
import { sanitizeUi } from './ui-state.js';
import { DEFAULT_BPM, DEFAULT_MASTER_DB } from './session-state.js';
import { defaultTimers } from '../shared/timers.js';

const DEFAULT_PERSIST_DELAY_MS = 300;
export const SESSION_VERSION = 2;
/** Where the session lives in the browser's storage. */
export const SESSION_STORAGE_KEY = `synth-lab:v${SESSION_VERSION}`;

/**
 * Everything that is restored on load.
 * @typedef {object} SessionSnapshot
 * @property {number} bpm
 * @property {import('../domain/theory.js').Key} key
 * @property {number[]} progression  the song's chord progression, one scale degree per bar
 * @property {number} intensity
 * @property {number} swing
 * @property {import('../domain/form.js').Form} form
 * @property {number} masterDb
 * @property {import('./ui-state.js').UiSnapshot} ui  what the screen shows (the selected view, each instrument's face)
 * @property {Record<import('../domain/instrument-definitions.js').InstrumentId, import('../domain/instrument-state.js').InstrumentState>} instruments
 */

/** Where the saved data goes and comes from. @typedef {{load: () => any, save: (data: any) => void}} KeyValueStore */

/**
 * Builds a complete, valid snapshot from whatever was saved (possibly nothing, another version or garbage).
 * This is an I/O boundary: bad parts fall back to defaults instead of throwing.
 * @param {any} saved
 * @returns {SessionSnapshot}
 */
export function hydrateSession(saved) {
  const data = saved && typeof saved === 'object' && saved.version === SESSION_VERSION ? saved : {};
  const key = sanitizeKey(data.key);
  const progression = sanitizeProgression(data.progression);
  return {
    bpm: clampBpm(finiteOr(data.bpm, DEFAULT_BPM)),
    key,
    progression,
    intensity: sanitizeIntensity(data.intensity),
    swing: sanitizeSwing(data.swing),
    form: sanitizeForm(data.form),
    masterDb: clamp(finiteOr(data.masterDb, DEFAULT_MASTER_DB), MIN_VOLUME_DB, MAX_VOLUME_DB),
    ui: sanitizeUi(data.ui),
    instruments: /** @type {SessionSnapshot['instruments']} */ (Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, hydrateInstrument(id, data.instruments?.[id], { key, progression })]))),
  };
}

/** @param {SessionSnapshot} snapshot @returns {object} plain JSON, the inverse of `hydrateSession` */
export function serializeSession(snapshot) {
  return {
    version: SESSION_VERSION,
    bpm: snapshot.bpm,
    key: snapshot.key,
    progression: snapshot.progression,
    intensity: snapshot.intensity,
    swing: snapshot.swing,
    form: snapshot.form,
    masterDb: snapshot.masterDb,
    ui: snapshot.ui,
    instruments: Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, serializeInstrument(snapshot.instruments[id])])),
  };
}

export class SessionStore {
  /** @param {{storage: KeyValueStore, delayMs?: number, timers?: import('../shared/timers.js').Timers}} options */
  constructor({ storage, delayMs = DEFAULT_PERSIST_DELAY_MS, timers = defaultTimers }) {
    this._storage = storage;
    this._delayMs = delayMs;
    this._timers = timers;
    this._timer = null;
    this._pendingSnapshot = null;
  }

  /** @returns {SessionSnapshot} */
  load() {
    return hydrateSession(this._storage.load());
  }

  /**
   * Saves soon: repeated calls within the delay collapse into one write of the latest snapshot.
   * @param {() => SessionSnapshot} getSnapshot called when the write happens, so it sees the newest state
   */
  scheduleSave(getSnapshot) {
    this._timers.cancelTimer(this._timer);
    this._pendingSnapshot = getSnapshot;
    this._timer = this._timers.schedule(() => {
      this._timer = null;
      this.flush();
    }, this._delayMs);
  }

  /** Writes a pending save right now (call it when the page is going away). Does nothing when nothing is pending. */
  flush() {
    const getSnapshot = this._pendingSnapshot;
    if (!getSnapshot) return;
    this.discardPending();
    this._storage.save(serializeSession(getSnapshot()));
  }

  /** Drops a pending save without writing it. */
  discardPending() {
    if (this._timer !== null) this._timers.cancelTimer(this._timer);
    this._timer = null;
    this._pendingSnapshot = null;
  }
}
