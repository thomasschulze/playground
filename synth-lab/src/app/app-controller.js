// Application logic that is neither audio nor DOM: transport and tempo, the song, the master volume, what the screen shows,
// persistence and the one stream of events the views listen to. It does NOT own an instrument's workflows (that is the Track:
// views call `controller.track(id)`), nor the wiring of instruments to audio channels (the ChannelBinding). It is the only
// listener of the Player: the clock's position and failures come out of here as `position` and `error` events.
// All collaborators are injected, so it is unit-tested with fakes.

import { createEmitter } from '../shared/emitter.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { isView } from './views.js';

const AUDITION_SECONDS = 0.25;
const AUDITION_VELOCITY = 0.8;

/**
 * Where the music is: the step and bar counted from the start of playback, and the place in the song form.
 * @typedef {object} Playhead
 * @property {number} step  0..15 within the bar
 * @property {number} bar   counted from the start of playback
 * @property {import('../domain/form.js').SongPosition} song
 */

/**
 * Events the controller publishes (see `subscribe`):
 *  - `{type: 'playing', playing}`        playback started or stopped
 *  - `{type: 'position', position}`      the playhead moved (`null`: playback stopped); from the audio clock, so a view should only
 *                                        mark it and redraw later
 *  - `{type: 'bpm', bpm}`                the tempo changed
 *  - `{type: 'key', key}`                the song's key changed
 *  - `{type: 'progression', progression}` the song's chord progression changed
 *  - `{type: 'intensity', intensity}`    the intensity changed
 *  - `{type: 'swing', swing}`            the swing changed
 *  - `{type: 'form', form}`              the song form changed
 *  - `{type: 'master', db}`              the master volume changed
 *  - `{type: 'view', view}`              another instrument, the song or the mixer was selected
 *  - `{type: 'face', id, face}`          an instrument's face changed
 *  - `{type: 'advanced', id, advanced}`  an instrument's advanced controls were switched
 *  - `{type: 'instrument', id, part}`    part of an instrument changed (see InstrumentPart in instrument.js), from anywhere
 *  - `{type: 'error', message}`          something failed (audio could not start, a source threw, a patch was bad): show it. The
 *                                        one path for every failure; a message that belongs to an instrument starts with its name
 * @typedef {{type: 'playing', playing: boolean} | {type: 'position', position: Playhead|null} | {type: 'bpm', bpm: number}
 *   | {type: 'key', key: import('../domain/theory.js').Key} | {type: 'progression', progression: number[]}
 *   | {type: 'intensity', intensity: number} | {type: 'swing', swing: number} | {type: 'form', form: import('../domain/form.js').Form}
 *   | {type: 'master', db: number} | {type: 'view', view: import('./views.js').ViewId} | {type: 'face', id: string, face: string}
 *   | {type: 'advanced', id: string, advanced: boolean}
 *   | {type: 'instrument', id: string, part: import('./instrument.js').InstrumentPart} | {type: 'error', message: string}} AppEvent
 */

/**
 * The part of the Player the controller uses.
 * @typedef {object} PlayerPort
 * @property {boolean} isPlaying
 * @property {boolean} isStarting
 * @property {() => Promise<void>} start
 * @property {() => void} stop
 * @property {(bpm: number) => void} setBpm
 * @property {(swing: number) => void} setSwing
 * @property {(listener: (event: import('../audio/player.js').PlayerEvent) => void) => () => void} subscribe
 */

export class AppController {
  /**
   * @param {object} deps
   * @param {PlayerPort} deps.player
   * @param {Record<import('../domain/instrument-definitions.js').InstrumentId, import('./track.js').Track>} deps.tracks  one per INSTRUMENT_IDS entry
   * @param {Record<import('../domain/instrument-definitions.js').InstrumentId, import('./ports.js').Channel>} deps.channels  the sound of each track (metered and auditioned here)
   * @param {import('./ports.js').Master} deps.master
   * @param {import('./channel-binding.js').ChannelBinding} deps.binding  applies instrument changes to the channels
   * @param {import('./session-state.js').SessionState} deps.state  tempo, song and master volume (the tracks read the same object)
   * @param {import('./ui-state.js').UiState} deps.ui  the selected view and each instrument's face and advanced switch
   * @param {{scheduleSave: (getSnapshot: () => import('./session-store.js').SessionSnapshot) => void}} deps.store
   * @param {() => Promise<unknown>} deps.ensureAudio  resumes audio from a user gesture; may reject
   */
  constructor({ player, tracks, channels, master, binding, state, ui, store, ensureAudio }) {
    this._player = player;
    this._tracks = tracks;
    this._channels = channels;
    this._master = master;
    this._binding = binding;
    this._state = state;
    this._ui = ui;
    this._store = store;
    this._ensureAudio = ensureAudio;
    this._toggling = false;
    this._events = createEmitter({ onListenerError: (error) => this._reportListenerError(error) });
    this._unsubscribe = [
      ...INSTRUMENT_IDS.map((id) => tracks[id].instrument.subscribe((part) => this._onInstrumentChange(id, part))),
      ui.subscribe((event) => this._onUiChange(event)),
      player.subscribe((event) => this._onPlayerEvent(event)),
    ];
    player.setBpm(state.bpm);
    player.setSwing(state.swing);
    master.setVolume(state.masterDb);
    binding.applyAll();
  }

