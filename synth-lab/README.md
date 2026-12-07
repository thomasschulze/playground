# Synth Lab

Three generative acid instruments in the browser. Each **instrument** is a multi-bar step sequencer with the full generative toolset of Music Lab and the 303-style synth it drives, in one object: flip between its *Sequencer* face and its *Synth* face, arrange them in a song form, mix the three in a small mixer, and let them evolve while they play. Built on **Tone.js**, with **Tonal** for music theory and optional **Strudel** patterns for the advanced user. The interface follows the quiet, dark look of [Linear](https://linear.app/) (no Linear branding or assets).

## Run

```sh
cd synth-lab
npm install
npm run dev        # http://localhost:5173
npm run build      # static bundle in dist/
npm run preview    # serve dist/
npm test           # node --test, no browser needed
```

Audio starts after your first click or key press (Play, Space, a step): browsers keep audio suspended until a user gesture. A few `AudioContext ... suspended` console warnings at page load are expected; they come from Tone creating its nodes before that gesture. Inter is bundled (`@fontsource-variable/inter`), nothing is loaded from a CDN.

## What you can do

- **Three instruments** — *Bass*, *Lead*, *Arp* — each with its own pattern, key options, sound, effects and channel strip. Select one in the sidebar (`1` `2` `3`), open the **Song** form (`4`) or the **Mixer** (`5`).
- **Sequencer face**: *bar tabs* (Bar 1 … Bar N, with the chord of each bar, a marker on the bar that plays and a dot on a bar you edited by hand), the TB-303 grid for the bar you view (per step: pitch ▲ ▼ within the key, click the note to hear it, gate, **ACC**ent, **SLD** slide; the steps a long note is held through are tinted), the **chord progression** as chips, and the compact **Generate** panel. While playing, *Follow* keeps the view on the playing bar; clicking a tab turns Follow off.
- **Generative control, per instrument** (ported from Music Lab, logic in `domain/music-generators.js` and `domain/pattern-generation.js`; Music Lab itself is not imported):
  - **Seed, Generate, Lock.** *Generate* (`G`, or the dice next to the seed) draws a new random seed and regenerates; typing a seed regenerates from it; the same seed + options + key + progression always gives the same pattern. *Lock* (`L`) freezes the pattern against Generate, Evolve and per-pass variation.
  - **Mode.** *Bass* — a bass rhythm that follows the chord root of every bar (whole, half, eighths, octave jumps, sixteenth pulse, offbeat, gallop, syncopated). *Arpeggio* — up/up-down/broken/random/sparse patterns over two octaves of the bar's triad. *Phrase* — a melodic phrase that spans the whole progression, chord tones on the strong beats (low/high degree in Advanced).
  - **303 layer.** *Accents* is the chance that a note on a strong step (1, 5, 9, 13) is accented, *Slides* the chance that a note glides into a note that follows it directly; both are seeded. *Density* thins Pattern and Arpeggio (each bar keeps its first note) and is Music Lab's density in Phrase mode. *Octave* −3…+3 moves the instrument.
  - **Key and chords.** All ten Music Lab scales plus root. *Link to song* (on by default) makes the instrument follow the song's key, scale and chord progression; switching it off gives the instrument its own root, scale and progression (starting from the song's). Progressions are 1–8 bars (`−` `+`, and ‹ › per bar); **the pattern is as long as its progression: bars × 16 steps**.
  - **Hand edits.** Editing a step marks that bar *edited*: generation (option changes, key or progression changes, per-pass variation, Evolve) leaves it alone until you press *Generate* again, which replaces everything. *Clear* marks all bars as edited.
  - **Intensity.** *From intensity* (0 = always) is the threshold of the instrument; the header's **Intensity** slider (0–100 %, live) silences every instrument whose threshold is above it. The gate sits in the note source, not in the mixer, so mute/solo are unaffected. Defaults: Bass 0, Arp 30 %, Lead 60 %.
  - **Evolve** (`E`) mutates the pattern every 1/2/4/8 bars by an adjustable amount; edited bars and locked instruments are left alone.
  - **Advanced** adds: *Variation* (*Fresh each pass*, *Vary every other pass* keeps the first half and renews the second, *Keep (static)*; a *pass* is one run through the chord progression), *Humanize* (random velocity variation at playback), phrase *Low/High degree*, Evolve every/amount, and the *Steps | Strudel* source switch.
