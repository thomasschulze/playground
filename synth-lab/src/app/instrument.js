// The model of one instrument: its sequencer pattern, synth, effects and channel strip are one object with one owner per
// piece of state. Every musical part is changed through a setter, which validates the value (see param-def.js for the error
// policy), announces the part to subscribers (the ChannelBinding applies it to the audio, the controller saves it and the views
// redraw) and does NOTHING ELSE: a setter never generates or changes the pattern. The workflows that do (tuning the generator,
// linking to the song, changing the key) are on the Track, which is what views and the controller use.
// The pattern and its edited-bar flags belong to the PatternStore, which announces `'pattern'`.
//
// What the screen shows (face, advanced controls, colours) is not here: see ui-state.js.

import { createEmitter } from '../shared/emitter.js';
import { PatternStore } from './pattern-store.js';
import { patchSynthParams } from '../domain/synth-params.js';
import { patchFxParams } from '../domain/fx-params.js';
import { patchMixer } from '../domain/mixer-state.js';
import { patchGeneratorOptions } from '../domain/pattern-generation.js';
import { patchEvolve } from '../domain/evolve.js';
import { patchKey } from '../domain/theory.js';
import { requireProgression } from '../domain/progression.js';
import { requireBoolean } from '../domain/math.js';
import { isSourceKind, HUMANIZE_DEF, MIN_INTENSITY_DEF } from '../domain/instrument-state.js';
import { instrumentDefinition } from '../domain/instrument-definitions.js';
import { patchSet } from '../domain/param-def.js';

/**
 * What changed: the part of the instrument state.
 * @typedef {'params'|'fx'|'mixer'|'generatorOptions'|'evolveSettings'|'source'|'locked'|'linked'|'key'|'progression'|'minIntensity'|'humanize'|'code'|'pattern'} InstrumentPart
 */

const freeze = (value) => Object.freeze(Array.isArray(value) ? [...value] : { ...value });

export class Instrument {
  /**
   * @param {import('../domain/instrument-definitions.js').InstrumentId} id
   * @param {import('../domain/instrument-state.js').InstrumentInit} state  complete, valid state (its pattern is taken over: do not change it afterwards)
   */
  constructor(id, state) {
    this.id = id;
    this.name = instrumentDefinition(id).name;
    this.store = new PatternStore(state.pattern, state.edited);
    const { pattern, edited, ...parts } = state;
    /** The state except the pattern; every object in it is frozen and replaced (never changed) by a setter. */
    this._parts = Object.fromEntries(Object.entries(parts).map(([part, value]) => [part, typeof value === 'object' ? freeze(value) : value]));
    this._changes = createEmitter();
    this.store.subscribe(() => this._changes.emit('pattern'));
  }

  /**
   * One part of the state, cheaply: no copy is made (a part is immutable). Use this on hot paths; use `state` for the whole.
   * @template {Exclude<keyof import('../domain/instrument-state.js').InstrumentState, 'pattern'|'edited'>} P
   * @param {P} part
   * @returns {import('../domain/instrument-state.js').InstrumentState[P]}
   * @throws {RangeError} for a name that is not a part (the pattern and the edited flags are on `store`)
   */
  get(part) {
    if (!Object.hasOwn(this._parts, part)) throw new RangeError(`Unknown instrument part: ${JSON.stringify(part)}`);
    return this._parts[part];
  }

  /**
   * The complete state, for views and persistence. Its parts are immutable and its pattern is a live read-only view; change
   * anything only through the setters below so subscribers hear about it.
   * @returns {import('../domain/instrument-state.js').InstrumentState}
   */
  get state() {
    return { ...this._parts, pattern: this.store.view, edited: this.store.edited };
  }

  /** @param {(part: InstrumentPart) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._changes.subscribe(listener);
  }

  /** @param {Partial<import('../domain/synth-params.js').SynthParams>} patch */
  setParams(patch) { this._update('params', patchSynthParams(this._parts.params, patch)); }

  /** @param {Partial<import('../domain/fx-params.js').FxParams>} patch */
  setFx(patch) { this._update('fx', patchFxParams(this._parts.fx, patch)); }

  /** @param {Partial<import('../domain/mixer-state.js').MixerState>} patch */
  setMixer(patch) { this._update('mixer', patchMixer(this._parts.mixer, patch)); }

  /** Changes generator options only; generating again is the Track's job (see `Track.tuneGenerator`). @param {Partial<import('../domain/pattern-generation.js').GeneratorOptions>} patch */
  setGeneratorOptions(patch) { this._update('generatorOptions', patchGeneratorOptions(this._parts.generatorOptions, patch)); }

  /** @param {Partial<import('../domain/evolve.js').EvolveSettings>} patch */
  setEvolveSettings(patch) { this._update('evolveSettings', patchEvolve(this._parts.evolveSettings, patch)); }

  /** @param {import('../domain/instrument-state.js').SourceKind} source @throws {RangeError} for any other value */
  setSource(source) {
    if (!isSourceKind(source)) throw new RangeError(`Unknown pattern source: ${JSON.stringify(source)}`);
    this._update('source', source);
  }

  /** @param {boolean} locked @throws {TypeError} for a non-boolean */
  setLocked(locked) { this._update('locked', requireBoolean(locked, 'locked')); }

  /** Follow the song's key, scale and progression (true) or use the instrument's own (false). Does NOT regenerate the pattern: use `Track.relink`. @throws {TypeError} for a non-boolean */
  setLinked(linked) { this._update('linked', requireBoolean(linked, 'linked')); }

  /** The instrument's own key, used while it is not linked. Does NOT regenerate the pattern: use `Track.setOwnKey`. @param {Partial<import('../domain/theory.js').Key>} patch @throws {RangeError} for a root or scale that does not exist */
  setKey(patch) { this._update('key', patchKey(this._parts.key, patch)); }

  /** The instrument's own chord progression, used while it is not linked. Does NOT regenerate or resize the pattern: use `Track.setOwnProgression`. @param {number[]} progression @throws {TypeError|RangeError} see requireProgression */
  setProgression(progression) { this._update('progression', requireProgression(progression)); }

  /** @param {number} value 0..1 (clamped) @throws {TypeError} for a non-number */
  setMinIntensity(value) { this._update('minIntensity', patchSet([MIN_INTENSITY_DEF], this._parts, { minIntensity: value }).minIntensity); }

  /** Random velocity variation at playback. Never regenerates the pattern. @param {number} value 0..1 (clamped) @throws {TypeError} for a non-number */
  setHumanize(value) { this._update('humanize', patchSet([HUMANIZE_DEF], this._parts, { humanize: value }).humanize); }

  /** @param {string} code Strudel editor text @throws {TypeError} for a non-string */
  setCode(code) {
    if (typeof code !== 'string') throw new TypeError(`code must be a string, got ${typeof code}`);
    this._update('code', code);
  }

  _update(part, value) {
    this._parts[part] = typeof value === 'object' ? freeze(value) : value;
    this._changes.emit(part);
  }
}
