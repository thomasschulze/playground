// The one owner of everything session-wide that is not an instrument: tempo, the song (key, chord progression, intensity,
// swing, form) and the master volume. The tracks and the controller read it from here instead of keeping their own copy.
//
// The bounded numbers are the ParamDefs of the domain (BPM_DEF, INTENSITY_DEF, SWING_DEF, MASTER_VOLUME_DEF): the setters, the
// repair of saved data and the sliders of the UI all follow them. Layer convention (see the README): in `app/`, `set*` on the
// model (Instrument, UiState) validates, announces and the controller persists; here `set*` only STORES, silently, and the
// AppController announces and persists after calling it.
//
// Error policy: setters are strict (a non-finite number is a TypeError, a number out of range is clamped, a bad key a
// RangeError). `setForm` is the one lenient setter: a form is repaired like saved data (unusable parts become the standard form),
// because forms come from the `with*` editors, not from typed values. `fromSaved` repairs everything (an I/O boundary).

import { sanitizeKey, patchKey } from '../domain/theory.js';
import { sanitizeProgression, requireProgression } from '../domain/progression.js';
import { INTENSITY_DEF, SWING_DEF, sanitizeIntensity, sanitizeSwing, passesIntensity } from '../domain/song.js';
import { sanitizeForm, positionAt } from '../domain/form.js';
import { MASTER_VOLUME_DEF, sanitizeMasterVolumeDb } from '../domain/mixer-state.js';
import { BPM_DEF, sanitizeBpm } from '../domain/timing.js';
import { requireInRange } from '../domain/param-def.js';

/**
 * The session-wide values, as they are saved.
 * @typedef {object} SessionValues
 * @property {number} bpm
 * @property {import('../domain/theory.js').Key} key
 * @property {number[]} progression  one scale degree per bar
 * @property {number} intensity
 * @property {number} swing
 * @property {import('../domain/form.js').Form} form
 * @property {number} masterVolumeDb
 */

export class SessionState {
  /**
   * @param {SessionValues} [values]  COMPLETE, VALID values (taken as they are; default: the defaults). Saved data goes through `fromSaved`.
   */
  constructor(values = SessionState.#defaults()) {
    this._bpm = values.bpm;
    this._key = { ...values.key };
    this._progression = [...values.progression];
    this._intensity = values.intensity;
    this._swing = values.swing;
    this._form = values.form;
    this._masterVolumeDb = values.masterVolumeDb;
  }

  static #defaults() {
    return SessionState.#repair(undefined);
  }

  static #repair(data) {
    const saved = data && typeof data === 'object' ? data : {};
    return {
      bpm: sanitizeBpm(saved.bpm),
      key: sanitizeKey(saved.key),
      progression: sanitizeProgression(saved.progression),
      intensity: sanitizeIntensity(saved.intensity),
      swing: sanitizeSwing(saved.swing),
      form: sanitizeForm(saved.form),
      masterVolumeDb: sanitizeMasterVolumeDb(saved.masterVolumeDb),
    };
  }

  /** Rebuilds the session from saved data. I/O boundary: anything unusable falls back to its default. @param {any} data */
  static fromSaved(data) {
    return new SessionState(SessionState.#repair(data));
  }

  /** The values, as plain JSON (copies). @returns {SessionValues} */
  toJSON() {
    return {
      bpm: this._bpm, key: this.key, progression: this.progression, intensity: this._intensity, swing: this._swing,
      form: this.form, masterVolumeDb: this._masterVolumeDb,
    };
  }

  get bpm() { return this._bpm; }
  get intensity() { return this._intensity; }
  get swing() { return this._swing; }
  get masterVolumeDb() { return this._masterVolumeDb; }

  /** @returns {import('../domain/theory.js').Key} */
  get key() { return { ...this._key }; }

  /** @returns {number[]} one scale degree per bar */
  get progression() { return [...this._progression]; }

  /** @returns {import('../domain/form.js').Form} */
  get form() { return { ...this._form, instruments: [...this._form.instruments], sections: this._form.sections.map((s) => ({ ...s, active: [...s.active] })) }; }

  /** Clamped to BPM_DEF's range. @throws {TypeError} for a non-number */
  setBpm(bpm) { this._bpm = requireInRange(BPM_DEF, bpm); }

  /** @param {Partial<import('../domain/theory.js').Key>} patch @throws {RangeError} for a root or scale that does not exist */
  setKey(patch) { this._key = patchKey(this._key, patch); }

  /** @throws {TypeError|RangeError} see requireProgression */
  setProgression(progression) { this._progression = requireProgression(progression); }

  /** Clamped to INTENSITY_DEF's range. @param {number} value @throws {TypeError} for a non-number */
  setIntensity(value) { this._intensity = requireInRange(INTENSITY_DEF, value); }

  /** Clamped to SWING_DEF's range. @param {number} value @throws {TypeError} for a non-number */
  setSwing(value) { this._swing = requireInRange(SWING_DEF, value); }

  /** Lenient (see the top of this file): the form is repaired like saved data. */
  setForm(form) { this._form = sanitizeForm(form); }

  /** Clamped to MASTER_VOLUME_DEF's range. @param {number} db @throws {TypeError} for a non-number */
  setMasterVolumeDb(db) { this._masterVolumeDb = requireInRange(MASTER_VOLUME_DEF, db); }

  /** Where in the form `bar` is (null once a non-looping song has ended). @param {number} bar */
  songPositionAt(bar) { return positionAt(this._form, bar); }

  /** Does instrument `id`, which plays only from `minIntensity`, sound in `bar`? (Its section is active and the intensity is high enough.) */
  isSounding(id, minIntensity, bar) {
    return passesIntensity(minIntensity, this._intensity) && (this.songPositionAt(bar)?.active.includes(id) ?? false);
  }
}