- **Song view** (`4`): the song's root, scale and chord progression, and the **form**: sections of 1–16 bars with a switch per instrument (an instrument plays in a section only when switched on there *and* its intensity threshold passes), move up/down, add/remove, *Standard form* (Music Lab's 4 / 8 / 8 / 4 / 8 bars: Bass opens, the Arp joins, the Lead comes in for the third section, a breakdown with the Arp only, a closing part with Bass and Lead), *Loop from* a section, and *Loop* on/off (off: playback stops at the end). While playing the header shows `Section x/y · Bar n/m` and the row of the playing section is highlighted. Swing (0–50 %, delays every second sixteenth) is global, next to Intensity in the header.
- **Synth face**: the classic 303 controls only — waveform (saw/square), tuning, cutoff, resonance, env mod, decay, accent, slide — plus delay and reverb. The **Advanced** switch (per instrument, remembered) adds oscillator spread, filter type and slope, filter and amp envelopes, drive, LFO (vibrato) rate and depth, the portamento mode. With Strudel selected as the source, Strudel code plays the voice instead of the grid (`gain` 1 is a full accent, `.7` none, in between a partial one; `Ctrl+Enter` evaluates; a broken pattern keeps the last good one playing; *From steps* writes a multi-bar pattern as `cat(...)`, one cycle per bar).
- **Effects with tempo sync**: each instrument has its own delay and reverb. With *Sync to tempo* on, the delay time is a note division (1/2 … 1/16 triplets) and the reverb length and pre-delay are musical values of the header BPM; the card shows the seconds they currently come to. Change the BPM and every synced value follows.
- **Mixer** (`5`): a strip per instrument with delay send, reverb send, pan, vertical fader (dB readout), mute, solo and a level meter, plus the master strip. It shows the same state as the instrument header, so a fader moved in either place moves in both.
- **Header**: transport (`Space`), BPM (type, ± steppers, or drag the "BPM" label; 40–200), the song's key, **Intensity**, **Swing**, the song position, master volume and meter. (On narrow screens Intensity and Swing live at the top of the Song view.)
- **Patches**: *Save patch* / *Load patch* store one instrument's sound (and effects) as JSON.
- Everything is saved in `localStorage` (`synth-lab:v2`) and restored on reload: instruments (including seeds, own keys and progressions, edited bars), the song's key/progression, intensity, swing and form.

### Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / stop |
| `1` `2` `3` | Bass, Lead, Arp |
| `4` / `5` | Song form / Mixer |
| `Q` / `W` | Sequencer face / Synth face |
| `A` | Toggle Advanced controls |
| `G` | Generate a new pattern |
| `E` | Toggle Evolve |
| `L` | Lock / unlock the pattern |
| `M` / `S` | Mute / solo the instrument |
| `?` | Shortcut list (`Esc` closes) |

Shortcuts are ignored while you type in a text field or select, and with Ctrl/Cmd/Alt held. (`Tab` is left to keyboard navigation, so the face switch is `Q`/`W`.)

## How it fits together

