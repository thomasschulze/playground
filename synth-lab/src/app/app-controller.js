// Application logic that is neither audio nor DOM: transport and tempo, the song, the master volume, persistence and the one
// stream of events the views listen to. It does NOT own an instrument's workflows (that is the Track: views call
// `controller.track(id)`), what the screen shows (UiState: views call `controller.ui`), nor the wiring of instruments to audio
// channels (the ChannelBinding). It is the only listener of the Player: the end of a bar stops a finished song, the display
// steps come out of here as `playhead` events and failures as `error` events.
// It owns no state: tempo, song and master volume are the SessionState's (this class is the one that changes it, announces it and
// saves it). All collaborators are injected, so it is unit-tested with fakes; its audio-facing ones are the types in ports.js.

import { createEmitter } from '../shared/emitter.js';
import { INSTRUMENT_IDS, isInstrumentId } from '../domain/instrument-definitions.js';
import { PatchFormatError } from '../domain/patch.js';
import { STRUDEL_SOURCE } from '../domain/instrument-state.js';

const AUDITION_SECONDS = 0.25;
const AUDITION_VELOCITY = 0.8;

/** @typedef {import('../domain/instrument-definitions.js').InstrumentId} InstrumentId */

/** What a meter can show: an instrument or the master. @typedef {InstrumentId|'master'} MeterId */

/**
 * Where the music is, for display: the step and bar counted from the start of playback, and the place in the song form.
 * @typedef {object} Playhead
 * @property {number} step  0..15 within the bar
 * @property {number} bar   counted from the start of playback
 * @property {import('../domain/form.js').SongPosition} song
 */

/**
 * Events the controller publishes (see `subscribe`):
 *  - `{type: 'playing', playing}`        playback started or stopped
 *  - `{type: 'playhead', playhead}`      the playhead moved (`null`: playback stopped); display only, and it comes from the audio
 *                                        clock, so a view should only mark it and redraw later
 *  - `{type: 'bpm', bpm}`                the tempo changed
 *  - `{type: 'key', key}`                the song's key changed
 *  - `{type: 'progression', progression}` the song's chord progression changed
 *  - `{type: 'intensity', intensity}`    the intensity changed
 *  - `{type: 'swing', swing}`            the swing changed
 *  - `{type: 'form', form}`              the song form changed
 *  - `{type: 'master', volumeDb}`        the master volume changed
 *  - `{type: 'view', view}`              another instrument, the song or the mixer was selected (`ui.setView`)
 *  - `{type: 'face', id, face}`          an instrument's face changed (`ui.setFace`)
 *  - `{type: 'advanced', id, advanced}`  an instrument's advanced controls were switched (`ui.setAdvanced`)
 *  - `{type: 'instrument', id, part}`    part of an instrument changed (see InstrumentPart in instrument.js), from anywhere
 *  - `{type: 'error', message}`          something failed (audio could not start, a source threw, a patch was bad): show it. The
 *                                        one path for every failure; a message that belongs to an instrument starts with its name
 * @typedef {{type: 'playing', playing: boolean} | {type: 'playhead', playhead: Playhead|null} | {type: 'bpm', bpm: number}
 *   | {type: 'key', key: import('../domain/theory.js').Key} | {type: 'progression', progression: number[]}
 *   | {type: 'intensity', intensity: number} | {type: 'swing', swing: number} | {type: 'form', form: import('../domain/form.js').Form}
 *   | {type: 'master', volumeDb: number} | import('./ui-state.js').UiEvent
 *   | {type: 'instrument', id: InstrumentId, part: import('./instrument.js').InstrumentPart} | {type: 'error', message: string}} AppEvent
 */

export class AppController {
  /**
   * @param {object} deps
   * @param {import('./ports.js').PlayerPort} deps.player
   * @param {Record<InstrumentId, import('./track.js').Track>} deps.tracks  one per INSTRUMENT_IDS entry
   * @param {Record<InstrumentId, import('./ports.js').Channel>} deps.channels  the sound of each track (metered and auditioned here)
   * @param {import('./ports.js').Master} deps.master
   * @param {import('./channel-binding.js').ChannelBinding} deps.binding  applies instrument changes to the channels
   * @param {import('./session-state.js').SessionState} deps.session  tempo, song and master volume (the tracks read the same object)
   * @param {import('./ui-state.js').UiState} deps.ui  the selected view and each instrument's face and advanced switch
   * @param {{scheduleSave: (getSnapshot: () => import('./session-store.js').SessionSnapshot) => void}} deps.store
   * @param {() => Promise<unknown>} deps.ensureAudio  resumes audio from a user gesture; may reject
   */
  constructor({ player, tracks, channels, master, binding, session, ui, store, ensureAudio }) {
    this._player = player;
    this._tracks = tracks;
    this._channels = channels;
    this._master = master;
    this._binding = binding;
    this._session = session;
    this._ui = ui;
    this._store = store;
    this._ensureAudio = ensureAudio;
    this._toggling = false;
    this._events = createEmitter({ onListenerError: (error) => this._reportListenerError(error) });
    this._unsubscribe = [
      ...INSTRUMENT_IDS.map((id) => tracks[id].subscribe((part) => this._onInstrumentChange(id, part))),
      ui.subscribe((event) => this._onUiChange(event)),
      player.subscribe((event) => this._onPlayerEvent(event)),
    ];
  }

