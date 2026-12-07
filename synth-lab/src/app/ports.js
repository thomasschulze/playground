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
 *   dispose: () => void,
 * }} Channel
 *   `applyFx` re-derives every synced time from `bpm`; `level` is the output level 0..1 (for meters)
 */

/**
 * What a channel needs to connect to a master bus.
 * @typedef {object} MasterInput
 * @property {any} input  a Tone node
 */

/**
 * One voice of the arrangement as the Player sees it: what to play, what plays it, and what to do at the start of each bar.
 * @typedef {object} LaneSpec
 * @property {import('../domain/note-event.js').NoteSource} source
 * @property {SoundEngine} engine
 * @property {(bar: number) => void} [onBar]  called at the start of every bar (counted from the start of playback) before `source` is asked
 */

/**
 * What the Player publishes (see `PlayerPort.subscribe`).
 *  - `{type: 'bar', bar}`: the transport reached the start of bar `bar` (counted from the start of playback). It comes from the
 *    audio clock itself, after the lanes have played, so it works in a hidden tab; whatever has to happen at a bar line happens here.
 *  - `{type: 'step', step, bar}`: near the time step `step` of the bar sounds. DISPLAY ONLY (it rides the animation frames, which
 *    pause in a hidden tab): it must not change the music or end the song.
 *  - `{type: 'error', laneId, stage, error}`: a lane failed in `stage` 'bar' (its onBar), 'source' (its source) or 'engine' (its sound
 *    engine). A failure is reported ONCE per lane and stage and stays quiet while it keeps happening; it is reported again after
 *    that stage has worked and then fails anew. A failing tick never stops the transport.
 * @typedef {{type: 'bar', bar: number} | {type: 'step', step: number, bar: number}
 *   | {type: 'error', laneId: string, stage: 'bar'|'source'|'engine', error: Error}} PlayerEvent
 */

/**
 * The part of the Player the controller uses.
 * @typedef {object} PlayerPort
 * @property {boolean} isPlaying
 * @property {boolean} isStarting  true while `start()` is waiting for the audio to be allowed
 * @property {() => Promise<void>} start  begins playback from the start; a `stop()` that arrives while it waits wins
 * @property {() => void} stop
 * @property {(bpm: number) => void} setBpm    takes a validated tempo (see `BPM_DEF`)
 * @property {(swing: number) => void} setSwing  takes a validated swing (see `SWING_DEF`)
 * @property {(listener: (event: PlayerEvent) => void) => () => void} subscribe  returns the unsubscribe function
 */

/**
 * The master bus every channel feeds.
 * @typedef {MasterInput & {setVolume: (db: number) => void, level: () => number, dispose: () => void}} Master
 */

export {};
