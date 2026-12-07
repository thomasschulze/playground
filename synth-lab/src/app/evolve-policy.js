// The "evolve" behaviour in one place: how often the sequencer pattern is varied and how strongly.
// The EvolvingSource asks it `evolve()` on the audio clock; the AppController tells it which key to stay in.

import { evolvePattern, generatorPool } from '../domain/generators.js';
import { randomSeed as newSeed } from '../domain/rng.js';

export const EVOLVE_EVERY_BARS = 2;
export const EVOLVE_PROBABILITY = 0.25;

export class EvolvePolicy {
  /**
   * @param {object} deps
   * @param {import('./pattern-store.js').PatternStore} deps.patternStore  the pattern that gets varied
   * @param {import('../domain/generators.js').GeneratorOptions} deps.key  the key (root, scale, octaves) new notes are drawn from
   * @param {() => number} [deps.randomSeed]  returns a fresh seed per variation (injectable for tests)
   */
  constructor({ patternStore, key, randomSeed = newSeed }) {
    this._patternStore = patternStore;
    this._randomSeed = randomSeed;
    this.everyBars = EVOLVE_EVERY_BARS;
    this.probability = EVOLVE_PROBABILITY;
    this.setKey(key);
  }

  /** Where new notes come from from now on. @param {import('../domain/generators.js').GeneratorOptions} key */
  setKey(key) {
    this._pool = generatorPool(key);
  }

  /** Replaces the pattern with a varied copy of itself. */
  evolve() {
    this._patternStore.set(evolvePattern(this._patternStore.get(), {
      pool: this._pool,
      seed: this._randomSeed(),
      probability: this.probability,
    }));
  }
}
