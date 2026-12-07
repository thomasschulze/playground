// The "evolve" behaviour of one instrument: when its EvolvingSource asks, the step pattern is replaced by a varied copy
// drawn from the key it plays in. Bars edited by hand and locked instruments are left alone.

import { evolvePattern } from '../domain/evolve.js';
import { resolveContext } from '../domain/instrument-defaults.js';
import { randomSeed as newSeed } from '../domain/rng.js';

export class EvolvePolicy {
  /**
   * @param {object} deps
   * @param {import('./instrument.js').Instrument} deps.instrument  its pattern is varied; its evolve settings give the strength
   * @param {import('./song-state.js').SongState} deps.song  the key of a linked instrument
   * @param {() => number} [deps.randomSeed]  returns a fresh seed per variation (injectable for tests)
   */
  constructor({ instrument, song, randomSeed = newSeed }) {
    this._instrument = instrument;
    this._song = song;
    this._randomSeed = randomSeed;
  }

  /** Replaces the pattern with a varied copy of itself (does nothing while the instrument is locked). */
  evolve() {
    const state = this._instrument.state;
    if (state.locked) return;
    this._instrument.patternStore.set(evolvePattern(state.pattern, {
      key: resolveContext(state, this._song).key,
      octave: state.generator.octave,
      seed: this._randomSeed(),
      probability: state.evolve.probability,
      frozen: state.edited,
    }));
  }
}
