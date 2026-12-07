// One instrument as the application sees it, and the ONLY object views and the controller talk to about it. It wraps the model
// (Instrument), the generator and the evolve policy that change its pattern and the Strudel source, and offers
//  - thin verbs for the plain changes (`setParams`, `toggleMute`, `setCode`, ...), which only forward to the model's strict setters;
//  - workflows that touch more than one thing, with names of their own so they are never mistaken for the setter they wrap:
//    `tuneGenerator` (options + regenerate), `relink` (link + regenerate), `setOwnKey` / `setOwnProgression`, `generate`,
//    `editStep`, `clearPattern`, `writeStepsAsCode`, `useExample`, `loadPatch`.
// The model, the generator, the policy and the Strudel source are private: nothing outside can reach past the Track.
// The sound engine (a Channel) is separate; it needs Tone, see ChannelBinding.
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
import { resolveContext, SOURCE_KINDS, STEPS_SOURCE } from '../domain/instrument-state.js';
import { modeLabel } from '../domain/pattern-generation.js';
import { STRUDEL_EXAMPLES } from '../domain/strudel-examples.js';
import { scalePool, scaleTypeLabel } from '../domain/theory.js';
import { parsePatch, serializePatch } from '../domain/patch.js';
import { randomSeed as newSeed } from '../domain/rng.js';

/**
 * What a Track needs to know about the song (a SessionState provides it): the key and progression a linked instrument plays in, and
 * whether a bar sounds.
 * @typedef {import('../domain/instrument-state.js').Harmony & {isSounding: (id: string, minIntensity: number, bar: number) => boolean}} SongContext
 */

/** @typedef {import('../domain/instrument-definitions.js').InstrumentId} InstrumentId */
/** @typedef {import('./instrument.js').InstrumentPart} InstrumentPart */

export class Track {
  #instrument;
  #patternGenerator;
  #evolvePolicy;
  #strudel;
  #session;

  /**
   * @param {object} deps
   * @param {InstrumentId} deps.id
   * @param {import('../domain/instrument-state.js').InstrumentInit} deps.state  complete, valid state; its pattern is taken over (build it with `defaultInstrument` / `hydrateInstrument`, not from another track's `state`)
   * @param {SongContext} deps.session  read live
   * @param {() => number} [deps.randomSeed]  fresh seeds for Generate and Evolve (injectable for tests)
   * @param {import('../domain/note-event.js').NoteSource & {evaluate: (code: string) => Promise<any>}} [deps.strudel]  injectable for tests
   * @param {(deps: ConstructorParameters<typeof PatternGenerator>[0]) => Pick<PatternGenerator, 'generate'|'retune'|'onPassStart'|'reset'>} [deps.makePatternGenerator]  injectable for tests
   * @param {(deps: ConstructorParameters<typeof EvolvePolicy>[0]) => Pick<EvolvePolicy, 'evolve'>} [deps.makeEvolvePolicy]  injectable for tests
   */
  constructor({ id, state, session, randomSeed = newSeed, strudel = new StrudelSource(),
    makePatternGenerator = (deps) => new PatternGenerator(deps), makeEvolvePolicy = (deps) => new EvolvePolicy(deps) }) {
    this.id = id;
    this.#session = session;
    this.#instrument = new Instrument(id, state);
    this.#strudel = strudel;
    const instrument = this.#instrument;
    const songHarmony = () => ({ key: session.key, progression: session.progression });
    this.#patternGenerator = makePatternGenerator({ instrument, songHarmony, randomSeed });
    this.#evolvePolicy = makeEvolvePolicy({ instrument, songHarmony, randomSeed });

    const steps = new StepPatternSource({
      getPattern: () => instrument.store.view,
      getHumanize: () => ({ humanize: instrument.get('humanize'), seed: instrument.get('generatorOptions').seed }),
    });
    const sources = { [STEPS_SOURCE]: steps, strudel };
    for (const { id: kind } of SOURCE_KINDS) if (!sources[kind]) throw new Error(`Track has no source for "${kind}"`);
    const switching = new SwitchingSource(sources, { getActive: () => instrument.get('source') });
    /** What the Player queries: steps or Strudel as selected, gated by the form and the intensity. */
    this.source = new GatedSource(switching, { isActive: (bar) => session.isSounding(id, instrument.get('minIntensity'), bar) });
  }

