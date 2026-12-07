// Transport-driven player: every step (1/16 of a cycle) it asks each lane's NoteSource for the events that start in that slice
// and hands them to that lane's sound engine. A cycle is one 4/4 bar, so the slice for tick n is [n/16, (n+1)/16).
//
// The player is the only owner of the audio clock. Everything that wants to react to it does so through here:
//  - a lane's `onBar(bar)` runs at the start of every bar BEFORE the lane's source is asked, and is the one place where the
//    music may change by itself (variation, evolve); sources are pure queries;
//  - `subscribe` publishes what the display and the user need to know (the position, failures); a listener that throws is
//    isolated by the emitter and can never drop a note.

import { STEPS_PER_CYCLE, CYCLE_BEATS, cycleSeconds, clampBpm } from '../domain/timing.js';
import { MAX_SWING } from '../domain/song.js';
import { createEmitter } from '../shared/emitter.js';

const MIN_NOTE_SECONDS = 0.02;

/**
 * Tone.js notation for one step. "Nn" means 1/N of a whole note, and a cycle is exactly one whole note
 * (CYCLE_BEATS = 4 quarter notes), so one step is `${STEPS_PER_CYCLE}n`. tests/domain.test.js guards the assumption.
 */
export const STEP_NOTATION = `${(STEPS_PER_CYCLE * 4) / CYCLE_BEATS}n`;

/**
 * Converts the events of one tick into notes the sound engine can play.
 * @param {import('../domain/note-event.js').NoteEvent[]} events
 * @param {{tickTimeSeconds: number, tickStartCycle: number, bpm: number, gateFraction: number, swing?: number}} context
 *   `tickTimeSeconds` AudioContext seconds of the tick, `gateFraction` fraction of an event's length the note is held, `swing`
 *   how far (as a fraction of a step) every second sixteenth of a bar is delayed
 * @returns {import('../domain/note-event.js').PlayableNote[]}
 */
export function toPlayableNotes(events, { tickTimeSeconds, tickStartCycle, bpm, gateFraction, swing = 0 }) {
  const bar = cycleSeconds(bpm);
  const stepSeconds = bar / STEPS_PER_CYCLE;
  return events.map((event) => ({
    note: event.note,
    startTimeSeconds: tickTimeSeconds + Math.max(0, event.startCycle - tickStartCycle) * bar
      + (Math.round(event.startCycle * STEPS_PER_CYCLE) % 2 === 1 ? swing * stepSeconds : 0),
    durationSeconds: Math.max(MIN_NOTE_SECONDS, event.lengthCycles * bar * gateFraction),
    velocity: event.velocity,
    accent: event.accent,
    glideFromPrevious: event.glideFromPrevious,
  }));
}

/**
 * One voice of the arrangement: what to play, what plays it, and what to do at the start of each bar.
 * @typedef {object} LaneSpec
 * @property {import('../domain/note-event.js').NoteSource} source
 * @property {import('../app/ports.js').SoundEngine} engine
 * @property {(bar: number) => void} [onBar]  called at the start of every bar (counted from the start of playback) before `source` is asked
 */

/**
 * What the player publishes.
 *  - `{type: 'position', step, bar}`: near the time that step sounds (display only: it must not change the music)
 *  - `{type: 'error', laneId, stage, error}`: a lane failed in `stage` 'bar' (its onBar), 'source' (its source) or 'engine'
 *    (its sound engine). A failure is reported ONCE per lane and stage and stays quiet while it keeps happening; it is
 *    reported again after that stage has worked and then fails anew. A failing tick never stops the transport.
 * @typedef {{type: 'position', step: number, bar: number} | {type: 'error', laneId: string, stage: 'bar'|'source'|'engine', error: Error}} PlayerEvent
 */

class Lane {
  /** @param {LaneSpec} spec */
  constructor({ source, engine, onBar = () => {} }) {
    this.source = source;
    this.engine = engine;
    this.onBar = onBar;
    /** stages that failed on their last attempt */
    this.failing = new Set();
  }
}

export class Player {
  /**
   * @param {typeof import('tone')} Tone
   * @param {{gateFraction?: number}} [options]  `gateFraction`: fraction of each event's length that its gate is held (the rest is release)
   */
  constructor(Tone, { gateFraction = 0.95 } = {}) {
    this._Tone = Tone;
    this._gateFraction = gateFraction;
    this._events = createEmitter();
    /** @type {Map<string, Lane>} */
    this._lanes = new Map();
    this._tick = 0;
    this._eventId = null;
    this._playing = false;
    this._starting = false;
    this._stopRequested = false;
    this._disposed = false;
    this._bpm = 120;
    this._swing = 0;
  }

