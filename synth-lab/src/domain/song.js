// Song-wide performance settings: the intensity the music is played at and the swing of the groove. Their ranges are defined
// once, here, as ParamDefs: the sanitisers, the session setters and the sliders of the UI all follow them.

import { rangeDef, sanitizeValue } from './param-def.js';

/** How hard the song is played: instruments whose threshold is above it fall silent. */
export const INTENSITY_DEF = rangeDef('intensity', 'Intensity', 0, 1, 0.01, 1);
/** Swing: how far every second sixteenth is delayed, as a fraction of a step (0.5 = half a step). */
export const SWING_DEF = rangeDef('swing', 'Swing', 0, 0.5, 0.01, 0);
export const MAX_SWING = SWING_DEF.max;

/** @returns {number} 0..1 */
export const sanitizeIntensity = (value) => sanitizeValue(INTENSITY_DEF, value);

/** @returns {number} 0..MAX_SWING */
export const sanitizeSwing = (value) => sanitizeValue(SWING_DEF, value);

/** Does an instrument that plays "only from `minIntensity`" play at `intensity`? (0 = always.) */
export const passesIntensity = (minIntensity, intensity) => minIntensity <= intensity;
