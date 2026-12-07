// Song-wide performance settings: the intensity the music is played at and the swing of the groove.

import { clamp, finiteOr } from './math.js';

const DEFAULT_INTENSITY = 1;
/** A swing of 0.5 delays every second sixteenth by half a step. */
export const MAX_SWING = 0.5;

/** @returns {number} 0..1 */
export const sanitizeIntensity = (value) => clamp(finiteOr(value, DEFAULT_INTENSITY), 0, 1);

/** @returns {number} 0..MAX_SWING */
export const sanitizeSwing = (value) => clamp(finiteOr(value, 0), 0, MAX_SWING);

/** Does an instrument that plays "only from `minIntensity`" play at `intensity`? (0 = always.) */
export const passesIntensity = (minIntensity, intensity) => minIntensity <= intensity;
