// One instrument as the application sees it: its model (Instrument), the generator and the evolve policy that change its
// pattern, the note sources the Player queries, and every workflow that touches more than one of them (tuning the generator,
// linking to the song, editing a step, writing the pattern as Strudel code, loading a patch). Views get a Track and call
// these; the controller only reacts to the Track's instrument events. The sound engine (a Channel) is separate: it needs Tone.
//
// What the Player plays is `track.source`. The chain of sources (outermost first), all of them pure queries:
//   form + intensity gate -> Steps | Strudel switch -> step pattern.
// Whatever changes the music by itself happens in `onBar`, which the Player calls at the start of every bar before it asks.

import { Instrument } from './instrument.js';
import { PatternGenerator } from './pattern-generator.js';
import { EvolvePolicy } from './evolve-policy.js';
import { StepPatternSource } from '../sources/step-source.js';
import { StrudelSource } from '../sources/strudel-source.js';
import { GatedSource } from '../sources/gated-source.js';
import { SwitchingSource } from '../sources/switching-source.js';
import { patternToStrudelCode } from '../sources/strudel-notation.js';
import { resolveContext, SOURCE_KINDS } from '../domain/instrument-state.js';
import { GENERATOR_MODES } from '../domain/pattern-generation.js';
import { scalePool, scaleTypeLabel } from '../domain/theory.js';
import { parsePatch, serializePatch } from '../domain/patch.js';
import { randomSeed as newSeed } from '../domain/rng.js';

/**
 * What a Track needs to know about the song.
 * @typedef {import('../domain/instrument-state.js').Harmony & {isSounding: (id: string, minIntensity: number, bar: number) => boolean}} SongView
 */

export class Track {
  /**
   * @param {object} deps
   * @param {import('../domain/instrument-definitions.js').InstrumentId} deps.id
   * @param {import('../domain/instrument-state.js').InstrumentState} deps.state  complete, valid state
   * @param {SongView} deps.song  read live: the key and progression of a linked instrument, and whether a bar is sounding
   * @param {() => number} [deps.randomSeed]  fresh seeds for Generate and Evolve (injectable for tests)
   * @param {import('../domain/note-event.js').NoteSource & {evaluate: (code: string) => Promise<any>}} [deps.strudel]  injectable for tests
   */
  constructor({ id, state, song, randomSeed = newSeed, strudel = new StrudelSource() }) {
    this.id = id;
    this._song = song;
    this.instrument = new Instrument(id, state);
    const songHarmony = () => ({ key: song.key, progression: song.progression });
    this.patternGenerator = new PatternGenerator({ instrument: this.instrument, songHarmony, randomSeed });
    this.evolvePolicy = new EvolvePolicy({ instrument: this.instrument, songHarmony, randomSeed });
    this.strudel = strudel;

    const { instrument } = this;
    const steps = new StepPatternSource({
      getPattern: () => instrument.store.view,
      getHumanize: () => ({ humanize: instrument.get('humanize'), seed: instrument.get('generatorOptions').seed }),
    });
    const sources = { steps, strudel };
    for (const { id: kind } of SOURCE_KINDS) if (!sources[kind]) throw new Error(`Track has no source for "${kind}"`);
    const switching = new SwitchingSource(sources, { getActive: () => instrument.get('source') });
    /** What the Player queries: steps or Strudel as selected, gated by the form and the intensity. */
    this.source = new GatedSource(switching, { isActive: (bar) => song.isSounding(id, instrument.get('minIntensity'), bar) });
  }

  get name() { return this.instrument.name; }

  /** The complete state (see Instrument.state). */
  get state() { return this.instrument.state; }

  /** The key and chord progression this instrument plays in (the song's while it is linked). */
  context() {
    const { instrument } = this;
    return resolveContext({ linked: instrument.get('linked'), key: instrument.get('key'), progression: instrument.get('progression') }, this._song);
  }

  /** The notes the sequencer rows offer: the instrument's key around its octave. @returns {string[]} */
  rowNotes() {
    return scalePool(this.context().key, this.instrument.get('generatorOptions').octave);
  }

  // ---- per-bar work, called by the Player's clock

