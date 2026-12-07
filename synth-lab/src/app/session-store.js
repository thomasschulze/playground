// What survives a page reload, in one place: the persisted schema (hydrate / serialize) and the debounced writer.
// The storage backend is injected ({load, save}), so this is testable without a browser. Version 2 of the schema;
// older saved state (the polyphonic synth) is simply not recognised and the defaults are used.

import { clamp, finiteOr } from '../domain/math.js';
import { MIN_BPM, MAX_BPM } from '../domain/timing.js';
import { sanitizeKey } from '../domain/theory.js';
import { sanitizeProgression } from '../domain/progression.js';
import { sanitizeIntensity, sanitizeSwing } from '../domain/song.js';
import { sanitizeForm } from '../domain/form.js';
import { INSTRUMENT_IDS, hydrateInstrument, serializeInstrument, MIN_VOLUME_DB, MAX_VOLUME_DB } from '../domain/instrument-defaults.js';

const DEFAULT_BPM = 124;
const DEFAULT_MASTER_DB = -5;
const DEFAULT_PERSIST_DELAY_MS = 300;
export const SESSION_VERSION = 2;
export const MIXER_VIEW = 'mixer';
export const SONG_VIEW = 'song';

// Arrow wrappers, not the bare globals: browsers throw "Illegal invocation" when setTimeout is called as a method.
const defaultSchedule = (callback, ms) => setTimeout(callback, ms);
const defaultCancel = (id) => clearTimeout(id);

/**
 * Everything that is restored on load.
 * @typedef {object} SessionSnapshot
 * @property {number} bpm
 * @property {import('../domain/theory.js').Key} key
 * @property {number[]} progression  the song's chord progression, one scale degree per bar
 * @property {number} intensity
 * @property {number} swing
 * @property {import('../domain/form.js').Form} form
 * @property {string} view  an instrument id, MIXER_VIEW or SONG_VIEW: what the main area shows
 * @property {number} masterDb
 * @property {Record<import('../domain/instrument-defaults.js').InstrumentId, import('../domain/instrument-defaults.js').InstrumentState>} instruments
 */

/**
 * Builds a complete, valid snapshot from whatever was saved (possibly nothing, an older version or garbage).
 * This is an I/O boundary: bad parts fall back to defaults instead of throwing.
 * @param {any} saved
 * @returns {SessionSnapshot}
 */
export function hydrateSession(saved) {
  const data = saved && typeof saved === 'object' && saved.version === SESSION_VERSION ? saved : {};
  const key = sanitizeKey(data.key);
  const progression = sanitizeProgression(data.progression);
  const bpm = finiteOr(data.bpm, DEFAULT_BPM);
  return {
    bpm: clamp(bpm, MIN_BPM, MAX_BPM),
    key,
    progression,
    intensity: sanitizeIntensity(data.intensity),
    swing: sanitizeSwing(data.swing),
    form: sanitizeForm(data.form),
    view: INSTRUMENT_IDS.includes(data.view) || data.view === MIXER_VIEW || data.view === SONG_VIEW ? data.view : INSTRUMENT_IDS[0],
    masterDb: clamp(finiteOr(data.masterDb, DEFAULT_MASTER_DB), MIN_VOLUME_DB, MAX_VOLUME_DB),
    instruments: Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, hydrateInstrument(id, data.instruments?.[id], { key, progression })])),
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
    view: snapshot.view,
    masterDb: snapshot.masterDb,
    instruments: Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, serializeInstrument(snapshot.instruments[id])])),
  };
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
  load() {
    return hydrateSession(this._storage.load());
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
