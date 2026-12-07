// The "evolve" behaviour of one instrument: when the Track asks (every few bars, see Track.onBar), the step pattern is
// replaced by a varied copy drawn from the key it plays in. Bars edited by hand and locked instruments are left alone.

import { evolvePattern } from '../domain/evolve.js';
import { resolveContext } from '../domain/instrument-state.js';
import { randomSeed as newSeed } from '../domain/rng.js';

export class EvolvePolicy {
  /**
   * @param {object} deps
   * @param {import('./instrument.js').Instrument} deps.instrument  its pattern is varied; its evolve settings give the strength
   * @param {() => import('../domain/instrument-state.js').Harmony} deps.songHarmony  the key of a linked instrument
   * @param {() => number} [deps.randomSeed]  returns a fresh seed per variation (injectable for tests)
   */
  constructor({ instrument, songHarmony, randomSeed = newSeed }) {
    this._instrument = instrument;
    this._songHarmony = songHarmony;
    this._randomSeed = randomSeed;
  }

  /** Replaces the pattern with a varied copy of itself (does nothing while the instrument is locked). */
  evolve() {
    const instrument = this._instrument;
    if (instrument.get('locked')) return;
        const store = instrument.store;
    const edited = store.edited;
    store.replace(evolvePattern(store.copy(), {
      key: resolveContext({ linked: instrument.get('linked'), key: instrument.get('key'), progression: instrument.get('progression') }, this._songHarmony()).key,
      octave: instrument.get('generatorOptions').octave,
      seed: this._randomSeed(),
      probability: instrument.get('evolveSettings').probability,
      frozen: edited,
    }), edited);
  }
}
