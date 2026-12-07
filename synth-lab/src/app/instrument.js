// The model of one instrument: its sequencer pattern, synth, effects and channel strip are one object with one owner per
// piece of state. Everything that changes it goes through a setter, which sanitises the value and announces
// `{part}` to subscribers (the controller applies it to the audio and saves it; the views redraw).

import { createEmitter } from './emitter.js';
import { PatternStore } from './pattern-store.js';
import { sanitizeSynthParams } from '../domain/synth-params.js';
import { sanitizeFxParams } from '../domain/fx-params.js';
import { sanitizeGeneratorOptions } from '../domain/pattern-generation.js';
import { sanitizeKey } from '../domain/theory.js';
import { sanitizeProgression } from '../domain/progression.js';
import { sanitizeEvolve, sanitizeMixer, sanitizeEdited, sanitizeMinIntensity } from '../domain/instrument-defaults.js';

/**
 * What changed: the part of the instrument state.
 * @typedef {'params'|'advanced'|'face'|'source'|'locked'|'linked'|'key'|'progression'|'edited'|'minIntensity'|'generator'|'evolve'|'code'|'fx'|'mixer'|'pattern'} InstrumentPart
 */

export class Instrument {
  /**
   * @param {string} id
   * @param {import('../domain/instrument-defaults.js').InstrumentState} state  complete, valid state
   */
  constructor(id, state) {
    this.id = id;
    this.name = state.name;
    this.colour = state.colour;
    this.patternStore = new PatternStore(state.pattern);
    this._state = { ...state };
    this._changes = createEmitter();
    this.patternStore.subscribe(() => this._changes.emit('pattern'));
  }

  /**
   * A copy of the current state (the pattern is the live one). Read it freely; change it only through the setters below
   * so subscribers hear about it.
   * @returns {import('../domain/instrument-defaults.js').InstrumentState}
   */
  get state() {
    const { params, fx, mixer, generator, evolve, key, progression, edited } = this._state;
    return {
      ...this._state,
      params: { ...params }, fx: { ...fx }, mixer: { ...mixer }, generator: { ...generator }, evolve: { ...evolve },
      key: { ...key }, progression: [...progression], edited: [...edited],
      pattern: this.patternStore.get(),
    };
  }

  /** @param {(part: InstrumentPart) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._changes.subscribe(listener);
  }

  /** @param {Partial<import('../domain/synth-params.js').SynthParams>} patch */
  setParams(patch) { this._update('params', sanitizeSynthParams({ ...this._state.params, ...patch })); }

  /** @param {Partial<import('../domain/fx-params.js').FxParams>} patch */
  setFx(patch) { this._update('fx', sanitizeFxParams({ ...this._state.fx, ...patch })); }

  /** @param {Partial<import('../domain/instrument-defaults.js').MixerState>} patch */
  setMixer(patch) { this._update('mixer', sanitizeMixer({ ...this._state.mixer, ...patch })); }

  /** @param {Partial<import('../domain/pattern-generation.js').GeneratorOptions>} patch */
  setGenerator(patch) { this._update('generator', sanitizeGeneratorOptions({ ...this._state.generator, ...patch })); }

  /** @param {Partial<import('../domain/instrument-defaults.js').EvolveSettings>} patch */
  setEvolve(patch) { this._update('evolve', sanitizeEvolve({ ...this._state.evolve, ...patch })); }

  /** @param {'sequencer'|'synth'} face @throws {RangeError} for any other value */
  setFace(face) { this._update('face', this._choose(face, ['sequencer', 'synth'])); }

  /** @param {'steps'|'strudel'} source @throws {RangeError} for any other value */
  setSource(source) { this._update('source', this._choose(source, ['steps', 'strudel'])); }

  setAdvanced(advanced) { this._update('advanced', Boolean(advanced)); }

  setLocked(locked) { this._update('locked', Boolean(locked)); }

  /** Follow the song's key, scale and progression (true) or use the instrument's own (false). */
  setLinked(linked) { this._update('linked', Boolean(linked)); }

  /** The instrument's own key, used while it is not linked. @param {Partial<import('../domain/theory.js').Key>} patch */
  setKey(patch) { this._update('key', sanitizeKey({ ...this._state.key, ...patch })); }

  /** The instrument's own chord progression, used while it is not linked. @param {number[]} progression */
  setProgression(progression) { this._update('progression', sanitizeProgression(progression)); }

  /** @param {number} value 0..1 */
  setMinIntensity(value) { this._update('minIntensity', sanitizeMinIntensity(value)); }

  /** Which bars were edited by hand (one flag per bar of the pattern; missing flags are false). @param {boolean[]} flags */
  setEdited(flags) { this._update('edited', sanitizeEdited(flags, this.patternStore.get().bars)); }

  setCode(code) { this._update('code', String(code)); }

  _update(part, value) {
    this._state[part] = value;
    this._changes.emit(part);
  }

  _choose(value, allowed) {
    if (!allowed.includes(value)) throw new RangeError(`Expected one of ${allowed.join(', ')}, got ${value}`);
    return value;
  }
}
