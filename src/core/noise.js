import { hash2 } from './rng.js';
const smooth = (t) => t * t * (3 - 2 * t);
/** Weicher Value-Noise im Bereich 0..1. */
export function vnoise(x, y, scale, seed = 0) {
  const fx = x / scale, fy = y / scale;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = smooth(fx - x0), ty = smooth(fy - y0);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed), c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}
export const fbm = (x, y, scale, seed = 0) => vnoise(x, y, scale, seed) * 0.6 + vnoise(x, y, scale / 2, seed + 7) * 0.3 + vnoise(x, y, scale / 4, seed + 13) * 0.1;
