# Synth Lab

A tweakable polyphonic synthesizer in the browser, built on **Tone.js**, with a 16-step sequencer, live-coded **Strudel** patterns, **Tonal** for music theory, and seeded generators that write patterns for the synth.

## Run

```sh
cd synth-lab
npm install
npm run dev        # http://localhost:5173
npm run build      # static bundle in dist/
npm run preview    # serve dist/
npm test           # node --test, no browser needed
```

Audio starts after your first click (Play, a key, a sequencer cell): browsers keep audio suspended until a user gesture.
A single `AudioContext ... suspended` console warning at page load is expected; it comes from Tone's vibrato LFO being created before that gesture.

## What you can do

- **Synth**: oscillator (wave, unison voices and spread, detune, glide), amp and filter envelopes, filter (type, slope, cutoff, resonance, envelope amount), vibrato, distortion, chorus, delay, reverb, master volume. Double-click a slider to reset it. Six presets, Randomize, Reset, save/load a patch as JSON.
- **Keyboard**: on-screen piano or computer keys `A W S E D F T G Y H U J K O L P ;`, `Z`/`X` shift the octave.
- **Step sequencer**: piano-roll grid, 16 steps per bar, rows follow the chosen key and scale. Click a note name to hear it.
- **Strudel**: write mini-notation or full Strudel code (`note("c3 [e3,g3] ~ <a3 b3>")`, `n("0 2 4").scale("C3:minor")`, `stack(...)`, `.every()`, `.degradeBy()` ...). `Ctrl+Enter` evaluates. If the code is broken, the last working pattern keeps playing. Strudel's `note`, `n` and `gain`/`velocity` fields drive the synth; sample names (`s`) are ignored because the synth is the only sound source.
- **Generative**: melody, bassline, arpeggio and Euclidean generators (root, scale, octave range, density, seed) that fill the sequencer or write Strudel code; seeded chord progressions via Tonal roman numerals; an *Evolve* option that mutates the sequencer pattern every 2 bars.
- Everything is saved in `localStorage`.

## How it fits together

```
src/
  domain/    pure logic: no DOM, no Tone, no Strudel (Tonal only in theory.js)
    timing.js (cycle/step/bpm model)  math.js  rng.js  source-ids.js
    theory.js  note-event.js  step-pattern.js  generators.js  progression.js
    synth-params.js (the parameter schema)  presets.js
  sources/   things that produce notes: anything with eventsBetween(fromCycle, toCycle)
    step-source.js      PatternStore -> NoteEvents
    strudel-source.js   Strudel code -> NoteEvents   (the only Strudel package import)
    evolving-source.js  decorator: changes the material every N bars
    strudel-notation.js strudel-examples.js   everything that knows Strudel's syntax
  audio/     Tone lives here only; Tone is injected, so tests use a fake
    synth-engine.js  PolySynth(MonoSynth) -> vibrato -> distortion -> chorus -> delay -> reverb -> volume -> limiter -> soft clip
    sound-engine.js  the SoundEngine contract (typedefs)    synth-mapping.js  params -> Tone options
    player.js        Transport tick every step, asks each enabled source for that slice, plays the notes
  app/       application logic without audio or DOM, all collaborators injected
    pattern-store.js   the single owner of the sequencer pattern (get / set / edit / subscribe)
    session-store.js   the persisted schema (hydrate / serialize) and the debounced writer (flush on page hide)
    evolve-policy.js   how often and how strongly the sequencer pattern is varied
    app-controller.js  play, enable sources, generate, persistence triggers; publishes AppEvents to the panels
  infra/     local-store.js: localStorage adapter
  ui/        one small panel per file, generated from the schema where possible
  main.js    composition root: constructs, wires, appends
```

Dependencies point one way: `ui -> app -> sources/audio -> domain`, and `main.js` wires them.

The timing model is shared by every source: **one cycle is one 4/4 bar** (`domain/timing.js`). The step sequencer maps step `i` to cycle position `i/16`, and Strudel's own cycles line up with it. The `Player` does not know where notes come from, so a new source (MIDI file, another generator) only needs `eventsBetween`. Registering one is a one-line change in `main.js` plus an entry in `domain/source-ids.js` (id and label), which the header toggles, the "send to" menu and persistence loop over; a source that should also receive generated patterns needs its own branch in `AppController.generate`. Each source owns its own pattern state; the player owns which sources are on; the engine owns the sound patch.

The synth UI is generated from `PARAM_GROUPS` in `domain/synth-params.js`. Adding a parameter means adding one line there and one mapping line in `audio/synth-mapping.js`; the slider, sanitising, randomizer and persistence follow. Slider labels are relative to their group ("Cutoff" in "Filter"); the accessible name is `${group.label} ${def.label}`.

The generators are a registry in `domain/generators.js` (`GENERATORS`): each kind lists the options it reads, and the generator panel hides the fields a kind ignores. `density` means the share of the 16 steps that carry a note.

### UI conventions

Callbacks are named `onXChange` / `onXRequest` / `onXToggle` and fire **only for user input**. Programmatic methods (`setPlaying`, `setPlayhead`, `loadCode`, ...) never fire them, so state can be pushed into a panel without feedback loops. Panels with window listeners return `dispose()`.

### Error policy

- **Programmer errors throw**, and a lookup of an unknown id or kind is always a `RangeError`: unknown preset, generator kind, scale, chord, progression mode, generate target, duplicate or unknown source id, an empty evolve pool. `TypeError` is for the wrong kind of value: a non-note or non-finite number given to `StepPattern.add`, a non-numeric tempo. `StepPattern.add` is strict (velocity 0..1, whole-step length 1..16); only `fromJSON` repairs bad numbers.
- **Silent normalisation happens only at I/O boundaries**: loading saved state (`hydrateSession`), `StepPattern.fromJSON`, `sanitizeParams` / `sanitizeGeneratorOptions` for values coming from the UI or files, and NaN or out-of-range numbers coming out of user Strudel code (`createNoteEvent`). Imported patch files must say `format: "synth-lab-patch"`, anything else is reported to the user.
- **User code never throws into the audio clock**: `StrudelSource.evaluate` returns `{ok, error}` and keeps the previous pattern; a source that throws while playing is reported through `onSourceError` and the others keep playing, and a sound-engine failure goes to `onEngineError`. Each is reported once and again only after it recovered, so a persistent failure does not flood the toast every sixteenth note.
- **User gestures never leave an unhandled rejection**: if audio cannot start, `togglePlay` and `auditionNote` publish an `error` event (shown as a toast) and the keyboard panel calls its `onError`. A second Play click while audio is still starting is ignored.
- **Cancelling is not an error**: closing the patch file dialog resolves `pickJsonFile()` with `null` and nothing is shown.
- **Unavailable storage is not an error**: `createLocalStore` resolves `localStorage` lazily inside its guard (reading it can throw a `SecurityError`) and falls back to a no-op store.
- **Leaving the page**: `pagehide` / `visibilitychange` flush a pending save (`SessionStore.flush`); `pagehide` also disposes the controller, player and panels unless the page may come back from the back/forward cache.

## Licence note

Strudel (`@strudel/*`) is licensed **AGPL-3.0-or-later**. Using it in this app means a deployed version of the app must offer its source under compatible terms. Tone.js and Tonal are MIT.
