// The contracts between the application and the sound it makes. The classes in audio/ implement them (that is the only thing
// audio/ takes from here, as types); the controller and the tests use them and fakes of them. Nothing in this file runs.

/** @typedef {import('../domain/note-event.js').PlayableNote} PlayableNote */

/**
 * What the Player needs from an instrument's sound.
 * @typedef {object} SoundEngine
 * @property {(note: PlayableNote) => void} playNote  schedules one note
 * @property {() => void} releaseAll                  closes the gate now
 */

/**
 * The strip state a channel is given: the mixer's fader and pan and whether the channel is heard at all.
 * @typedef {object} ChannelMix
 * @property {number} volumeDb
 * @property {number} pan
 * @property {boolean} audible  the result of mute and solo over all channels
 */

/**
 * The sound of one instrument: a SoundEngine that can also be re-parameterised and metered.
 * @typedef {SoundEngine & {
 *   applyParams: (params: import('../domain/synth-params.js').SynthParams) => void,
 *   applyFx: (fx: import('../domain/fx-params.js').FxParams, bpm: number) => void,
 *   applyMixer: (mix: ChannelMix) => void,
 *   level: () => number,
 *   ready?: Promise<unknown>,
 *   dispose: () => void,
 * }} Channel
 *   `applyFx` re-derives every synced time from `bpm`; `level` is the output level 0..1 (for meters); `ready` (when present)
 *   resolves once the reverb's impulse response matches the latest settings (offline rendering waits for it)
 */

/**
 * What a channel needs to connect to a master bus.
 * @typedef {object} MasterInput
 * @property {any} input  a Tone node
 */

/**
 * The master bus every channel feeds.
 * @typedef {MasterInput & {setVolume: (db: number) => void, level: () => number, dispose: () => void}} Master
 */

export {};