  // ---- reading

  get name() { return this.#instrument.name; }

  /** The complete state: its parts are immutable and its pattern is a live read-only view. @returns {import('../domain/instrument-state.js').InstrumentState} */
  get state() { return this.#instrument.state; }

  /** One part of the state (see `InstrumentState`; the pattern and the edited bars have their own getters). @param {Exclude<InstrumentPart, 'pattern'>} part @throws {RangeError} for an unknown part */
  get(part) { return this.#instrument.get(part); }

  /** The step pattern: a live, read-only view (it follows changes, including a new pattern). @returns {import('../domain/step-pattern.js').ReadOnlyPattern} */
  get pattern() { return this.#instrument.store.view; }

  /** Per bar: was it edited by hand? (a copy) @returns {boolean[]} */
  get editedBars() { return this.#instrument.store.edited; }

  /** @param {(part: InstrumentPart) => void} listener called after every change, with the part that changed @returns {() => void} unsubscribe */
  subscribe(listener) { return this.#instrument.subscribe(listener); }

  /** The key and chord progression this instrument plays in (the song's while it is linked). */
  context() {
    return resolveContext({ linked: this.get('linked'), key: this.get('key'), progression: this.get('progression') }, this.#session);
  }

  /** The notes the sequencer rows offer: the instrument's key around its octave. @returns {string[]} */
  rowNotes() {
    return scalePool(this.context().key, this.get('generatorOptions').octave);
  }

  // ---- plain changes: strict forwards to the model (see Instrument for what they throw), no side effects

  /** @param {Partial<import('../domain/synth-params.js').SynthParams>} patch */
  setParams(patch) { this.#instrument.setParams(patch); }

  /** @param {Partial<import('../domain/fx-params.js').FxParams>} patch */
  setFx(patch) { this.#instrument.setFx(patch); }

  /** @param {Partial<import('../domain/mixer-state.js').MixerState>} patch */
  setMixer(patch) { this.#instrument.setMixer(patch); }

  /** @param {Partial<import('../domain/evolve.js').EvolveSettings>} patch */
  setEvolveSettings(patch) { this.#instrument.setEvolveSettings(patch); }

  /** @param {boolean} locked */
  setLocked(locked) { this.#instrument.setLocked(locked); }

  /** Random velocity variation at playback; never regenerates. @param {number} value 0..1 */
  setHumanize(value) { this.#instrument.setHumanize(value); }

  /** @param {number} value 0..1: the instrument plays only from this song intensity */
  setMinIntensity(value) { this.#instrument.setMinIntensity(value); }

  /** @param {import('../domain/instrument-state.js').SourceKind} source */
  setSource(source) { this.#instrument.setSource(source); }

  /** The Strudel text (nothing is evaluated: see `evaluateCode`). @param {string} code */
  setCode(code) { this.#instrument.setCode(code); }

  toggleMute() { this.setMixer({ mute: !this.get('mixer').mute }); }
  toggleSolo() { this.setMixer({ solo: !this.get('mixer').solo }); }
  toggleEvolve() { this.setEvolveSettings({ enabled: !this.get('evolveSettings').enabled }); }
  toggleLock() { this.setLocked(!this.get('locked')); }

  // ---- per-bar work, called by the Player's clock

  /**
   * The start of bar `bar` (counted from the start of playback), before the sources are asked. THE ORDER OF THE PER-BAR WORK,
   * stated here once: 1. a new pass through the progression starts: vary the pattern as its variation option says;
   * 2. every `everyBars` bars: evolve, so an evolution lands on top of the new pass instead of being thrown away by it.
   * Nothing happens while Strudel is the source (the step pattern is not playing) or at bar 0.
   * @param {number} bar
   */
  onBar(bar) {
    if (bar <= 0 || this.get('source') !== STEPS_SOURCE) return;
    const bars = this.#instrument.store.bars;
    if (bar % bars === 0) this.#patternGenerator.onPassStart(bar / bars);
    const evolve = this.get('evolveSettings');
    if (evolve.enabled && bar % evolve.everyBars === 0) this.#evolvePolicy.evolve();
  }

  /** Playback starts over: a varying instrument goes back to the pattern of its seed. */
  reset() { this.#patternGenerator.reset(); }

  /** The song's key or progression changed: an instrument that follows the song gets new music in it. */
  onSongHarmonyChanged() {
    if (this.get('linked')) this.#patternGenerator.retune();
  }

  // ---- workflows (each changes more than one thing)

  /**
   * Changes generator options AND generates the pattern again from the seed: bars edited by hand stay, and a locked instrument
   * keeps its pattern but remembers the options.
   * @param {Partial<import('../domain/pattern-generation.js').GeneratorOptions>} patch
   */
  tuneGenerator(patch) {
    this.#instrument.setGeneratorOptions(patch);
    this.#patternGenerator.retune();
  }

  /**
   * The Generate button: draws a fresh seed and generates a new pattern (the bars edited by hand are generated again too).
   * @returns {boolean} whether the pattern was replaced (false while the instrument is locked)
   */
  generate() { return this.#patternGenerator.generate(); }

  /**
   * Follow the song's key, scale and progression (true) or use the instrument's own (false, starting from the song's), and
   * generate the music again in whatever it plays in now.
   * @param {boolean} linked
   */
  relink(linked) {
    const instrument = this.#instrument;
    if (linked === false && instrument.get('linked')) {
      instrument.setKey(this.#session.key);
      instrument.setProgression(this.#session.progression);
    }
    instrument.setLinked(linked);
    this.#patternGenerator.retune();
  }

  /** The instrument's own key; it applies (and the music follows it) while the instrument is not linked. @param {Partial<import('../domain/theory.js').Key>} patch */
  setOwnKey(patch) {
    this.#instrument.setKey(patch);
    if (!this.get('linked')) this.#patternGenerator.retune();
  }

  /** The instrument's own chord progression; it applies (and the music follows it) while the instrument is not linked. @param {number[]} progression */
  setOwnProgression(progression) {
    this.#instrument.setProgression(progression);
    if (!this.get('linked')) this.#patternGenerator.retune();
  }

  /**
   * Changes one step by hand: its bar is "edited" and generation leaves it alone until Generate is pressed again.
   * @param {number} index @param {import('../domain/step-pattern.js').StepPatch} patch
   */
  editStep(index, patch) { this.#instrument.store.editStep(index, patch); }

  /** Turns every step off; all bars count as edited. */
  clearPattern() { this.#instrument.store.clear(); }

  /** Writes the step pattern into the instrument's Strudel text as code (nothing is evaluated); read it back with `get('code')`. */
  writeStepsAsCode() {
    const { key } = this.context();
    const title = `${this.name} · ${modeLabel(this.get('generatorOptions').mode)} · ${key.root} ${scaleTypeLabel(key.scaleType)}`;
    this.#instrument.setCode(patternToStrudelCode(this.pattern, { title }));
  }

  /** Puts a built-in Strudel example into the text (nothing is evaluated). @param {string} name a key of STRUDEL_EXAMPLES @throws {RangeError} for an unknown example */
  useExample(name) {
    if (!Object.hasOwn(STRUDEL_EXAMPLES, name)) throw new RangeError(`Unknown Strudel example: ${JSON.stringify(name)}`);
    this.setCode(STRUDEL_EXAMPLES[name]);
  }

  /**
   * Evaluates the instrument's Strudel text. On failure the previous pattern keeps sounding.
   * @returns {Promise<{ok: true} | {ok: false, error: string}>}
   */
  evaluateCode() { return this.#strudel.evaluate(this.get('code')); }

  /** The JSON of the instrument's voice and effects (a patch file); the pair of `loadPatch`. */
  exportPatch() {
    const { params, fx } = this.state;
    return serializePatch({ params, fx });
  }

  /** Loads the voice (and effects, when the file has them) from parsed patch JSON. @throws {import('../domain/patch.js').PatchFormatError} when it is not a patch */
  loadPatch(data) {
    const patch = parsePatch(data);
    this.setParams(patch.params);
    if (patch.fx) this.setFx(patch.fx);
  }
}
