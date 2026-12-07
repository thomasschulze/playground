// Seeded random helpers. `createRng(seed)` is deterministic: every generator draws from an Rng,
// so its output depends only on the seed. `randomSeed()` at the bottom is the one non-deterministic helper.

/** @typedef {() => number} Rng  returns a float in [0, 1) and advances its state on every call */

/** @returns {Rng} a mulberry32 generator */
export function createRng(seed = 1) {
  let s = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const chance = (rng, probability) => rng() < probability;

/** Integer in [min, max] (inclusive). */
export const randomInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

export const pick = (rng, items) => items[Math.floor(rng() * items.length)];

/** Pick one of `items` with the matching `weights` (non-negative, not all zero). */
export function pickWeighted(rng, items, weights) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

/** NOT deterministic: a fresh seed for "give me something new" buttons. */
export function randomSeed() {
  return Math.floor(Math.random() * 1e9) + 1;
}

/** The seed of the `index`-th variation of `seed`: index 0 is the seed itself, so the first take is the seed's own music. */
export const variationSeed = (seed, index) => (index === 0 ? seed : (Math.imul(seed | 0, 0x9e3779b1) + Math.imul(index, 0x85ebca6b)) >>> 0 || 1);

/** A repeatable pseudo-random number in [0, 1) for (`seed`, `index`): the same pair always gives the same number. */
export const hashUnit = (seed, index) => createRng((Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0)();
