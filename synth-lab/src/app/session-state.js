// The one owner of everything session-wide that is not an instrument: tempo, the song (key, chord progression, intensity,
// swing, form) and the master volume. The Player, the tracks and the controller all read it from here instead of keeping
// their own copy. Setters validate (see the error policy in param-def.js): a non-finite number is a TypeError, a number out
// of range is clamped, a bad key is a RangeError. The constructor takes saved data and repairs it (an I/O boundary).
// It is a plain holder with no events: the AppController owns it, changes it and tells the world.

import { sanitizeKey, patchKey } from '../domain/theory.js';
import { sanitizeProgression, requireProgression } from '../domain/progression.js';
import { sanitizeIntensity, sanitizeSwing, passesIntensity } from '../domain/song.js';
import { sanitizeForm, positionAt } from '../domain/form.js';
import { MIN_VOLUME_DB, MAX_VOLUME_DB } from '../domain/mixer-state.js';
import { clampBpm } from '../domain/timing.js';
import { clamp, finiteOr, requireFinite } from '../domain/math.js';

export const DEFAULT_BPM = 124;
export const DEFAULT_MASTER_DB = -5;

export class SessionState {
  /** @param {{bpm?: any, key?: any, progression?: any, intensity?: any, swing?: any, form?: any, masterDb?: any}} [initial] anything (repaired) */
  constructor({ bpm, key, progression, intensity, swing, form, masterDb } = {}) {
    this._bpm = clampBpm(finiteOr(bpm, DEFAULT_BPM));
    this._key = sanitizeKey(key);
    this._progression = sanitizeProgression(progression);
    this._intensity = sanitizeIntensity(intensity);
    this._swing = sanitizeSwing(swing);
    this._form = sanitizeForm(form);
    this._masterDb = clamp(finiteOr(masterDb, DEFAULT_MASTER_DB), MIN_VOLUME_DB, MAX_VOLUME_DB);
  }

  get bpm() { return this._bpm; }
  get intensity() { return this._intensity; }
  get swing() { return this._swing; }
  get masterDb() { return this._masterDb; }

  /** @returns {import('../domain/theory.js').Key} */
  get key() { return { ...this._key }; }

  /** @returns {number[]} one scale degree per bar */
  get progression() { return [...this._progression]; }

  /** @returns {import('../domain/form.js').Form} */
  get form() { return { ...this._form, sections: this._form.sections.map((s) => ({ ...s, active: [...s.active] })) }; }

  /** Clamped to MIN_BPM..MAX_BPM. @throws {TypeError} for a non-number */
  setBpm(bpm) { this._bpm = clampBpm(bpm); }

  /** @param {Partial<import('../domain/theory.js').Key>} patch @throws {RangeError} for a root or scale that does not exist */
  setKey(patch) { this._key = patchKey(this._key, patch); }

  /** @throws {TypeError|RangeError} see requireProgression */
  setProgression(progression) { this._progression = requireProgression(progression); }

  /** @param {number} value 0..1 (clamped) @throws {TypeError} for a non-number */
  setIntensity(value) { this._intensity = sanitizeIntensity(requireFinite(value, 'intensity')); }

  /** @param {number} value 0..MAX_SWING (clamped) @throws {TypeError} for a non-number */
  setSwing(value) { this._swing = sanitizeSwing(requireFinite(value, 'swing')); }

  /** The form is repaired like saved data: unusable parts fall back to the standard form. */
  setForm(form) { this._form = sanitizeForm(form); }

  /** @param {number} db MIN_VOLUME_DB..MAX_VOLUME_DB (clamped) @throws {TypeError} for a non-number */
  setMasterDb(db) { this._masterDb = clamp(requireFinite(db, 'master volume'), MIN_VOLUME_DB, MAX_VOLUME_DB); }

  /** Where in the form `bar` is (null once a non-looping song has ended). @param {number} bar */
  positionAt(bar) { return positionAt(this._form, bar); }

  /** Does instrument `id`, which plays only from `minIntensity`, sound in `bar`? (Its section is active and the intensity is high enough.) */
  isSounding(id, minIntensity, bar) {
    return passesIntensity(minIntensity, this._intensity) && (this.positionAt(bar)?.active.includes(id) ?? false);
  }
}