  /**
   * Evaluates the Strudel text of every instrument that was saved in Strudel mode, so it sounds after a reload. Call it once
   * after construction. A failure is reported as an `error` event; the instrument stays silent until it is fixed.
   */
  async restore() {
    await Promise.all(INSTRUMENT_IDS.filter((id) => this._tracks[id].get('source') === STRUDEL_SOURCE).map(async (id) => {
      const track = this._tracks[id];
      // `evaluateCode` reports bad code as `{ok: false}`; the catch is for anything unexpected, so no instrument's failure can
      // reject `restore` or stop the others from being restored.
      const result = await track.evaluateCode().catch((error) => ({ ok: false, error: error?.message ?? String(error) }));
      if (!result.ok) this.reportError(new Error(`${track.name}: ${result.error}`));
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

  get bpm() { return this._session.bpm; }
  get key() { return this._session.key; }
  get progression() { return this._session.progression; }
  get intensity() { return this._session.intensity; }
  get swing() { return this._session.swing; }
  get form() { return this._session.form; }
  get masterVolumeDb() { return this._session.masterVolumeDb; }
  get isPlaying() { return this._player.isPlaying; }

  /** What the screen shows besides the music: the selected view and each instrument's face and advanced switch (`ui.view`, `ui.setView`, `ui.setFace`, ...). */
  get ui() { return this._ui; }

  /** The Track of instrument `id`: its state and all its workflows. @param {InstrumentId} id @throws {RangeError} for an unknown instrument */
  track(id) {
    const track = isInstrumentId(id) ? this._tracks[id] : undefined;
    if (!track) throw new RangeError(`Unknown instrument: ${id}`);
    return track;
  }

  /** Current meter levels, 0..1, for the instruments and the master. @returns {Record<MeterId, number>} */
  levels() {
    return { ...Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, this._channels[id].level()])), master: this._master.level() };
  }

  /** The complete state to persist. @returns {import('./session-store.js').SessionSnapshot} */
  snapshot() {
    return {
      ...this._session.toJSON(),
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

  /** Changes the tempo (clamped to BPM_DEF's range) and re-derives every tempo-synced effect time. @param {number} bpm @throws {TypeError} for a non-number */
  setBpm(bpm) {
    this._session.setBpm(bpm);
    this._player.setBpm(this._session.bpm);
    this._binding.applyTempo();
    this._persist();
    this._events.emit({ type: 'bpm', bpm: this._session.bpm });
  }

  /** @param {number} swing 0..0.5 (clamped) @throws {TypeError} for a non-number */
  setSwing(swing) {
    this._session.setSwing(swing);
    this._player.setSwing(this._session.swing);
    this._persist();
    this._events.emit({ type: 'swing', swing: this._session.swing });
  }

  /** @param {number} db MASTER_VOLUME_DEF's range (clamped) @throws {TypeError} for a non-number */
  setMasterVolumeDb(db) {
    this._session.setMasterVolumeDb(db);
    this._master.setVolume(this._session.masterVolumeDb);
    this._persist();
    this._events.emit({ type: 'master', volumeDb: this._session.masterVolumeDb });
  }

  // ---- the song

  /** Changes the song's key; the instruments that follow it get new music in it. @param {Partial<import('../domain/theory.js').Key>} key @throws {RangeError} for a root or scale that does not exist */
  setKey(key) {
    this._session.setKey(key);
    this._eachTrack((track) => track.onSongHarmonyChanged());
    this._persist();
    this._events.emit({ type: 'key', key: this._session.key });
  }

  /** Changes the song's chord progression (1..8 bars); the instruments that follow it get patterns of that many bars. @param {number[]} progression */
  setProgression(progression) {
    this._session.setProgression(progression);
    this._eachTrack((track) => track.onSongHarmonyChanged());
    this._persist();
    this._events.emit({ type: 'progression', progression: this._session.progression });
  }

  /** @param {number} intensity 0..1 (clamped): instruments whose threshold is above it fall silent @throws {TypeError} for a non-number */
  setIntensity(intensity) {
    this._session.setIntensity(intensity);
    this._persist();
    this._events.emit({ type: 'intensity', intensity: this._session.intensity });
  }

  /** @param {import('../domain/form.js').Form} form */
  setForm(form) {
    this._session.setForm(form);
    this._persist();
    this._events.emit({ type: 'form', form: this._session.form });
  }

  // ---- sound

  /** Plays one note briefly through the instrument so the user can hear a step being edited. */
  async auditionNote(id, note) {
    this.track(id); // validates the id
    const channel = this._channels[id];
    try {
      await this._ensureAudio();
      channel.playNote({ note, durationSeconds: AUDITION_SECONDS, velocity: AUDITION_VELOCITY, accent: 0, glideFromPrevious: false });
    } catch (error) {
      this.reportError(error);
    }
  }

  /** Loads parsed patch JSON into instrument `id`; a file that is not a patch is reported as an `error` event (anything else is a bug and propagates). */
  loadPatch(id, data) {
    const track = this.track(id);
    try {
      track.loadPatch(data);
    } catch (error) {
      if (!(error instanceof PatchFormatError)) throw error;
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

  /** @param {import('./ports.js').PlayerEvent} event */
  _onPlayerEvent(event) {
    if (event.type === 'error') {
      this.reportError(new Error(`${this.track(event.laneId).name}: ${event.error.message}`));
    } else if (event.type === 'bar') {
      // Driven by the audio clock itself (not by the display), so a song that does not loop ends even in a hidden tab.
      if (this._session.songPositionAt(event.bar) === null) this.stop();
    } else {
      const song = this._session.songPositionAt(event.bar);
      if (song !== null) this._events.emit({ type: 'playhead', playhead: { step: event.step, bar: event.bar, song } });
    }
  }

  _publishPlaying() {
    const playing = this._player.isPlaying;
    this._events.emit({ type: 'playing', playing });
    if (!playing) this._events.emit({ type: 'playhead', playhead: null });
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
