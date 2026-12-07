// Application logic that is neither audio nor DOM: what happens when the user plays, edits, generates or evolves.
// All collaborators are injected, so it is unit-tested with fakes.

import { createEmitter } from './emitter.js';
import { generatePattern, generatorPool, sanitizeGeneratorOptions } from '../domain/generators.js';
import { generateProgression } from '../domain/progression.js';
import { scaleTypeLabel } from '../domain/theory.js';
import { createRng } from '../domain/rng.js';
import { SOURCE_IDS, SOURCE_ID_LIST } from '../domain/source-ids.js';
import { patternToStrudelCode, progressionToStrudelCode } from '../sources/strudel-notation.js';

const AUDITION_SECONDS = 0.3;
const VARIATION_SEED_OFFSET = 7;

/**
 * Events the controller publishes (see `subscribe`):
 *  - `{type: 'playing', playing}`            playback started or stopped
 *  - `{type: 'sourceEnabled', id, enabled}`  a note source was switched on or off
 *  - `{type: 'strudelCode', code}`           new Strudel code was generated and should be loaded into the editor
 *  - `{type: 'generatorOptions', options}`   the key / scale changed, so views derived from it should redraw
 *  - `{type: 'error', message}`              something the user asked for failed (e.g. audio could not start); show it
 * @typedef {{type: 'playing', playing: boolean}
 *   | {type: 'sourceEnabled', id: import('../domain/source-ids.js').SourceId, enabled: boolean}
 *   | {type: 'strudelCode', code: string}
 *   | {type: 'generatorOptions', options: import('../domain/generators.js').GeneratorOptions}
 *   | {type: 'error', message: string}} AppEvent
 */

export class AppController {
  /**
   * @param {object} deps
   * @param {{isPlaying: boolean, bpm: number, start: () => Promise<void>, stop: () => void, setBpm: (bpm: number) => void,
   *   setSourceEnabled: (id: string, enabled: boolean) => void, isSourceEnabled: (id: string) => boolean}} deps.player
   * @param {Pick<import('../audio/sound-engine.js').SoundEngine, 'playNote'> & {
   *   params: import('../domain/synth-params.js').SynthParams,
   *   applyParams: (params: import('../domain/synth-params.js').SynthParams) => void}} deps.engine
   * @param {import('./pattern-store.js').PatternStore} deps.patternStore
   * @param {{enabled: boolean}} deps.evolving  the EvolvingSource; its `enabled` flag is the evolve switch
   * @param {{setKey: (key: import('../domain/generators.js').GeneratorOptions) => void}} deps.evolvePolicy  told which key to stay in
   * @param {{scheduleSave: (getSnapshot: () => import('./session-store.js').SessionSnapshot) => void}} deps.session
   * @param {() => Promise<unknown>} deps.ensureAudio  resumes audio from a user gesture; may reject
   * @param {import('./session-store.js').SessionSnapshot} deps.initial  restored state; the controller owns its
   *   presetName, generator and code fields (everything else lives with its owner: engine, player, pattern store)
   */
  constructor({ player, engine, patternStore, evolving, evolvePolicy, session, ensureAudio, initial }) {
    this._player = player;
    this._engine = engine;
    this._patternStore = patternStore;
    this._evolving = evolving;
    this._evolvePolicy = evolvePolicy;
    this._session = session;
    this._ensureAudio = ensureAudio;
    this._presetName = initial.presetName;
    this._generator = sanitizeGeneratorOptions(initial.generator);
    this._code = initial.code;
    this._toggling = false;
    this._events = createEmitter();
    this._unsubscribePattern = this._patternStore.subscribe(() => this._persist());
  }

  /** Stops listening to the pattern store. Call when the page goes away. */
  dispose() {
    this._unsubscribePattern();
  }

  /** @param {(event: AppEvent) => void} listener @returns {() => void} unsubscribe */
  subscribe(listener) {
    return this._events.subscribe(listener);
  }

  /** The note names the sequencer rows should offer for the current key and scale. */
  rowNotes() {
    return generatorPool(this._generator);
  }

