// Application logic that is neither audio nor DOM: what happens when the user plays, edits, generates, mixes or changes tempo.
// It owns the global state (tempo, key, which view is showing, master volume), applies each instrument's changes to its
// audio channel, and schedules saves. All collaborators are injected, so it is unit-tested with fakes.

import { createEmitter } from './emitter.js';
import { MIXER_VIEW, SONG_VIEW } from './session-store.js';
import { scalePool, scaleTypeLabel } from '../domain/theory.js';
import { patternToStrudelCode } from '../sources/strudel-notation.js';
import { audibleChannels } from '../domain/mixer-state.js';
import { INSTRUMENT_IDS, MIN_VOLUME_DB, MAX_VOLUME_DB, resolveContext, sanitizeEdited } from '../domain/instrument-defaults.js';
import { clamp } from '../domain/math.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';

const AUDITION_SECONDS = 0.25;
const AUDITION_VELOCITY = 0.8;

/**
 * Events the controller publishes (see `subscribe`):
 *  - `{type: 'playing', playing}`        playback started or stopped
 *  - `{type: 'bpm', bpm}`                the tempo changed
 *  - `{type: 'key', key}`                the song's key changed
 *  - `{type: 'progression', progression}` the song's chord progression changed
 *  - `{type: 'intensity', intensity}`    the intensity changed
 *  - `{type: 'swing', swing}`            the swing changed
 *  - `{type: 'form', form}`              the song form changed
 *  - `{type: 'view', view}`              another instrument, the song or the mixer was selected
 *  - `{type: 'master', db}`              the master volume changed
 *  - `{type: 'instrument', id, part}`    part of an instrument changed (see InstrumentPart in instrument.js), from anywhere
 *  - `{type: 'error', message}`          something the user asked for failed (e.g. audio could not start); show it
 * @typedef {{type: 'playing', playing: boolean} | {type: 'bpm', bpm: number}
 *   | {type: 'key', key: import('../domain/theory.js').Key} | {type: 'progression', progression: number[]}
 *   | {type: 'intensity', intensity: number} | {type: 'swing', swing: number} | {type: 'form', form: import('../domain/form.js').Form}
 *   | {type: 'view', view: string} | {type: 'master', db: number}
 *   | {type: 'instrument', id: string, part: import('./instrument.js').InstrumentPart} | {type: 'error', message: string}} AppEvent
 */

export class AppController {
  /**
   * @param {object} deps
   * @param {{isPlaying: boolean, bpm: number, start: () => Promise<void>, stop: () => void, setBpm: (bpm: number) => void, setSwing: (swing: number) => void}} deps.player
   * @param {Record<string, import('./track.js').Track>} deps.tracks  one per INSTRUMENT_IDS entry
   * @param {Record<string, import('../audio/sound-engine.js').Channel>} deps.channels  the sound of each track
   * @param {import('../audio/sound-engine.js').Master} deps.master
   * @param {import('./song-state.js').SongState} deps.song  key, progression, intensity, swing and form (the tracks read the same object)
   * @param {{scheduleSave: (getSnapshot: () => import('./session-store.js').SessionSnapshot) => void}} deps.session
   * @param {() => Promise<unknown>} deps.ensureAudio  resumes audio from a user gesture; may reject
   * @param {import('./session-store.js').SessionSnapshot} deps.initial  restored global state (the instruments' state lives in the tracks)
   */
  constructor({ player, tracks, channels, master, song, session, ensureAudio, initial }) {
    this._player = player;
    this._tracks = tracks;
    this._channels = channels;
    this._master = master;
    this._song = song;
    this._session = session;
    this._ensureAudio = ensureAudio;
    this._bpm = initial.bpm;
    this._view = initial.view;
    this._masterDb = initial.masterDb;
    this._toggling = false;
    this._events = createEmitter();
    this._unsubscribe = INSTRUMENT_IDS.map((id) => tracks[id].instrument.subscribe((part) => this._onInstrumentChange(id, part)));
    this._player.setBpm(this._bpm);
    this._player.setSwing(song.swing);
    this._master.setVolume(this._masterDb);
    this._syncMixer();
  }

