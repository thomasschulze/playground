// Pure derivation of the concrete delay and reverb settings from an FxParams and the header tempo.

import { syncedSeconds, syncedDecaySeconds } from '../domain/tempo-sync.js';

/** Longest delay time the delay line is built for (seconds). */
export const MAX_DELAY_SECONDS = 4;

/**
 * @param {import('../domain/fx-params.js').FxParams} fx
 * @param {number} bpm  the header tempo
 * @returns {{delayTime: number, delayFeedback: number, delayTone: number, delaySend: number,
 *   reverbDecay: number, reverbPreDelay: number, reverbSend: number}}  times in seconds
 */
export function toFxSettings(fx, bpm) {
  return {
    delayTime: Math.min(MAX_DELAY_SECONDS, fx.delaySync ? syncedSeconds(fx.delayDivision, bpm) : fx.delayTimeMs / 1000),
    delayFeedback: fx.delayFeedback,
    delayTone: fx.delayTone,
    delaySend: fx.delayMix,
    reverbDecay: fx.reverbSync ? syncedDecaySeconds(fx.reverbLength, bpm) : fx.reverbDecay,
    reverbPreDelay: fx.reverbSync ? syncedSeconds(fx.reverbPreDivision, bpm) : fx.reverbPreDelayMs / 1000,
    reverbSend: fx.reverbMix,
  };
}
