// Generates the step pattern of one instrument: when the user presses Generate or changes a setting, when the key or the
// progression it plays over changes, and at the start of each pass through the progression while its variation is
// "fresh" or "vary". Bars the user edited by hand are kept until Generate is pressed again; a locked instrument is never
// regenerated (it is only stretched or cut to the progression's length).

import { generatePattern } from '../domain/pattern-generation.js';
import { resolveContext, sanitizeEdited } from '../domain/instrument-state.js';
import { randomSeed as newSeed } from '../domain/rng.js';

export class PatternGenerator {
  /**
   * @param {object} deps
   * @param {import('./instrument.js').Instrument} deps.instrument
   * @param {() => import('../domain/instrument-state.js').Harmony} deps.songHarmony  the key and progression of a linked instrument
   * @param {() => number} [deps.randomSeed]  fresh seeds for Generate (injectable for tests)
   */
  constructor({ instrument, songHarmony, randomSeed = newSeed }) {
    this._instrument = instrument;
    this._songHarmony = songHarmony;
    this._randomSeed = randomSeed;
    this._phrase = null;
  }

  /**
   * The Generate button: a new seed, a new pattern, and the bars edited by hand are generated again too.
   * @returns {boolean} false (nothing happens) while the instrument is locked
   */
  generate() {
    if (this._instrument.get('locked')) return false;
    this._instrument.setGeneratorOptions({ seed: this._randomSeed() });
    this._regenerate({ clearEdits: true });
    return true;
  }

  /**
   * Something the pattern depends on changed (an option, the key, the progression, the link): generate again from the
   * same seed, keeping the bars edited by hand. A locked instrument keeps its notes and only follows the progression's length.
   */
  retune() {
    if (this._instrument.get('locked')) this._instrument.store.resize(this._context().progression.length);
    else this._regenerate({ clearEdits: false });
  }

  /** A new pass through the progression starts (`passIndex` >= 1): vary the pattern as the variation option says. */
  onPassStart(passIndex) {
    if (this._instrument.get('locked') || this._instrument.get('generatorOptions').variation === 'keep') return;
    this._regenerate({ clearEdits: false, passIndex });
  }

  /** Playback starts over: a varying instrument goes back to the pattern of its seed. */
  reset() {
    this._phrase = null;
    if (!this._instrument.get('locked') && this._instrument.get('generatorOptions').variation !== 'keep') this._regenerate({ clearEdits: false });
  }

  _context() {
    const i = this._instrument;
    return resolveContext({ linked: i.get('linked'), key: i.get('key'), progression: i.get('progression') }, this._songHarmony());
  }

  _regenerate({ clearEdits, passIndex = 0 }) {
    const { key, progression } = this._context();
    const store = this._instrument.store;
    const frozen = clearEdits ? [] : store.edited;
    const { pattern, phrase } = generatePattern({ key, progression, options: this._instrument.get('generatorOptions') },
      { passIndex, previous: { pattern: store.view, phrase: this._phrase }, frozen });
    this._phrase = phrase;
    store.replace(pattern, sanitizeEdited(frozen, pattern.bars));
  }
}
