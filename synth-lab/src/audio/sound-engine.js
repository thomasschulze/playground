// The contract the player and the keyboard program against. SynthEngine implements it; tests use fakes.

/**
 * A note ready to be played by a SoundEngine.
 * @typedef {object} PlayableNote
 * @property {string} note       canonical note name, e.g. "C#4"
 * @property {number} duration   seconds the note is held before its release starts
 * @property {number} [time]     start time in AudioContext seconds; omit to start now
 * @property {number} [velocity] 0..1, default 0.8
 */

/**
 * @typedef {object} SoundEngine
 * @property {(note: PlayableNote) => void} playNote  schedules one note of fixed length
 * @property {(note: string, options?: {velocity?: number}) => void} noteOn
 *   starts a note that sounds until noteOff. It takes the pitch positionally, like `noteOff`, because a held note has
 *   no `time` or `duration`; `playNote` takes an object because a scheduled note has four fields.
 * @property {(note: string) => void} noteOff
 * @property {() => void} releaseAll
 * @property {() => void} dispose  releases every audio node; the engine cannot be used afterwards
 */

export {};