  get isPlaying() { return this._playing; }
  /** True while `start()` is waiting for the audio to be allowed. */
  get isStarting() { return this._starting; }
  get bpm() { return this._bpm; }

  /** @param {(event: PlayerEvent) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._events.subscribe(listener);
  }

  /**
   * @param {string} id unique name of the lane
   * @param {LaneSpec} lane
   * @throws {RangeError} when `id` is already registered
   */
  addLane(id, lane) {
    if (this._lanes.has(id)) throw new RangeError(`Lane already registered: ${id}`);
    this._lanes.set(id, new Lane(lane));
  }

  /** Swing: every second sixteenth is delayed by this fraction of a step (0..MAX_SWING). Takes effect immediately. @throws {TypeError} for a non-number */
  setSwing(swing) {
    if (!Number.isFinite(swing)) throw new TypeError(`swing must be a finite number, got ${swing}`);
    this._swing = Math.min(MAX_SWING, Math.max(0, swing));
  }

  /** Takes effect immediately, also while playing. Out-of-range tempos are clamped. @throws {TypeError} for non-numbers */
  setBpm(bpm) {
    this._bpm = clampBpm(bpm);
    this._Tone.getTransport().bpm.value = this._bpm;
  }

  /**
   * Starts playback from the beginning. Must be called from a user gesture the first time (browsers keep audio
   * suspended until then). Does nothing while already playing or while an earlier `start()` is still waiting for audio.
   * A `stop()` (or `dispose()`) that arrives while the start is waiting wins: playback does not begin.
   * @throws whatever `Tone.start()` rejects with (e.g. the audio context could not be resumed); the player stays stopped
   */
  async start() {
    if (this._playing || this._starting || this._disposed) return;
    this._starting = true;
    this._stopRequested = false;
    try {
      await this._Tone.start();
    } finally {
      this._starting = false;
    }
    const cancelled = this._stopRequested || this._disposed;
    this._stopRequested = false;
    if (cancelled) return;
    const transport = this._Tone.getTransport();
    transport.bpm.value = this._bpm;
    this._tick = 0;
    this._eventId = transport.scheduleRepeat((time) => this._onTick(time), STEP_NOTATION);
    transport.start();
    this._playing = true;
  }

  /** Stops playback and releases the transport event. The player cannot be started again afterwards. */
  dispose() {
    this._disposed = true;
    this.stop();
  }

  /** Stops playback; while a start is still waiting for audio it cancels that start. Does nothing when already stopped. */
  stop() {
    if (this._starting) this._stopRequested = true;
    if (!this._playing) return;
    const transport = this._Tone.getTransport();
    transport.stop();
    transport.clear(this._eventId);
    this._eventId = null;
    this._playing = false;
    for (const { engine } of this._lanes.values()) engine.releaseAll();
  }

  /** Runs `work` for `stage` of `lane`; a failure is reported once and the stage counts as failing until it works again. @returns {boolean} did it work? */
  _attempt(id, lane, stage, work) {
    try {
      work();
      lane.failing.delete(stage);
      return true;
    } catch (error) {
      if (!lane.failing.has(stage)) this._events.emit({ type: 'error', laneId: id, stage, error });
      lane.failing.add(stage);
      return false;
    }
  }

  _onTick(time) {
    const tick = this._tick++;
    const step = tick % STEPS_PER_CYCLE;
    const bar = Math.floor(tick / STEPS_PER_CYCLE);
    const tickStartCycle = tick / STEPS_PER_CYCLE;
    const tickEndCycle = (tick + 1) / STEPS_PER_CYCLE;
    for (const [id, lane] of this._lanes) {
      if (step === 0) this._attempt(id, lane, 'bar', () => lane.onBar(bar));
      /** @type {import('../domain/note-event.js').PlayableNote[]} */
      let notes = [];
      const queried = this._attempt(id, lane, 'source', () => {
        notes = toPlayableNotes(lane.source.eventsBetween(tickStartCycle, tickEndCycle),
          { tickTimeSeconds: time, tickStartCycle, bpm: this._bpm, gateFraction: this._gateFraction, swing: this._swing });
      });
      if (!queried) continue;
      // a tick without notes says nothing about the engine, so it neither reports nor clears an engine failure
      if (notes.length > 0) this._attempt(id, lane, 'engine', () => { for (const note of notes) lane.engine.playNote(note); });
    }
    this._Tone.getDraw().schedule(() => { if (this._playing) this._events.emit({ type: 'position', step, bar }); }, time);
  }
}