```
src/
  domain/    pure logic: no DOM, no Tone, no Strudel (Tonal only in theory.js)
    timing.js (cycle/step model, BPM_DEF, barOf)  math.js (clamp, require*)  rng.js (seeded)  theory.js (10 scales, degrees, chords, shiftNote)
    note-event.js          NoteEvent, PlayableNote, the NoteSource contract (a pure query)
    step-pattern.js        N bars x 16 steps {on, note, accent, slide, lengthSteps}; heldSteps(), glides(), readOnly() view
    param-def.js           ParamDef (range | select | toggle): the one schema for defaults, sanitising, strict patching, knob mapping
    synth-params.js  fx-params.js (+ toFxSettings: params + bpm -> concrete times)  mixer-state.js (mute/solo rules, floorToSilence, the fader and master-volume ParamDefs)
    music-generators.js    Music Lab's bass / arpeggio tables, generatePhrase / varyPhrase
    pattern-generation.js  MODES registry, generatorDef options, generatePattern({key, progression, options}, {passIndex, previous, frozen})
    progression.js (with* edits)  evolve.js  form.js (song form: with* edits, standardForm derived from the registry, remembers which instruments it was made for)  song.js (INTENSITY_DEF, SWING_DEF)
    tempo-sync.js  strudel-examples.js  patch.js (the patch-file format)
    instrument-definitions.js  THE registry: id, name, voice, generator defaults, minIntensity, fx, mixer, form plan; INSTRUMENT_IDS derives from it
    instrument-state.js    SOURCE_KINDS + STEPS_SOURCE/STRUDEL_SOURCE, InstrumentInit (mutable pattern) vs InstrumentState (read-only), default/hydrate/serialize
  sources/   NoteSources: eventsBetween(fromCycle, toCycle) -> NoteEvents, all PURE queries
    step-source.js  strudel-source.js (the only Strudel import)  strudel-notation.js (ACCENT_GAIN / NORMAL_GAIN)
    switching-source.js (Steps | Strudel)  gated-source.js (form + intensity, judged per event by the bar of its onset)
  shared/    emitter.js (listener errors isolated)  timers.js (injectable schedule / cancelTimer)
  audio/     Tone lives here only; Tone is injected, so tests use a fake
    player.js         Transport tick; lanes {source, engine, onBar}; publishes `bar` (transport), `step` (display) and `error`
    acid-voice.js  channel-strip.js  channel.js (InstrumentChannel = voice + strip)  master-bus.js  voice-mapping.js
                      (constructors: Tone first, then ONE options bag)
  app/       application logic without audio or DOM, all collaborators injected
    ports.js           the contracts between app and audio: SoundEngine, Channel, Master, LaneSpec, PlayerEvent, PlayerPort (types only; the controller imports only these)
    instrument.js      one instrument's state (strict setters, announces the changed part); pattern-store.js owns pattern + edited
    track.js           the ONE object views and the controller use for an instrument: reads (get/state/pattern), thin verbs, workflows; its model, generator, policy and Strudel source are private
    pattern-generator.js  evolve-policy.js
    channel-binding.js instrument changes -> audio channel (and the cross-channel mute/solo); initialChannelStates: what a channel is BUILT with
    session-state.js   tempo, key, progression, intensity, swing, form, master volume (one object shared by tracks and controller; fromSaved / toJSON)
    ui-state.js        selected view, face and advanced per instrument       views.js  the one table of views and shortcuts
    session-store.js   persisted schema (synth-lab:v2) + debounced writer
    app-controller.js  transport, song settings, views; the only listener of the Player; AppEvents
  infra/     local-store.js: localStorage adapter
  ui/        one small view per file: app-shell (routes events, coalesces redraws), header, sidebar, instrument-view
             (sequencer-face = step-grid + generate-panel + progression card; synth-face + fx-section + strudel-editor), song-view, progression-editor, mixer-view,
             knob/controls, shortcuts, toast, meter-loop, instrument-theme (colours)
  main.js    composition root
```

Dependencies point one way: `ui -> app -> sources/audio -> domain`; `shared/` is below all of them; `audio/` and the controller meet only through the *types* of `app/ports.js` (the controller imports nothing from `audio/`); `main.js` wires everything. `tests/architecture.test.js` enforces this: it scans the import statements of `src/**/*.js` (tone only in `main.js`, tonal only in `theory.js`, Strudel only in `strudel-source.js`, no DOM in domain/app/sources/audio/shared, the domain imports only the domain, the UI never imports audio, sources, shared or infra).

**Time model.** One *cycle* is one 4/4 bar = 16 steps (`domain/timing.js`); step `i` is cycle position `i/16`, Strudel's cycles line up with it. One run through the chord progression is a *pass* (`passIndex`); "cycle" never means that. Sources are asked for absolute cycle numbers counted from the start of playback; a pattern of `bars` bars repeats every `bars` cycles, and the song form maps the absolute bar to a section.

**The audio clock drives the sound and nothing else.** The `Player` ticks once per step. For each lane it (1) at the first step of a bar calls the lane's `onBar(bar)`, (2) asks the lane's source for the events of the slice (a pure query), (3) plays them on the lane's channel. `onBar` is the one place where the music changes by itself: a new pass varies the pattern, then Evolve lands on top (`Track.onBar` states the order). The Player publishes through `subscribe`: `bar` (the transport reached a bar line; emitted after the lanes played, so it works in a hidden tab — **this is what ends a song that does not loop**), `step` (near the time a step sounds, on the display clock: display only) and per-lane `error`s; listeners are isolated by the emitter, so a throwing view can never cost a note. The `AppController` is the only listener; it republishes `step` as a `playhead` event and `error` as an `error` event, and `app-shell` only *marks* what is out of date and redraws in one animation frame — the audio callback never waits for the DOM.

**State ownership.**

