export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** `value` when it is a finite number, otherwise `fallback`. (Strings and null are not numbers here.) */
export const finiteOr = (value, fallback) => (Number.isFinite(value) ? value : fallback);

/** @returns {number} `value` itself @throws {TypeError} unless it is a finite number */
export function requireFinite(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number, got ${JSON.stringify(value)}`);
  return value;
}

/** @returns {boolean} `value` itself @throws {TypeError} unless it is a boolean */
export function requireBoolean(value, name) {
  if (typeof value !== 'boolean') throw new TypeError(`${name} must be a boolean, got ${JSON.stringify(value)}`);
  return value;
}

/** @returns {Function} `value` itself @throws {TypeError} unless it is a function */
export function requireFunction(value, name) {
  if (typeof value !== 'function') throw new TypeError(`${name} must be a function, got ${typeof value}`);
  return value;
}
