// Transport-driven player: every step (1/16 of a cycle) it asks each track's NoteSource for the events that start
// in that slice and hands them to that track's sound engine. A cycle is one 4/4 bar, so the slice for tick n is [n/16, (n+1)/16).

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
 * @param {{tickTime: number, tickStartCycle: number, bpm: number, gate: number, swing?: number}} context
 *   `tickTime` AudioContext seconds of the tick, `gate` fraction of an event's length the note is held, `swing` how far
 *   (as a fraction of a step) every second sixteenth of a bar is delayed
 * @returns {import('./sound-engine.js').PlayableNote[]}
 */
export function toPlayableNotes(events, { tickTime, tickStartCycle, bpm, gate, swing = 0 }) {
  const bar = cycleSeconds(bpm);
  const stepSeconds = bar / STEPS_PER_CYCLE;
  return events.map((event) => ({
    note: event.note,
    time: tickTime + Math.max(0, event.start - tickStartCycle) * bar + (Math.round(event.start * STEPS_PER_CYCLE) % 2 === 1 ? swing * stepSeconds : 0),
    duration: Math.max(MIN_NOTE_SECONDS, event.lengthCycles * bar * gate),
    velocity: event.velocity,
    accent: event.accent,
    slide: event.slide,
  }));
}

export class Player {
  /**
   * @param {typeof import('tone')} Tone
   * @param {object} [options]
   * @param {number} [options.gate=0.95]  fraction of each event's length that its gate is held (the rest is release)
   * @param {(position: {step: number, bar: number}) => void} [options.onStep]
   *   called near the time each step sounds, for display only: it must not change the music
   * @param {(trackId: string, error: Error) => void} [options.onSourceError]  a track's source threw while being queried
   * @param {(trackId: string, error: Error) => void} [options.onEngineError]  a track's sound engine threw while playing a note
   *
   * Both error callbacks report a failure ONCE per track and stay quiet while it keeps happening; they fire again after
   * the source (or engine) has worked for a tick and then fails anew. A failing tick never stops the transport.
   */
  constructor(Tone, { gate = 0.95, onStep = () => {}, onSourceError = () => {}, onEngineError = () => {} } = {}) {
    this._Tone = Tone;
    this._gate = gate;
    this._onStep = onStep;
    this._onSourceError = onSourceError;
    this._onEngineError = onEngineError;
    this._tracks = new Map();
    this._tick = 0;
    this._eventId = null;
    this._playing = false;
    this._starting = false;
    this._disposed = false;
    this._bpm = 120;
    this._swing = 0;
  }

  get isPlaying() { return this._playing; }
  get bpm() { return this._bpm; }

  /**
   * @param {string} id unique name of the track
   * @param {import('../domain/note-event.js').NoteSource} source
   * @param {import('./sound-engine.js').SoundEngine} engine  plays what the source produces
   * @throws {RangeError} when `id` is already registered
   */
  addTrack(id, source, engine) {
    if (this._tracks.has(id)) throw new RangeError(`Track already registered: ${id}`);
    this._tracks.set(id, { source, engine, sourceFailing: false, engineFailing: false });
  }

  /** Swing: every second sixteenth is delayed by this fraction of a step. Takes effect immediately. @param {number} swing 0..1 @throws {TypeError} for a non-number */
  setSwing(swing) {
    if (!Number.isFinite(swing)) throw new TypeError(`swing must be a finite number, got ${swing}`);
    this._swing = Math.min(1, Math.max(0, swing));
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
    for (const { engine } of this._tracks.values()) engine.releaseAll();
  }

  _onTick(time) {
    const tick = this._tick++;
    const tickStartCycle = tick / STEPS_PER_CYCLE;
    const tickEndCycle = (tick + 1) / STEPS_PER_CYCLE;
    for (const [id, track] of this._tracks) {
      let notes;
      try {
        const events = track.source.eventsBetween(tickStartCycle, tickEndCycle);
        notes = toPlayableNotes(events, { tickTime: time, tickStartCycle, bpm: this._bpm, gate: this._gate, swing: this._swing });
        track.sourceFailing = false;
      } catch (error) {
        if (!track.sourceFailing) this._onSourceError(id, error);
        track.sourceFailing = true;
        continue;
      }
      try {
        for (const note of notes) track.engine.playNote(note);
        if (notes.length > 0) track.engineFailing = false;
      } catch (error) {
        if (!track.engineFailing) this._onEngineError(id, error);
        track.engineFailing = true;
      }
    }
    const step = tick % STEPS_PER_CYCLE;
    const bar = Math.floor(tick / STEPS_PER_CYCLE);
    this._Tone.getDraw().schedule(() => { if (this._playing) this._onStep({ step, bar }); }, time);
  }
}
