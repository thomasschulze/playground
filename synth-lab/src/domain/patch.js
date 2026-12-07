// The patch file: one instrument's voice and effects, as JSON a person can save and load. The format lives here, not in a
// view, so every route that loads a patch validates it the same way.

import { sanitizeSynthParams } from './synth-params.js';
import { sanitizeFxParams } from './fx-params.js';

export const PATCH_FORMAT = 'synth-lab-patch';

/** Thrown for data that is not a patch file. */
export class PatchFormatError extends Error {
  constructor(message = 'That file is not a Synth Lab patch.') {
    super(message);
    this.name = 'PatchFormatError';
  }
}

/** @typedef {{params: import('./synth-params.js').SynthParams, fx: import('./fx-params.js').FxParams|null}} Patch  `fx` is null when the file has no effects */

/** The JSON of a patch. @param {{params: import('./synth-params.js').SynthParams, fx: import('./fx-params.js').FxParams}} state */
export const serializePatch = ({ params, fx }) => ({ format: PATCH_FORMAT, params, fx });

/**
 * Reads a patch from parsed JSON. The values are repaired (unknown keys dropped, bad values defaulted); the shape is checked.
 * @param {any} data
 * @returns {Patch}
 * @throws {PatchFormatError} when `data` is not a patch file
 */
export function parsePatch(data) {
  if (data?.format !== PATCH_FORMAT || typeof data.params !== 'object' || data.params === null) throw new PatchFormatError();
  return {
    params: sanitizeSynthParams(data.params),
    fx: data.fx && typeof data.fx === 'object' ? sanitizeFxParams(data.fx) : null,
  };
}
