// The song-wide state that more than one instrument depends on: key, chord progression, intensity, swing and the form.
// It is a plain holder with sanitising setters (no events): the AppController owns it, changes it, and tells the world.

import { sanitizeKey } from '../domain/theory.js';
import { sanitizeProgression } from '../domain/progression.js';
import { sanitizeIntensity, sanitizeSwing, passesIntensity } from '../domain/song.js';
import { sanitizeForm, positionAt } from '../domain/form.js';

export class SongState {
  /** @param {{key?: any, progression?: any, intensity?: any, swing?: any, form?: any}} [initial] anything (sanitised) */
  constructor({ key, progression, intensity, swing, form } = {}) {
    this._key = sanitizeKey(key);
    this._progression = sanitizeProgression(progression);
    this._intensity = sanitizeIntensity(intensity);
    this._swing = sanitizeSwing(swing);
    this._form = sanitizeForm(form);
  }

  /** @returns {import('../domain/theory.js').Key} */
  get key() { return { ...this._key }; }

  /** @returns {number[]} one scale degree per bar */
  get progression() { return [...this._progression]; }

  get intensity() { return this._intensity; }
  get swing() { return this._swing; }

  /** @returns {import('../domain/form.js').Form} */
  get form() { return { ...this._form, sections: this._form.sections.map((s) => ({ ...s, active: [...s.active] })) }; }

  /** @param {Partial<import('../domain/theory.js').Key>} patch */
  setKey(patch) { this._key = sanitizeKey({ ...this._key, ...patch }); }

  setProgression(progression) { this._progression = sanitizeProgression(progression); }
  setIntensity(value) { this._intensity = sanitizeIntensity(value); }
  setSwing(value) { this._swing = sanitizeSwing(value); }
  setForm(form) { this._form = sanitizeForm(form); }

  /** Where in the form `bar` is (null once a non-looping song has ended). @param {number} bar */
  positionAt(bar) { return positionAt(this._form, bar); }

  /** Does instrument `id`, which plays only from `minIntensity`, sound in `bar`? (Its section is active and the intensity is high enough.) */
  isSounding(id, minIntensity, bar) {
    return passesIntensity(minIntensity, this._intensity) && (this.positionAt(bar)?.active.includes(id) ?? false);
  }
}