  get generatorRoot() { return this._generator.root; }

  /** The complete state to persist, assembled from each part's owner. @returns {import('./session-store.js').SessionSnapshot} */
  snapshot() {
    return {
      params: this._engine.params,
      presetName: this._presetName,
      bpm: this._player.bpm,
      enabled: Object.fromEntries(SOURCE_ID_LIST.map((id) => [id, this._player.isSourceEnabled(id)])),
      evolve: this._evolving.enabled,
      code: this._code,
      generator: this._generator,
      pattern: this._patternStore.get(),
    };
  }

  /** Starts or stops playback. A click while a start is still waiting for audio is ignored; a failed start is reported as an `error` event. */
  async togglePlay() {
    if (this._toggling) return;
    this._toggling = true;
    try {
      if (this._player.isPlaying) this._player.stop();
      else await this._player.start();
    } catch (error) {
      this._reportError(error);
    } finally {
      this._toggling = false;
    }
    this._events.emit({ type: 'playing', playing: this._player.isPlaying });
  }

  setBpm(bpm) {
    this._player.setBpm(bpm);
    this._persist();
  }

  setSourceEnabled(id, enabled) {
    this._player.setSourceEnabled(id, enabled);
    this._persist();
    this._events.emit({ type: 'sourceEnabled', id, enabled });
  }

  setEvolve(enabled) {
    this._evolving.enabled = enabled;
    this._persist();
  }

  /** @param {string|undefined} presetName the preset the patch still equals, if any */
  setSynthParams(params, presetName) {
    this._engine.applyParams(params);
    this._presetName = presetName;
    this._persist();
  }

  setGeneratorOptions(options) {
    this._generator = sanitizeGeneratorOptions(options);
    this._evolvePolicy.setKey(this._generator);
    this._persist();
    this._events.emit({ type: 'generatorOptions', options: this._generator });
  }

  /** The user edited the Strudel text (remembered so it survives a reload; nothing is evaluated here). */
  noteCodeEdited(code) {
    this._code = code;
    this._persist();
  }

  /**
   * Generates a pattern from the current generator options.
   * @param {{kind: string, target: import('../domain/source-ids.js').SourceId}} request  `target` is the source that receives the pattern
   * @throws {RangeError} for an unknown `kind` or `target`
   */
  generate({ kind, target }) {
    if (!SOURCE_ID_LIST.includes(target)) throw new RangeError(`Unknown generate target: ${target}`);
    const options = this._generator;
    const pattern = generatePattern(kind, options);
    if (target === SOURCE_IDS.SEQUENCER) {
      this._patternStore.set(pattern);
      return;
    }
    const title = `${kind} · ${options.root} ${scaleTypeLabel(options.scaleType)} · seed ${options.seed}`;
    this._publishStrudelCode(patternToStrudelCode(pattern, { title, variationRng: createRng(options.seed + VARIATION_SEED_OFFSET) }));
  }

  /** Writes a seeded chord progression (one chord per bar) as Strudel code. @param {{mode: string}} request */
  generateProgressionCode({ mode }) {
    const { root, seed } = this._generator;
    const { symbols, voicings } = generateProgression({ root, mode, seed });
    this._publishStrudelCode(progressionToStrudelCode(voicings, { title: `${root} ${mode}: ${symbols.join(' ')}` }));
  }

  /** Plays one note briefly so the user can hear a sequencer row. */
  async auditionNote(note) {
    try {
      await this._ensureAudio();
      this._engine.playNote({ note, duration: AUDITION_SECONDS });
    } catch (error) {
      this._reportError(error);
    }
  }

  _publishStrudelCode(code) {
    this._code = code;
    this._events.emit({ type: 'strudelCode', code });
    this.setSourceEnabled(SOURCE_IDS.STRUDEL, true);
  }

  _reportError(error) {
    this._events.emit({ type: 'error', message: error?.message ?? String(error) });
  }

  _persist() {
    this._session.scheduleSave(() => this.snapshot());
  }
}
