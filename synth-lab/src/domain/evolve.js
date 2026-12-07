// "Evolve": a varied copy of a pattern. Each step is touched with some probability; a touched step moves its note to a
// neighbouring note of the key, flips its accent or slide flag, or (rarely) its gate. Bars that are frozen stay as they are.

import { createRng, chance, pick, pickWeighted, randomInt } from './rng.js';
import { clamp } from './math.js';
import { STEPS_PER_CYCLE } from './timing.js';
import { noteToMidi, scalePool } from './theory.js';

/**
 * @param {import('./step-pattern.js').StepPattern} pattern
 * @param {object} settings
 * @param {import('./theory.js').Key} settings.key
 * @param {number} settings.octave  the instrument's octave offset: new notes come from the key around that register
 * @param {number} [settings.seed=1]  the result depends on `seed` only
 * @param {number} [settings.probability=0.2]  0..1 (0 returns an identical copy)
 * @param {boolean[]} [settings.frozen]  bars (by index) that must not change
 * @returns {import('./step-pattern.js').StepPattern}
 */
export function evolvePattern(pattern, { key, octave, seed = 1, probability = 0.2, frozen = [] }) {
  const pool = scalePool(key, octave);
  const poolMidi = pool.map(noteToMidi);
  const nearestIndex = (note) => {
    const midi = noteToMidi(note);
    return poolMidi.reduce((best, m, i) => (Math.abs(m - midi) < Math.abs(poolMidi[best] - midi) ? i : best), 0);
  };
  const rng = createRng(seed);
  const result = pattern.clone();
  for (let step = 0; step < result.length; step++) {
    // every random number is drawn whether or not the bar is frozen, so freezing a bar does not change the other bars
    const touched = chance(rng, probability);
    const action = pickWeighted(rng, ['note', 'accent', 'slide', 'gate'], [5, 2, 2, 1]);
    const shift = pick(rng, [-2, -1, 1, 2]);
    const randomNote = pool[randomInt(rng, 0, pool.length - 1)];
    if (!touched || frozen[Math.floor(step / STEPS_PER_CYCLE)] === true) continue;
    const current = result.step(step);
    if (action === 'note') result.set(step, { note: pool[clamp(nearestIndex(current.note) + shift, 0, pool.length - 1)] });
    else if (action === 'accent') result.set(step, { accent: !current.accent });
    else if (action === 'slide') result.set(step, { slide: !current.slide });
    else result.set(step, { on: !current.on, note: current.on ? current.note : randomNote, len: 1 });
  }
  return result;
}

/**
 * The note one pool position above (`direction` 1) or below (-1) `note`. A note outside the pool (e.g. after a key change)
 * moves to the nearest pool note in that direction; at either end of the pool it stays at the end.
 * @param {string[]} pool  notes of the key, lowest first
 * @param {string} note
 * @param {1|-1} direction
 */
export function shiftNote(pool, note, direction) {
  const midi = noteToMidi(note);
  const poolMidi = pool.map(noteToMidi);
  if (direction > 0) return pool[poolMidi.findIndex((m) => m > midi)] ?? pool[pool.length - 1];
  const below = poolMidi.map((m, i) => (m < midi ? i : -1)).filter((i) => i >= 0);
  return pool[below.length > 0 ? below[below.length - 1] : 0];
}
