// What the screen shows, as state: the selected view, and per instrument which face is up and whether the advanced controls
// are on. It is separate from the music (the Instrument models) and is saved in its own slice of the session, so the domain
// stays free of presentation. A plain holder with events; the AppController owns it and republishes the events.

import { createEmitter } from '../shared/emitter.js';
import { INSTRUMENT_IDS, isInstrumentId } from '../domain/instrument-definitions.js';
import { requireBoolean } from '../domain/math.js';
import { VIEWS, isView } from './views.js';

/** @typedef {import('../domain/instrument-definitions.js').InstrumentId} InstrumentId */

/** Which face of an instrument is up: its step sequencer or its synth. @typedef {'sequencer'|'synth'} FaceId */
export const SEQUENCER_FACE = 'sequencer';
export const SYNTH_FACE = 'synth';
/** The two faces of an instrument. */
export const FACES = Object.freeze([
  Object.freeze({ id: SEQUENCER_FACE, label: 'Sequencer' }),
  Object.freeze({ id: SYNTH_FACE, label: 'Synth' }),
]);
const isFace = (id) => FACES.some((face) => face.id === id);

/**
 * @typedef {object} UiSnapshot
 * @property {import('./views.js').ViewId} view
 * @property {Record<import('../domain/instrument-definitions.js').InstrumentId, {face: FaceId, advanced: boolean}>} instruments
 */

/** Builds a complete, valid snapshot from whatever was saved. I/O boundary: bad parts fall back to defaults. @param {any} data @returns {UiSnapshot} */
export function sanitizeUi(data) {
  return {
    view: isView(data?.view) ? data.view : VIEWS[0].id,
    instruments: /** @type {UiSnapshot['instruments']} */ (Object.fromEntries(INSTRUMENT_IDS.map((id) => {
      const saved = data?.instruments?.[id];
      return [id, { face: isFace(saved?.face) ? saved.face : SEQUENCER_FACE, advanced: saved?.advanced === true }];
    }))),
  };
}

/**
 * Events: `{type: 'view', view}`, `{type: 'face', id, face}`, `{type: 'advanced', id, advanced}`.
 * @typedef {{type: 'view', view: import('./views.js').ViewId} | {type: 'face', id: InstrumentId, face: FaceId} | {type: 'advanced', id: InstrumentId, advanced: boolean}} UiEvent
 */

export class UiState {
  /** @param {any} [saved] a UiSnapshot (repaired) */
  constructor(saved) {
    const data = sanitizeUi(saved);
    this._view = data.view;
    this._instruments = data.instruments;
    this._events = createEmitter();
  }

  /** @param {(event: UiEvent) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) { return this._events.subscribe(listener); }

  get view() { return this._view; }

  /** @param {InstrumentId} id @returns {FaceId} */
  face(id) { return this._entry(id).face; }

  /** @param {InstrumentId} id @returns {boolean} */
  advanced(id) { return this._entry(id).advanced; }

  /** @param {import('./views.js').ViewId} view @throws {RangeError} for anything that is not in VIEWS */
  setView(view) {
    if (!isView(view)) throw new RangeError(`Unknown view: ${JSON.stringify(view)}`);
    this._view = view;
    this._events.emit({ type: 'view', view });
  }

  /** @param {InstrumentId} id @param {FaceId} face @throws {RangeError} for an unknown instrument or face */
  setFace(id, face) {
    if (!isFace(face)) throw new RangeError(`Unknown face: ${JSON.stringify(face)}`);
    this._entry(id).face = face;
    this._events.emit({ type: 'face', id, face });
  }

  /** @param {InstrumentId} id @param {boolean} advanced @throws {RangeError} for an unknown instrument @throws {TypeError} for a non-boolean */
  setAdvanced(id, advanced) {
    const entry = this._entry(id);
    entry.advanced = requireBoolean(advanced, 'advanced');
    this._events.emit({ type: 'advanced', id, advanced });
  }

  /** @returns {UiSnapshot} */
  toJSON() {
    return { view: this._view, instruments: Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, { ...this._instruments[id] }])) };
  }

  _entry(id) {
    if (!isInstrumentId(id)) throw new RangeError(`Unknown instrument: ${JSON.stringify(id)}`);
    return this._instruments[id];
  }
}
