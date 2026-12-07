// Transport-driven player: every step (1/16 of a cycle) it asks each enabled NoteSource for the events that start
// in that slice and hands them to the sound engine. A cycle is one 4/4 bar, so the slice for tick n is [n/16, (n+1)/16).

import { STEPS_PER_CYCLE, CYCLE_BEATS, cycleSeconds, clampBpm } from '../domain/timing.js';

const MIN_NOTE_SECONDS = 0.02;

/**
 * Tone.js notation for one step. "Nn" means 1/N of a whole note, and a cycle is exactly one whole note
 * (CYCLE_BEATS = 4 quarter notes), so one step is `${STEPS_PER_CYCLE}n`. tests/domain.test.js guards the assumption.
 */
export const STEP_NOTATION = `${(STEPS_PER_CYCLE * 4) / CYCLE_BEATS}n`;

/**
 * Converts the events of one tick into notes the sound engine can play.
 * @param {import('../domain/note-event.js').NoteEvent[]} events
 * @param {{tickTime: number, tickStartCycle: number, bpm: number, gate: number}} context
 *   `tickTime` AudioContext seconds of the tick, `gate` fraction of an event's length the note is held
 * @returns {import('./sound-engine.js').PlayableNote[]}
 */
export function toPlayableNotes(events, { tickTime, tickStartCycle, bpm, gate }) {
  const bar = cycleSeconds(bpm);
  return events.map((event) => ({
    note: event.note,
    time: tickTime + Math.max(0, event.start - tickStartCycle) * bar,
    duration: Math.max(MIN_NOTE_SECONDS, event.lengthCycles * bar * gate),
    velocity: event.velocity,
  }));
}

export class Player {
  /**
   * @param {typeof import('tone')} Tone
   * @param {import('./sound-engine.js').SoundEngine} engine
   * @param {object} [options]
   * @param {number} [options.gate=0.95]  fraction of each event's length that its note is held (the rest is release)
   * @param {(position: {step: number, bar: number}) => void} [options.onStep]
   *   called near the time each step sounds, for display only: it must not change the music
   * @param {(sourceId: string, error: Error) => void} [options.onSourceError]  a source threw while being queried
   * @param {(error: Error) => void} [options.onEngineError]  the sound engine threw while playing a note
   *
   * Both error callbacks report a failure ONCE and stay quiet while it keeps happening; they fire again after
   * the source (or engine) has worked for a tick and then fails anew. A failing tick never stops the transport.
   */
  constructor(Tone, engine, { gate = 0.95, onStep = () => {}, onSourceError = () => {}, onEngineError = () => {} } = {}) {
    this._Tone = Tone;
    this._engine = engine;
    this._gate = gate;
    this._onStep = onStep;
    this._onSourceError = onSourceError;
    this._onEngineError = onEngineError;
    this._engineFailing = false;
    this._sources = new Map();
    this._tick = 0;
    this._eventId = null;
    this._playing = false;
    this._starting = false;
    this._disposed = false;
    this._bpm = 120;
  }

  get isPlaying() { return this._playing; }
  get bpm() { return this._bpm; }

  /**
   * @param {string} id unique name of the source
   * @param {import('../domain/note-event.js').NoteSource} source
   * @param {boolean} [enabled=true] whether the source is heard from the start
   * @throws {RangeError} when `id` is already registered
   */
  addSource(id, source, enabled = true) {
    if (this._sources.has(id)) throw new RangeError(`Source already registered: ${id}`);
    this._sources.set(id, { source, enabled, failing: false });
  }

  /** @throws {RangeError} for an unknown id */
  setSourceEnabled(id, enabled) {
    this._entry(id).enabled = Boolean(enabled);
  }

  /** @throws {RangeError} for an unknown id */
  isSourceEnabled(id) {
    return this._entry(id).enabled;
  }

  /** Takes effect immediately, also while playing. Out-of-range tempos are clamped. @throws {TypeError} for non-numbers */
  setBpm(bpm) {
    this._bpm = clampBpm(bpm);
    this._Tone.getTransport().bpm.value = this._bpm;
  }

  /**
   * Starts playback from the beginning. Must be called from a user gesture the first time (browsers keep audio
   * suspended until then). Does nothing while already playing or while an earlier `start()` is still waiting for audio.
   * @throws whatever `Tone.start()` rejects with (e.g. the audio context could not be resumed); the player stays stopped
   */
  async start() {
    if (this._playing || this._starting || this._disposed) return;
    this._starting = true;
    try {
      await this._Tone.start();
    } finally {
      this._starting = false;
    }
    if (this._disposed) return;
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

  stop() {
    if (!this._playing) return;
    const transport = this._Tone.getTransport();
    transport.stop();
    transport.clear(this._eventId);
    this._eventId = null;
    this._playing = false;
    this._engine.releaseAll();
  }

  _entry(id) {
    const entry = this._sources.get(id);
    if (!entry) throw new RangeError(`Unknown source: ${id}`);
    return entry;
  }

  _onTick(time) {
    const tick = this._tick++;
    const tickStartCycle = tick / STEPS_PER_CYCLE;
    const tickEndCycle = (tick + 1) / STEPS_PER_CYCLE;
    for (const [id, entry] of this._sources) {
      if (!entry.enabled) continue;
      let notes;
      try {
        const events = entry.source.eventsBetween(tickStartCycle, tickEndCycle);
        notes = toPlayableNotes(events, { tickTime: time, tickStartCycle, bpm: this._bpm, gate: this._gate });
        entry.failing = false;
      } catch (error) {
        if (!entry.failing) this._onSourceError(id, error);
        entry.failing = true;
        continue;
      }
      try {
        for (const note of notes) this._engine.playNote(note);
        if (notes.length > 0) this._engineFailing = false;
      } catch (error) {
        if (!this._engineFailing) this._onEngineError(error);
        this._engineFailing = true;
      }
    }
    const step = tick % STEPS_PER_CYCLE;
    const bar = Math.floor(tick / STEPS_PER_CYCLE);
    this._Tone.getDraw().schedule(() => { if (this._playing) this._onStep({ step, bar }); }, time);
  }
}
