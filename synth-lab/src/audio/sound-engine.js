// The contracts between the audio layer and the rest of the app. The classes in this folder implement them; tests use fakes.

/**
 * A note ready to be played by a voice.
 * @typedef {object} PlayableNote
 * @property {string} note       canonical note name, e.g. "C#2"
 * @property {number} duration   seconds the gate stays open (for a slid chain: through its last note)
 * @property {number} [time]     start in AudioContext seconds; omit to start now
 * @property {number} velocity   0..1, base loudness
 * @property {number} accent     0..1, strength of the accent
 * @property {boolean} slide     glide in from the previous note instead of re-opening the gate
 */

/**
 * What the Player needs from an instrument's sound.
 * @typedef {object} SoundEngine
 * @property {(note: PlayableNote) => void} playNote  schedules one note
 * @property {() => void} releaseAll                  closes the gate now
 */

/**
 * What the app layer needs from the sound of one instrument: its voice plus its channel strip.
 * @typedef {object} Channel
 * @property {(note: PlayableNote) => void} playNote
 * @property {() => void} releaseAll
 * @property {(params: import('../domain/synth-params.js').SynthParams) => void} applyParams
 * @property {(fx: import('../domain/fx-params.js').FxParams, bpm: number) => void} applyFx  re-derives every synced time from `bpm`
 * @property {(mixer: {volumeDb: number, pan: number, audible: boolean}) => void} applyMixer
 * @property {() => number} level  current output level 0..1 (for meters)
 * @property {() => void} dispose
 */

/**
 * The master bus every channel feeds.
 * @typedef {object} Master
 * @property {(db: number) => void} setVolume
 * @property {() => number} level  current output level 0..1
 * @property {() => void} dispose
 */

export {};