  /** Stops listening to the instruments. Call when the page goes away. */
  dispose() {
    this._unsubscribe.forEach((unsubscribe) => unsubscribe());
  }

  /** @param {(event: AppEvent) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._events.subscribe(listener);
  }

  get bpm() { return this._bpm; }
  get key() { return this._song.key; }
  get progression() { return this._song.progression; }
  get intensity() { return this._song.intensity; }
  get swing() { return this._song.swing; }
  get form() { return this._song.form; }
  get view() { return this._view; }
  get masterDb() { return this._masterDb; }
  get isPlaying() { return this._player.isPlaying; }

  /** @param {string} id @returns {import('../domain/instrument-defaults.js').InstrumentState} */
  instrument(id) { return this._track(id).instrument.state; }

  /** The key and chord progression instrument `id` plays in (the song's while it is linked). @param {string} id */
  context(id) { return resolveContext(this._track(id).instrument.state, this._song); }

  /** The notes the sequencer rows of `id` offer: its key around its octave. @param {string} id */
  rowNotes(id) { return scalePool(this.context(id).key, this._track(id).instrument.state.generator.octave); }

  /** Where in the song form playback is at `bar` (null once a non-looping song has ended). @param {number} bar */
  positionAt(bar) { return this._song.positionAt(bar); }