  /**
   * Evaluates the Strudel text of every instrument that was saved in Strudel mode, so it sounds after a reload. Call it once
   * after construction. A failure is reported as an `error` event; the instrument stays silent until it is fixed.
   */
  async restore() {
    await Promise.all(INSTRUMENT_IDS.filter((id) => this._tracks[id].instrument.get('source') === 'strudel').map(async (id) => {
      const result = await this._tracks[id].evaluateCode();
      if (!result.ok) this.reportError(new Error(`${this._tracks[id].name}: ${result.error}`));
    }));
  }

  /** Stops listening to the Player, the instruments and the UI state. Call when the page goes away. */
  dispose() {
    this._unsubscribe.forEach((unsubscribe) => unsubscribe());
  }

  /** @param {(event: AppEvent) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._events.subscribe(listener);
  }

  get bpm() { return this._state.bpm; }
  get key() { return this._state.key; }
  get progression() { return this._state.progression; }
  get intensity() { return this._state.intensity; }
  get swing() { return this._state.swing; }
  get form() { return this._state.form; }
  get masterDb() { return this._state.masterDb; }
  get view() { return this._ui.view; }
  get isPlaying() { return this._player.isPlaying; }

  /** What the screen shows besides the music: each instrument's face and advanced switch (change it through its setters). */
  get ui() { return this._ui; }

  /** The Track of instrument `id`: its model and its workflows. @param {string} id @throws {RangeError} for an unknown instrument */
  track(id) {
    const track = this._tracks[id];
    if (!track) throw new RangeError(`Unknown instrument: ${id}`);
    return track;
  }

  /** The complete state of instrument `id` (a read-only snapshot; its pattern is a live read-only view). @param {string} id */
  instrumentState(id) { return this.track(id).state; }

  /** Where in the song form playback is at `bar` (null once a non-looping song has ended). @param {number} bar */
  positionAt(bar) { return this._state.positionAt(bar); }