| State | Owner | Changed through | Announced as |
| --- | --- | --- | --- |
| Step pattern + which bars were edited by hand | `PatternStore` (inside `Instrument`) | `editStep`, `replace`, `clear`, `resize` — one operation, one announcement | `pattern` |
| Voice, effects, mixer, generator options, evolve settings, source, lock, link, own key and progression, from-intensity, humanize, Strudel text | `Instrument` | strict setters (`setParams`, `setFx`, …) | the part name |
| Workflows across those (`generate`, `tuneGenerator`, `relink`, `setOwnKey`, `editStep`, `writeStepsAsCode`, `loadPatch`, …) and thin verbs for the plain changes (`setParams`, `toggleMute`, …) | `Track` | its methods | via the instrument |
| Tempo, song key and progression, intensity, swing, form, master volume | `SessionState` | the `AppController` (`SessionState.set*` stores silently; the controller announces and saves) | `bpm`, `key`, …, `master` |
| Selected view, face and Advanced per instrument | `UiState` | its setters (`controller.ui`) | `view`, `face`, `advanced` |
| Instrument → audio channel wiring, cross-channel mute/solo | `ChannelBinding` | listens to the instruments | — |
| Saved copy of all of the above | `SessionStore` | `scheduleSave` after every change | — |

Every piece of state has exactly one owner; the controller reads them and republishes events, it keeps no copy. `controller.track(id)` gives a view its instrument (`track.state` is a read-only snapshot, `track.pattern` a live read-only view); `controller.ui` the screen state (`ui.view`, `ui.setView`, …). Audio is built in the state the session is in (`initialChannelStates`, `session.masterVolumeDb`, the Player's `bpm`/`swing` options), so nothing is pushed into it at start-up. The bounded numbers (tempo, intensity, swing, master volume) are ParamDefs (`BPM_DEF`, `INTENSITY_DEF`, `SWING_DEF`, `MASTER_VOLUME_DEF`): the setters, the repair of saved data and the sliders of the header, the Song view and the mixer all read the same definition.

**Generation.** `generatePattern` is a pure function of key, progression, options and the pass index. The notes, the thinning by density and the 303 layer each draw from their own seeded stream, so changing, say, the accent probability never changes which notes are generated. Pass 0 is the seed's own music; with *Fresh* every later pass is generated from a derived seed (`variationSeed`), with *Vary* every second pass keeps the first half of the bars and renews the rest. Playback starts again from the seed's pattern (`Track.reset`). The `PatternGenerator` regenerates on Generate, on an option / key / progression / link change and at the start of a pass; it carries over the *edited* bars and never touches a locked instrument (only stretched or cut to the progression's length). Humanize is a playback setting of the step source, so changing it never regenerates anything.

**Slide.** The step source turns a run of slid steps into one long gate and the following notes carry `glideFromPrevious: true`; the voice does not retrigger them but `setNote`s the new pitch with portamento. Notes that do not slide retrigger the gate (the accent adds velocity plus extra filter-envelope depth).

**Tempo sync.** `domain/tempo-sync.js` converts a division or a reverb length to seconds for a BPM; `toFxSettings` (domain) turns an instrument's `fx` plus the BPM into seconds, the UI shows the same numbers, and `ChannelBinding.applyTempo` re-applies them to every channel on a BPM change. Tone's convolution reverb rebuilds its impulse response whenever its decay or pre-delay is set, so reverb changes are debounced (250 ms, only when the values really differ).

**Adding an instrument** means one entry in `domain/instrument-definitions.js` (and a colour in `ui/instrument-theme.js`); ids, defaults, the standard form, tracks, channels, sidebar, shortcuts, mixer strips and saved state follow from it. **Adding a parameter** means one `ParamDef` line in `synth-params.js` / `fx-params.js` / `pattern-generation.js` plus its mapping in `audio/voice-mapping.js` for a voice parameter; the knob or select, sanitising, strict patching and persistence follow (the Generate panel is derived from the definitions).

### UI conventions

- Callbacks are named `onXChange` / `onXRequest` and fire **only for user input**. **`set*` is layer-scoped.** In `ui/`, `set*` (`set`, `setPlayhead`, `setSongPosition`, `setActive`, …) only **shows** a value and never fires a callback, so state can be pushed into a control without feedback loops; the same goes for `refresh()`. In `app/`, `set*` on the models and the controller (`controller.setBpm`, `track.setParams`, `ui.setView`) validates, changes, announces and (through the controller) saves; the one exception is `SessionState.set*`, which stores silently because the controller announces. Names: `with*` returns a changed copy (form, progression), `patch*` merges a partial object strictly, `sanitize*` repairs leniently, `require*` checks strictly.
- `header.setSongPosition` / `songView.setSongPosition` show the place in the song form (a `SongPosition`); the controller's `playhead` event carries `{step, bar, song}` where `song` is that position.
- Views read state from the controller and redraw in `refresh()`; the shell calls it from one animation frame, never from an event. Anything with window listeners, subscriptions or timers returns `dispose()`.
- Units: a persisted parameter key stays bare and its unit is in `ParamDef.unit`; a name carries the unit only where a bare word would be ambiguous (`delayTimeMs`, `slideSeconds`, `durationSeconds`, `masterVolumeDb`). A `*Send` is a 0..1 level.

**A trade-off we accepted (CA-002).** The selected view and each instrument's face / Advanced switch are *UI state*, kept in `app/ui-state.js` and saved in their own `ui` slice of the session. They are not in the domain (the instrument model has no face or colour), but they do live in the application layer and travel in the same saved snapshot, because a user expects the screen to come back as they left it. The cost is that `app/` knows that a screen exists; the alternative — a second store and a second schema in `ui/` — would duplicate the persistence and the event plumbing for three fields, so we kept one session and one writer and made the boundary explicit instead.

### Error policy

- **Strict setters (programmer errors throw).** A value of the wrong kind (non-finite number, wrong type) is a `TypeError`; an unknown option, key or id (instrument, view, scale, division, source, duplicate lane) is a `RangeError`; a number outside its range is **clamped**. This holds for every `set*` on `Instrument`, `SessionState`, `UiState`, `StepPattern.set` (a note name that does not parse is a `RangeError`, a non-string a `TypeError`; a `lengthSteps` out of range is rejected, not clamped), `patchSet` and the `with*` form functions (`withSectionBars` with a non-finite number is a `TypeError`). `StepPattern.set` / `resize` reject structural values (a step or bar index out of range, a length that does not fit); `SessionState.setForm` is the documented **lenient exception** (a form is repaired like saved data, because it comes out of the `with*` editors). The Player takes values the application already validated (`BPM_DEF`, `SWING_DEF`) and does not clamp again. `generatePattern` sanitises its progression (an unusable one becomes the default). A rejected call changes nothing and announces nothing.
- **Lenient boundaries repair.** Data that comes from outside is sanitised, never thrown at: `hydrateSession`, `hydrateInstrument`, `sanitize*`, `StepPattern.fromJSON`, `sanitizeForm`, a patch file's values (`parsePatch` checks the shape — anything that is not a patch is a `PatchFormatError` shown to the user), and NaN or out-of-range numbers from user Strudel code (`createNoteEvent`). Saved state of another schema version is ignored and the defaults are used.
- **User code never throws into the audio clock.** `StrudelSource.evaluate` returns `{ok, error}` and keeps the previous pattern. A lane's `onBar`, source or engine that throws is reported by the Player once per stage until it works again; the other lanes and the transport keep going. A listener that throws is isolated by the emitter.
- **One path for failures the user should see.** Everything — audio that cannot start, a lane failure, a throwing view, a bad patch, a Strudel text that does not evaluate on restore — ends as an `error` event on the controller and a toast (`controller.reportError`).
- **Gestures leave no unhandled rejection.** A second Play click while audio is starting is ignored; `stop()` is idempotent and cancels a pending start (the stop wins). **Cancelling is not an error**; **unavailable storage is not an error** (`createLocalStore` falls back to a no-op store).
- **Leaving the page:** `pagehide` / `visibilitychange` flush a pending save; `pagehide` also disposes controller, player, views and audio nodes unless the page may return from the back/forward cache.

### Tests and verification

`npm test` (155 tests, no browser) covers the domain (every bass/arpeggio family, phrase and varied phrase: in key, in range, deterministic; the registries and ParamDefs; strict vs lenient; form; fx settings; mixer rules; the patch file), the sources (pure queries, multi-bar, held notes, slide chains, humanize, gating, Strudel gain → accent), audio with a fake Tone (voice, strip with injected timers, master, Player lanes: bar hook before source, the `bar` event without the display clock, stage-wise error reporting, stop-wins, listener isolation, swing), the application layer (PatternStore atomic operations, Instrument, Track privacy, workflows and `onBar` order with injected collaborators, ChannelBinding and `initialChannelStates`, controller events, restore, idempotent stop, error routing, `loadPatch` catching only `PatchFormatError`, persistence incl. the `synth-lab:v2` key), the pure UI helpers and the architecture-fitness scan of the imports. The DOM, Tone's real audio graph and `Tone.Offline` renders were verified separately in Chromium with Playwright; nothing here is judged by ear. The DOM itself (app-shell coalescing, views) has no unit tests.

## Licence note

Strudel (`@strudel/*`) is licensed **AGPL-3.0-or-later**. Using it in this app means a deployed version of the app must offer its source under compatible terms. Tone.js and Tonal are MIT; Inter is OFL.