  /** Current meter levels, 0..1, for the instruments and the master. @returns {Record<string, number>} */
  levels() {
    return { ...Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, this._channels[id].level()])), master: this._master.level() };
  }

  /** The complete state to persist. @returns {import('./session-store.js').SessionSnapshot} */
  snapshot() {
    return {
      bpm: this._bpm,
      key: this._song.key,
      progression: this._song.progression,
      intensity: this._song.intensity,
      swing: this._song.swing,
      form: this._song.form,
      view: this._view,
      masterDb: this._masterDb,
      instruments: Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, this.instrument(id)])),
    };
  }

  // ---- transport and global state

  /** Starts or stops playback. A click while a start is still waiting for audio is ignored; a failed start is reported as an `error` event. */
  async togglePlay() {
    if (this._toggling) return;
    this._toggling = true;
    try {
      if (this._player.isPlaying) {
        this._player.stop();
      } else {
        for (const id of INSTRUMENT_IDS) this._tracks[id].generator.reset();
        await this._player.start();
      }
    } catch (error) {
      this._reportError(error);
    } finally {
      this._toggling = false;
    }
    this._events.emit({ type: 'playing', playing: this._player.isPlaying });
  }

  /** Changes the tempo (clamped to MIN_BPM..MAX_BPM) and re-derives every tempo-synced effect time. @param {number} bpm @throws {TypeError} for a non-number */
  setBpm(bpm) {
    this._player.setBpm(bpm);
    this._bpm = this._player.bpm;
    for (const id of INSTRUMENT_IDS) this._channels[id].applyFx(this.instrument(id).fx, this._bpm);
    this._persist();
    this._events.emit({ type: 'bpm', bpm: this._bpm });
  }

  /** Changes the song's key; the instruments that follow it get new music in it. @param {Partial<import('../domain/theory.js').Key>} key */
  setKey(key) {
    this._song.setKey(key);
    this._retuneLinked();
    this._persist();
    this._events.emit({ type: 'key', key: this._song.key });
  }

  /** Changes the song's chord progression (1..8 bars); the instruments that follow it get patterns of that many bars. @param {number[]} progression */
  setProgression(progression) {
    this._song.setProgression(progression);
    this._retuneLinked();
    this._persist();
    this._events.emit({ type: 'progression', progression: this._song.progression });
  }

  /** @param {number} intensity 0..1: instruments whose threshold is above it fall silent */
  setIntensity(intensity) {
    this._song.setIntensity(intensity);
    this._persist();
    this._events.emit({ type: 'intensity', intensity: this._song.intensity });
  }

  /** @param {number} swing 0..0.5 */
  setSwing(swing) {
    this._song.setSwing(swing);
    this._player.setSwing(this._song.swing);
    this._persist();
    this._events.emit({ type: 'swing', swing: this._song.swing });
  }

  /** @param {import('../domain/form.js').Form} form */
  setForm(form) {
    this._song.setForm(form);
    this._persist();
    this._events.emit({ type: 'form', form: this._song.form });
  }

  /** @param {string} view an instrument id, MIXER_VIEW or SONG_VIEW @throws {RangeError} for anything else */
  selectView(view) {
    if (view !== MIXER_VIEW && view !== SONG_VIEW) this._track(view);
    this._view = view;
    this._persist();
    this._events.emit({ type: 'view', view });
  }

  setMasterVolume(db) {
    this._masterDb = clamp(db, MIN_VOLUME_DB, MAX_VOLUME_DB);
    this._master.setVolume(this._masterDb);
    this._persist();
    this._events.emit({ type: 'master', db: this._masterDb });
  }

  // ---- one instrument

  /** @param {string} id @param {Partial<import('../domain/synth-params.js').SynthParams>} patch */
  setParams(id, patch) { this._track(id).instrument.setParams(patch); }

  /** @param {string} id @param {Partial<import('../domain/fx-params.js').FxParams>} patch */
  setFx(id, patch) { this._track(id).instrument.setFx(patch); }

  /** Volume, pan, mute or solo. Solo and mute of all channels are re-evaluated together. @param {string} id @param {Partial<import('../domain/instrument-defaults.js').MixerState>} patch */
  setMixer(id, patch) { this._track(id).instrument.setMixer(patch); }

  /**
   * Changes generator options and generates the pattern again from the seed. Bars edited by hand stay; a locked instrument
   * keeps its pattern but remembers the options.
   * @param {string} id
   * @param {Partial<import('../domain/pattern-generation.js').GeneratorOptions>} patch
   */
  tuneGenerator(id, patch) {
    const track = this._track(id);
    track.instrument.setGenerator(patch);
    track.generator.retune();
  }

  /**
   * Follow the song's key, scale and progression (true) or use the instrument's own (false, starting from the song's). The
   * instrument's music is generated again in whatever it plays in now.
   */
  setLinked(id, linked) {
    const track = this._track(id);
    if (!linked && track.instrument.state.linked) {
      track.instrument.setKey(this._song.key);
      track.instrument.setProgression(this._song.progression);
    }
    track.instrument.setLinked(linked);
    track.generator.retune();
  }

  /** The instrument's own key (it applies while the instrument is not linked). @param {string} id @param {Partial<import('../domain/theory.js').Key>} key */
  setOwnKey(id, key) {
    const track = this._track(id);
    track.instrument.setKey(key);
    if (!track.instrument.state.linked) track.generator.retune();
  }

  /** The instrument's own chord progression (it applies while the instrument is not linked). @param {string} id @param {number[]} progression */
  setOwnProgression(id, progression) {
    const track = this._track(id);
    track.instrument.setProgression(progression);
    if (!track.instrument.state.linked) track.generator.retune();
  }

  /** The instrument plays only while the song's intensity is at least this (0 = always). @param {string} id @param {number} value 0..1 */
  setMinIntensity(id, value) { this._track(id).instrument.setMinIntensity(value); }

  /** @param {string} id @param {Partial<import('../domain/instrument-defaults.js').EvolveSettings>} patch */
  setEvolve(id, patch) { this._track(id).instrument.setEvolve(patch); }

  setFace(id, face) { this._track(id).instrument.setFace(face); }
  setAdvanced(id, advanced) { this._track(id).instrument.setAdvanced(advanced); }
  setLocked(id, locked) { this._track(id).instrument.setLocked(locked); }
  setSource(id, source) { this._track(id).instrument.setSource(source); }

  /** The user edited the Strudel text (remembered so it survives a reload; nothing is evaluated here). */
  setCode(id, code) { this._track(id).instrument.setCode(code); }

  /**
   * Evaluates the instrument's Strudel code. On failure the previous pattern keeps sounding.
   * @param {string} id
   * @returns {Promise<{ok: true} | {ok: false, error: string}>}
   */
  evaluateCode(id) {
    const track = this._track(id);
    return track.strudel.evaluate(track.instrument.state.code);
  }

  /**
   * The Generate button: draws a fresh seed and generates a new pattern (the bars edited by hand are generated again too).
   * Does nothing (returns false) while the instrument is locked.
   * @param {string} id
   * @returns {boolean} whether the pattern was replaced
   */
  generate(id) { return this._track(id).generator.generate(); }

  /** Writes the step pattern into the instrument's Strudel editor as code (nothing is evaluated). @param {string} id @returns {string} the code */
  stepsToCode(id) {
    const { instrument } = this._track(id);
    const { name, generator, pattern } = instrument.state;
    const { key } = this.context(id);
    const code = patternToStrudelCode(pattern, { title: `${name} · ${generator.mode} · ${key.root} ${scaleTypeLabel(key.scaleType)}` });
    instrument.setCode(code);
    return code;
  }

  /**
   * Changes one step of the pattern by hand: its bar is "edited" and generation leaves it alone until Generate is pressed again.
   * @param {string} id @param {number} index @param {{on?: boolean, note?: string, accent?: boolean, slide?: boolean}} patch
   */
  editStep(id, index, patch) {
    const { instrument } = this._track(id);
    instrument.patternStore.edit((pattern) => pattern.set(index, patch));
    this._markEdited(instrument, [Math.floor(index / STEPS_PER_CYCLE)]);
  }

  /** Turns every step off; all bars count as edited. */
  clearPattern(id) {
    const { instrument } = this._track(id);
    instrument.patternStore.edit((pattern) => pattern.clear());
    this._markEdited(instrument, Array.from({ length: instrument.patternStore.get().bars }, (_, bar) => bar));
  }

  /** Plays one note briefly through the instrument so the user can hear a step being edited. */
  async auditionNote(id, note) {
    const channel = this._channels[this._track(id).instrument.id];
    try {
      await this._ensureAudio();
      channel.playNote({ note, duration: AUDITION_SECONDS, velocity: AUDITION_VELOCITY, accent: 0, slide: false });
    } catch (error) {
      this._reportError(error);
    }
  }

  // ---- internals

  _track(id) {
    const track = this._tracks[id];
    if (!track) throw new RangeError(`Unknown instrument: ${id}`);
    return track;
  }

  _onInstrumentChange(id, part) {
    const track = this._tracks[id];
    const state = track.instrument.state;
    if (part === 'params') this._channels[id].applyParams(state.params);
    else if (part === 'fx') this._channels[id].applyFx(state.fx, this._bpm);
    else if (part === 'mixer') this._syncMixer();
    else if (part === 'evolve') {
      track.evolving.enabled = state.evolve.enabled;
      track.evolving.everyBars = state.evolve.everyBars;
    }
    this._persist();
    this._events.emit({ type: 'instrument', id, part });
  }

  /** Pushes every channel's fader, pan and audibility (mute/solo rules) to the audio. */
  _syncMixer() {
    const states = INSTRUMENT_IDS.map((id) => this.instrument(id).mixer);
    const audible = audibleChannels(states);
    INSTRUMENT_IDS.forEach((id, i) => this._channels[id].applyMixer({ volumeDb: states[i].volumeDb, pan: states[i].pan, audible: audible[i] }));
  }

  _markEdited(instrument, bars) {
    const edited = sanitizeEdited(instrument.state.edited, instrument.patternStore.get().bars);
    for (const bar of bars) edited[bar] = true;
    instrument.setEdited(edited);
  }

  /** The key or progression of the song changed: the instruments that follow it get new music. */
  _retuneLinked() {
    for (const id of INSTRUMENT_IDS) if (this.instrument(id).linked) this._tracks[id].generator.retune();
  }

  _reportError(error) {
    this._events.emit({ type: 'error', message: error?.message ?? String(error) });
  }

  _persist() {
    this._session.scheduleSave(() => this.snapshot());
  }
}