  /** Current meter levels, 0..1, for the instruments and the master. @returns {Record<string, number>} */
  levels() {
    return { ...Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, this._channels[id].level()])), master: this._master.level() };
  }

  /** The complete state to persist. @returns {import('./session-store.js').SessionSnapshot} */
  snapshot() {
    const s = this._state;
    return {
      bpm: s.bpm, key: s.key, progression: s.progression, intensity: s.intensity, swing: s.swing, form: s.form, masterDb: s.masterDb,
      ui: this._ui.toJSON(),
      instruments: /** @type {any} */ (Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, this._tracks[id].state]))),
    };
  }

  // ---- transport

  /** Starts or stops playback. A click while a start is still waiting for audio is ignored; a failed start is reported as an `error` event. */
  async togglePlay() {
    if (this._toggling) return;
    this._toggling = true;
    try {
      if (this._player.isPlaying) {
        this._player.stop();
      } else {
        for (const id of INSTRUMENT_IDS) this._tracks[id].reset();
        await this._player.start();
      }
    } catch (error) {
      this.reportError(error);
    } finally {
      this._toggling = false;
    }
    this._publishPlaying();
  }

  /** Stops playback (also cancels a start that is still waiting for audio). Idempotent: does nothing, and says nothing, when already stopped. */
  stop() {
    if (!this._player.isPlaying && !this._player.isStarting) return;
    this._player.stop();
    this._publishPlaying();
  }

  /** Changes the tempo (clamped to MIN_BPM..MAX_BPM) and re-derives every tempo-synced effect time. @param {number} bpm @throws {TypeError} for a non-number */
  setBpm(bpm) {
    this._state.setBpm(bpm);
    this._player.setBpm(this._state.bpm);
    this._binding.applyTempo();
    this._persist();
    this._events.emit({ type: 'bpm', bpm: this._state.bpm });
  }

  /** @param {number} swing 0..0.5 (clamped) @throws {TypeError} for a non-number */
  setSwing(swing) {
    this._state.setSwing(swing);
    this._player.setSwing(this._state.swing);
    this._persist();
    this._events.emit({ type: 'swing', swing: this._state.swing });
  }

  /** @param {number} db MIN_VOLUME_DB..MAX_VOLUME_DB (clamped) @throws {TypeError} for a non-number */
  setMasterVolume(db) {
    this._state.setMasterDb(db);
    this._master.setVolume(this._state.masterDb);
    this._persist();
    this._events.emit({ type: 'master', db: this._state.masterDb });
  }

  // ---- the song

  /** Changes the song's key; the instruments that follow it get new music in it. @param {Partial<import('../domain/theory.js').Key>} key @throws {RangeError} for a root or scale that does not exist */
  setKey(key) {
    this._state.setKey(key);
    this._eachTrack((track) => track.onSongHarmonyChanged());
    this._persist();
    this._events.emit({ type: 'key', key: this._state.key });
  }

  /** Changes the song's chord progression (1..8 bars); the instruments that follow it get patterns of that many bars. @param {number[]} progression */
  setProgression(progression) {
    this._state.setProgression(progression);
    this._eachTrack((track) => track.onSongHarmonyChanged());
    this._persist();
    this._events.emit({ type: 'progression', progression: this._state.progression });
  }

  /** @param {number} intensity 0..1 (clamped): instruments whose threshold is above it fall silent @throws {TypeError} for a non-number */
  setIntensity(intensity) {
    this._state.setIntensity(intensity);
    this._persist();
    this._events.emit({ type: 'intensity', intensity: this._state.intensity });
  }

  /** @param {import('../domain/form.js').Form} form */
  setForm(form) {
    this._state.setForm(form);
    this._persist();
    this._events.emit({ type: 'form', form: this._state.form });
  }

  // ---- what the screen shows

  /** @param {import('./views.js').ViewId} view an instrument id, SONG_VIEW or MIXER_VIEW @throws {RangeError} for anything else */
  selectView(view) {
    if (!isView(view)) throw new RangeError(`Unknown view: ${JSON.stringify(view)}`);
    this._ui.setView(view);
  }

  // ---- sound

  /** Plays one note briefly through the instrument so the user can hear a step being edited. */
  async auditionNote(id, note) {
    const channel = this._channels[this.track(id).id];
    try {
      await this._ensureAudio();
      channel.playNote({ note, durationSeconds: AUDITION_SECONDS, velocity: AUDITION_VELOCITY, accent: 0, glideFromPrevious: false });
    } catch (error) {
      this.reportError(error);
    }
  }

  /** Loads parsed patch JSON into instrument `id`; a file that is not a patch is reported as an `error` event. */
  loadPatch(id, data) {
    const track = this.track(id);
    try {
      track.loadPatch(data);
    } catch (error) {
      this.reportError(new Error(`${track.name}: ${error.message}`));
    }
  }

  // ---- internals

  _eachTrack(work) {
    for (const id of INSTRUMENT_IDS) work(this._tracks[id]);
  }

  _onInstrumentChange(id, part) {
    this._persist();
    this._events.emit({ type: 'instrument', id, part });
  }

  _onUiChange(event) {
    this._persist();
    this._events.emit(event);
  }

  _onPlayerEvent(event) {
    if (event.type === 'error') {
      this.reportError(new Error(`${this.track(event.laneId).name}: ${event.error.message}`));
      return;
    }
    const song = this._state.positionAt(event.bar);
    if (song === null) {
      this.stop(); // a song that does not loop has reached its end
      return;
    }
    this._events.emit({ type: 'position', position: { step: event.step, bar: event.bar, song } });
  }

  _publishPlaying() {
    const playing = this._player.isPlaying;
    this._events.emit({ type: 'playing', playing });
    if (!playing) this._events.emit({ type: 'position', position: null });
  }

  /** Publishes a failure as an `error` event (the one path every failure takes). @param {Error|unknown} error */
  reportError(error) {
    this._events.emit({ type: 'error', message: error?.message ?? String(error) });
  }

  /** A view's listener threw: tell the user once, and never let it reach the publisher. A failing error listener is only logged. */
  _reportListenerError(error) {
    if (this._reporting) {
      console.error('Listener failed:', error);
      return;
    }
    this._reporting = true;
    try {
      this.reportError(error);
    } finally {
      this._reporting = false;
    }
  }

  _persist() {
    this._store.scheduleSave(() => this.snapshot());
  }
}
