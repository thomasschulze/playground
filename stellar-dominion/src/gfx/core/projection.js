// World → screen projection rules shared by every world drawer.
import { TILE, ALTITUDE_DRAW_FACTOR } from '../../data/constants.js';

/**
 * Upward screen offset (px) for something flying at altitude `z` (tiles).
 * The one rule for units, projectiles and their particles – the sim's picking uses the
 * same ALTITUDE_DRAW_FACTOR, so what you see is what you click and what gets hit.
 */
export function altitudePx(z) {
  return (z || 0) * TILE * ALTITUDE_DRAW_FACTOR;
}
