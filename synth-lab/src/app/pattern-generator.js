// Generates the step pattern of one instrument: when the user presses Generate or changes a setting, when the key or the
// progression it plays over changes, and at the start of each pass through the progression while its variation is
// "fresh" or "vary". Bars the user edited by hand are kept until Generate is pressed again; a locked instrument is never
// regenerated (it is only stretched or cut to the progression's length).

import { generatePattern } from '../domain/pattern-generation.js';
import { resolveContext, sanitizeEdited } from '../domain/instrument-defaults.js';
import { randomSeed as newSeed } from '../domain/rng.js';

export class PatternGenerator {
  /**
   * @param {object} deps
   * @param {import('./instrument.js').Instrument} deps.instrument
   * @param {import('./song-state.js').SongState} deps.song  the key and progression of a linked instrument
   * @param {() => number} [deps.randomSeed]  fresh seeds for Generate (injectable for tests)
   */
  constructor({ instrument, song, randomSeed = newSeed }) {
    this._instrument = instrument;
    this._song = song;
    this._randomSeed = randomSeed;
    this._phrase = null;
  }

  /**
   * The Generate button: a new seed, a new pattern, and the bars edited by hand are generated again too.
   * @returns {boolean} false (nothing happens) while the instrument is locked
   */
  generate() {
    if (this._instrument.state.locked) return false;
    this._instrument.setGenerator({ seed: this._randomSeed() });
    this._regenerate({ clearEdits: true });
    return true;
  }

  /**
   * Something the pattern depends on changed (an option, the key, the progression, the link): generate again from the
   * same seed, keeping the bars edited by hand. A locked instrument keeps its notes and only follows the progression's length.
   */
  retune() {
    if (this._instrument.state.locked) this._fitToProgression();
    else this._regenerate({ clearEdits: false });
  }

  /** A new pass through the progression starts (`cycle` >= 1): vary the pattern as the variation setting says. */
  onCycle(cycle) {
    const { locked, generator } = this._instrument.state;
    if (locked || generator.variation === 'keep') return;
    this._regenerate({ clearEdits: false, cycle });
  }

  /** Playback starts over: a varying instrument goes back to the pattern of its seed. */
  reset() {
    const { locked, generator } = this._instrument.state;
    this._phrase = null;
    if (!locked && generator.variation !== 'keep') this._regenerate({ clearEdits: false });
  }

  _regenerate({ clearEdits, cycle = 0 }) {
    const state = this._instrument.state;
    const { key, progression } = resolveContext(state, this._song);
    const frozen = clearEdits ? [] : state.edited;
    const { pattern, phrase } = generatePattern({ key, progression, options: state.generator }, { cycle, previous: { pattern: state.pattern, phrase: this._phrase }, frozen });
    this._phrase = phrase;
    this._instrument.patternStore.set(pattern);
    this._instrument.setEdited(sanitizeEdited(frozen, pattern.bars));
  }

  _fitToProgression() {
    const state = this._instrument.state;
    const { progression } = resolveContext(state, this._song);
    if (state.pattern.bars === progression.length) return;
    this._instrument.patternStore.edit((pattern) => pattern.resize(progression.length));
    this._instrument.setEdited(state.edited);
  }
}
