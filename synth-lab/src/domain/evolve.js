// "Evolve": a varied copy of a pattern. Each step is touched with some probability; a touched step moves its note to a
// neighbouring note of the key, flips its accent or slide flag, or (rarely) its gate. Bars that are frozen stay as they are.

import { createRng, chance, pick, pickWeighted, randomInt } from './rng.js';
import { clamp } from './math.js';
import { STEPS_PER_CYCLE } from './timing.js';
import { noteToMidi, scalePool } from './theory.js';
import { rangeDef, selectDef, toggleDef, sanitizeSet, patchSet, defaultsOf, findDef } from './param-def.js';

export const EVOLVE_EVERY_BARS_CHOICES = Object.freeze([1, 2, 4, 8]);

/**
 * @typedef {object} EvolveSettings
 * @property {boolean} enabled
 * @property {number} everyBars    one of EVOLVE_EVERY_BARS_CHOICES
 * @property {number} probability  0..1, chance that each step is touched
 */

/** @type {readonly import('./param-def.js').ParamDef[]} */
export const EVOLVE_PARAMS = Object.freeze([
  toggleDef('enabled', 'Evolve', false),
  selectDef('everyBars', 'Evolve every', EVOLVE_EVERY_BARS_CHOICES, 2, { unit: 'bars', optionLabels: { 1: '1 bar' } }),
  rangeDef('probability', 'Evolve amount', 0, 1, 0.01, 0.25),
]);

export const defaultEvolveSettings = () => /** @type {EvolveSettings} */ (defaultsOf(EVOLVE_PARAMS));

/** @returns {EvolveSettings} */
export const sanitizeEvolve = (data) => /** @type {EvolveSettings} */ (sanitizeSet(EVOLVE_PARAMS, data));

/** Applies a patch strictly (see `patchSet` in param-def.js). @param {EvolveSettings} current @param {Partial<EvolveSettings>} patch @returns {EvolveSettings} */
export const patchEvolve = (current, patch) => /** @type {EvolveSettings} */ (patchSet(EVOLVE_PARAMS, current, patch));

/**
 * @param {import('./step-pattern.js').StepPattern} pattern
 * @param {object} settings
 * @param {import('./theory.js').Key} settings.key
 * @param {number} settings.octave  the instrument's octave offset: new notes come from the key around that register
 * @param {number} [settings.seed=1]  the result depends on `seed` only
 * @param {number} [settings.probability]  0..1 (0 returns an identical copy); default: the default of `EVOLVE_PARAMS`
 * @param {boolean[]} [settings.frozen]  bars (by index) that must not change
 * @returns {import('./step-pattern.js').StepPattern}
 */
export function evolvePattern(pattern, { key, octave, seed = 1, probability = findDef(EVOLVE_PARAMS, 'probability').default, frozen = [] }) {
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
    else result.set(step, { on: !current.on, note: current.on ? current.note : randomNote, lengthSteps: 1 });
  }
  return result;
}
