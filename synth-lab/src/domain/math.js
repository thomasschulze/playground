export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** `value` when it is a finite number, otherwise `fallback`. (Strings and null are not numbers here.) */
export const finiteOr = (value, fallback) => (Number.isFinite(value) ? value : fallback);
