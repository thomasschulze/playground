/**
 * Deterministic seeded PRNG (mulberry32). The simulation must only use this,
 * never Math.random, so that missions replay identically for a given seed.
 */
export class Rng {
  /** @param {number} seed */
  constructor(seed) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  /** @returns {number} float in [0, 1) */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** @returns {number} float in [a, b) */
  range(a, b) {
    return a + (b - a) * this.next();
  }

  /** @returns {number} integer in [a, b] (inclusive) */
  int(a, b) {
    return a + Math.floor(this.next() * (b - a + 1));
  }

  /** @template T @param {T[]} arr @returns {T} */
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** @param {number} p probability 0..1 */
  chance(p) {
    return this.next() < p;
  }

  /**
   * Weighted pick.
   * @template T @param {Array<[T, number]>} entries [value, weight]
   * @returns {T|null}
   */
  weighted(entries) {
    let total = 0;
    for (const [, w] of entries) total += w;
    if (total <= 0) return null;
    let r = this.next() * total;
    for (const [v, w] of entries) {
      r -= w;
      if (r < 0) return v;
    }
    return entries[entries.length - 1][0];
  }
}

/** Mix two integers into a new seed. */
export function mixSeed(a, b) {
  let h = Math.imul((a >>> 0) ^ 0x85ebca6b, 0xc2b2ae35) ^ Math.imul(b >>> 0, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}