  /**
   * The start of bar `bar` (counted from the start of playback), before the sources are asked. THE ORDER OF THE PER-BAR WORK,
   * stated here once: 1. a new pass through the progression starts: vary the pattern as its variation option says;
   * 2. every `everyBars` bars: evolve, so an evolution lands on top of the new pass instead of being thrown away by it.
   * Nothing happens while Strudel is the source (the step pattern is not playing) or at bar 0.
   */
  onBar(bar) {
    if (bar <= 0 || this.instrument.get('source') !== 'steps') return;
    const bars = this.instrument.store.bars;
    if (bar % bars === 0) this.patternGenerator.onPassStart(bar / bars);
    const evolve = this.instrument.get('evolveSettings');
    if (evolve.enabled && bar % evolve.everyBars === 0) this.evolvePolicy.evolve();
  }

  /** Playback starts over: a varying instrument goes back to the pattern of its seed. */
  reset() { this.patternGenerator.reset(); }

  /** The song's key or progression changed: an instrument that follows the song gets new music in it. */
  onSongHarmonyChanged() {
    if (this.instrument.get('linked')) this.patternGenerator.retune();
  }

  // ---- workflows

  /**
   * Changes generator options and generates the pattern again from the seed (the "regenerate" semantics): bars edited by hand
   * stay, and a locked instrument keeps its pattern but remembers the options.
   * @param {Partial<import('../domain/pattern-generation.js').GeneratorOptions>} patch
   */
  setGeneratorOptions(patch) {
    this.instrument.setGeneratorOptions(patch);
    this.patternGenerator.retune();
  }

  /**
   * The Generate button: draws a fresh seed and generates a new pattern (the bars edited by hand are generated again too).
   * @returns {boolean} whether the pattern was replaced (false while the instrument is locked)
   */
  generate() { return this.patternGenerator.generate(); }

  /**
   * Follow the song's key, scale and progression (true) or use the instrument's own (false, starting from the song's).
   * The instrument's music is generated again in whatever it plays in now.
   * @param {boolean} linked
   */
  setLinked(linked) {
    const { instrument } = this;
    if (linked === false && instrument.get('linked')) {
      instrument.setKey(this._song.key);
      instrument.setProgression(this._song.progression);
    }
    instrument.setLinked(linked);
    this.patternGenerator.retune();
  }

  /** The instrument's own key; it applies (and the music follows it) while the instrument is not linked. @param {Partial<import('../domain/theory.js').Key>} patch */
  setOwnKey(patch) {
    this.instrument.setKey(patch);
    if (!this.instrument.get('linked')) this.patternGenerator.retune();
  }

  /** The instrument's own chord progression; it applies (and the music follows it) while the instrument is not linked. @param {number[]} progression */
  setOwnProgression(progression) {
    this.instrument.setProgression(progression);
    if (!this.instrument.get('linked')) this.patternGenerator.retune();
  }

  /**
   * Changes one step by hand: its bar is "edited" and generation leaves it alone until Generate is pressed again.
   * @param {number} index @param {{on?: boolean, note?: string, accent?: boolean, slide?: boolean, lengthSteps?: number}} patch
   */
  editStep(index, patch) { this.instrument.store.editStep(index, patch); }

  /** Turns every step off; all bars count as edited. */
  clearPattern() { this.instrument.store.clear(); }

  /** Writes the step pattern into the instrument's Strudel text as code (nothing is evaluated). @returns {string} the code */
  stepsToCode() {
    const { instrument } = this;
    const mode = GENERATOR_MODES.find((m) => m.id === instrument.get('generatorOptions').mode);
    const { key } = this.context();
    const code = patternToStrudelCode(instrument.store.view, { title: `${this.name} · ${mode.label} · ${key.root} ${scaleTypeLabel(key.scaleType)}` });
    instrument.setCode(code);
    return code;
  }

  /**
   * Evaluates the instrument's Strudel text. On failure the previous pattern keeps sounding.
   * @returns {Promise<{ok: true} | {ok: false, error: string}>}
   */
  evaluateCode() { return this.strudel.evaluate(this.instrument.get('code')); }

  /** The JSON of the instrument's voice and effects (a patch file). */
  patch() {
    const { params, fx } = this.instrument.state;
    return serializePatch({ params, fx });
  }

  /** Loads the voice (and effects, when the file has them) from parsed patch JSON. @throws {import('../domain/patch.js').PatchFormatError} when it is not a patch */
  loadPatch(data) {
    const patch = parsePatch(data);
    this.instrument.setParams(patch.params);
    if (patch.fx) this.instrument.setFx(patch.fx);
  }
}
