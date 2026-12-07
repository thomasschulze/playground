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
  - **Seed, Generate, Lock.** *Generate* (`G`, or the dice next to the seed) draws a new random seed and regenerates; typing a seed regenerates from it; the same seed + options + key + progression always gives the same pattern. *Lock* (`L`) freezes the pattern against Generate, Evolve and per-cycle variation.
  - **Mode.** *Pattern* — a bass rhythm that follows the chord root of every bar (whole, half, eighths, octave jumps, sixteenth pulse, offbeat, gallop, syncopated). *Arpeggio* — up/up-down/broken/random/sparse patterns over two octaves of the bar's triad. *Phrase* — a melodic phrase that spans the whole progression, chord tones on the strong beats (low/high degree in Advanced).
  - **303 layer.** *Accents* is the chance that a note on a strong step (1, 5, 9, 13) is accented, *Slides* the chance that a note glides into a note that follows it directly; both are seeded. *Density* thins Pattern and Arpeggio (each bar keeps its first note) and is Music Lab's density in Phrase mode. *Octave* −3…+3 moves the instrument.
  - **Key and chords.** All ten Music Lab scales plus root. *Link to song* (on by default) makes the instrument follow the song's key, scale and chord progression; switching it off gives the instrument its own root, scale and progression (starting from the song's). Progressions are 1–8 bars (`−` `+`, and ‹ › per bar); **the pattern is as long as its progression: bars × 16 steps**.
  - **Hand edits.** Editing a step marks that bar *edited*: generation (option changes, key or progression changes, per-cycle variation, Evolve) leaves it alone until you press *Generate* again, which replaces everything. *Clear* marks all bars as edited.
  - **Intensity.** *From intensity* (0 = always) is the threshold of the instrument; the header's **Intensity** slider (0–100 %, live) silences every instrument whose threshold is above it. The gate sits in the note source, not in the mixer, so mute/solo are unaffected. Defaults: Bass 0, Arp 30 %, Lead 60 %.
  - **Evolve** (`E`) mutates the pattern every 1/2/4/8 bars by an adjustable amount; edited bars and locked instruments are left alone.
  - **Advanced** adds: *Variation* (*Fresh each cycle*, *Vary every other cycle* keeps the first half and renews the second, *Keep (static)*), *Humanize* (random velocity variation at playback), phrase *Low/High degree*, Evolve every/amount, and the *Steps | Strudel* source switch.
- **Song view** (`4`): the song's root, scale and chord progression, and the **form**: sections of 1–16 bars with a switch per instrument (an instrument plays in a section only when switched on there *and* its intensity threshold passes), move up/down, add/remove, *Standard form* (Music Lab's 4 / 8 / 8 / 4 / 8 bars: Bass opens, the Arp joins, the Lead comes in for the third section, a breakdown with the Arp only, a closing part with Bass and Lead), *Loop from* a section, and *Loop* on/off (off: playback stops at the end). While playing the header shows `Section x/y · Bar n/m` and the row of the playing section is highlighted. Swing (0–50 %, delays every second sixteenth) is global, next to Intensity in the header.
- **Synth face**: the classic 303 controls only — waveform (saw/square), tuning, cutoff, resonance, env mod, decay, accent, slide — plus delay and reverb. The **Advanced** switch (per instrument, remembered) adds oscillator detune, filter type and slope, filter and amp envelopes, drive, LFO (vibrato) rate and depth, the portamento mode. With Strudel selected as the source, Strudel code plays the voice instead of the grid (`gain` 1 is an accent; `Ctrl+Enter` evaluates; a broken pattern keeps the last good one playing; *From steps* writes a multi-bar pattern as `cat(...)`, one cycle per bar).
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
    timing.js (cycle/step/bpm model)  math.js  rng.js (seeded, variationSeed)  theory.js (10 scales, degrees, chords)  note-event.js
    step-pattern.js        N bars x 16 steps {on, note, accent, slide, len}; heldSteps(), glides()
    music-generators.js    Music Lab's bass patterns, arpeggio patterns, generatePhrase / varyPhrase (degrees and steps)
    pattern-generation.js  generatePattern(key, progression, options): modes, 303 layer, variation, edited bars; options schema
    progression.js         chord progression (1-8 bars of degrees)    evolve.js  evolvePattern, shiftNote
    form.js                song form: sections, positionAt, loop, immutable edits    song.js  intensity / swing rules
    tempo-sync.js          divisions -> seconds, reverb length -> decay
    param-def.js           ParamDef schema: sanitise / defaults / knob mapping
    synth-params.js        the voice schema (basic + advanced)    fx-params.js   the effects schema
    instrument-defaults.js default Bass/Lead/Arp, hydrate/serialize one instrument
    mixer-state.js         audibleChannels(): mute/solo rules
  sources/   anything with eventsBetween(fromCycle, toCycle) -> NoteEvents
    step-source.js (multi-bar pattern -> events, held notes, slide chains, humanize)  strudel-source.js (the only Strudel import)
    cycle-source.js (decorator: tells the generator when a pass through the progression starts)
    evolving-source.js (decorator: changes the pattern every N bars)  switching-source.js (Steps | Strudel)
    gated-source.js (decorator: silences the instrument outside its sections / below its intensity threshold)
    strudel-notation.js  strudel-examples.js
  audio/     Tone lives here only; Tone is injected, so tests use a fake
    acid-voice.js     MonoSynth (saw/square, 24 dB LP, filter env) -> vibrato -> drive; slide = legato setNote
    channel-strip.js  voice -> delay send + reverb send -> pan -> fader -> mute/solo gate -> master, meter
    channel.js        InstrumentChannel = voice + strip      master-bus.js  volume -> limiter -> soft clip -> out
    voice-mapping.js  fx-mapping.js  (params -> Tone options)    player.js  Transport tick, one track per instrument
    sound-engine.js   the Channel / Master contracts (typedefs)
  app/       application logic without audio or DOM, all collaborators injected
    instrument.js      THE instrument model: pattern + params + fx + mixer + generator + evolve + face; setters announce parts
    track.js           an instrument with its generator, evolve policy and note sources (gate -> switch -> evolve -> cycle -> steps)
    pattern-generator.js  when the pattern is generated (Generate, option/key/progression change, each cycle)   evolve-policy.js  how it mutates
    song-state.js      key, progression, intensity, swing, form (one object shared by the tracks and the controller)
    pattern-store.js   owner of one step pattern     session-store.js  persisted schema + debounced writer
    app-controller.js  transport, tempo, song settings, views, master; applies instrument changes to the audio; AppEvents
  infra/     local-store.js: localStorage adapter
  ui/        one small view per file: app-shell (routes events), header, sidebar, instrument-view
             (sequencer-face + synth-face + fx-section + strudel-editor), song-view, progression-editor, mixer-view,
             knob/controls (SVG knob, segmented, switch, fader, meter), shortcuts, toast, meter-loop (display only)
  main.js    composition root: constructs, wires, appends
```

Dependencies point one way: `ui -> app -> sources/audio -> domain`; `main.js` wires them.

**Time model.** One cycle is one 4/4 bar = 16 steps (`domain/timing.js`); step `i` is cycle position `i/16`, Strudel's cycles line up with it. Sources are asked for absolute cycle numbers counted from the start of playback; a pattern of `bars` bars repeats every `bars` cycles, and the song form maps the absolute bar to a section. The `Player` runs one Transport tick per step and, for each track `{id, source, engine}`, asks the source for the events of that slice and plays them on that track's channel. `NoteEvent` carries `accent` (0..1) and `slide`.

**Instrument model.** `Instrument` is the single owner of an instrument's state (`pattern`, `edited`, `params`, `fx`, `mixer`, `generator`, `evolve`, `linked`, `key`, `progression`, `minIntensity`, `face`, `advanced`, `source`, `locked`, `code`). Every change goes through a setter that sanitises, then announces the changed part; the controller applies `params`/`fx`/`mixer` to the audio and schedules a save, and the views redraw from the controller's state. Mute and solo of all channels are evaluated together (`audibleChannels`: a solo overrides mute, several solos play together).

**Generation.** `generatePattern` is a pure function of key, progression, options and the cycle number. The notes, the thinning by density and the 303 layer each draw from their own seeded stream, so changing, say, the accent probability never changes which notes are generated. Cycle 0 is the seed's own music; with *Fresh* every later pass through the progression is generated from a derived seed (`variationSeed`), with *Vary* every second pass keeps the first half of the bars and renews the rest. Playing starts again from the seed's pattern (`PatternGenerator.reset`), so a run is repeatable. The `PatternGenerator` regenerates when you press Generate, change an option, the key, the progression or the link, and at the start of each pass while the variation is not *Keep*; it carries over the *edited* bars and never touches a locked instrument (which is only stretched or cut to the progression's length).

**Slide.** The step source turns a run of slid steps into one long gate (the first note of the chain is sized to cover it) and the following notes of the chain carry `slide: true`; the voice does not retrigger them but `setNote`s the new pitch with portamento. Notes that do not slide retrigger the gate (and the accent adds velocity plus extra filter-envelope depth).

**Tempo sync.** `domain/tempo-sync.js` converts a division or a reverb length to seconds for a BPM; `audio/fx-mapping.js` turns an instrument's `fx` plus the BPM into Tone values, and `AppController.setBpm` re-applies it to every channel, so synced values follow the tempo live. Tone's convolution reverb rebuilds its impulse response whenever its decay or pre-delay is set, so reverb changes are debounced (250 ms after the last change, only when the values really differ); the old tail keeps sounding until the new one is ready. Delay times ramp.

**Adding a parameter** means adding one `ParamDef` line in `synth-params.js` (or `fx-params.js`) and one mapping line in `audio/voice-mapping.js` (or `fx-mapping.js`); the knob, sanitising, defaults and persistence follow.

### UI conventions

Callbacks are named `onXChange` / `onXRequest` and fire **only for user input**. Programmatic methods (`set`, `refresh`, `setPlayhead`) never fire them, so state can be pushed into a control without feedback loops. Views read state from the controller and redraw in `refresh()`; anything with window listeners returns `dispose()`.

### Error policy

- **Programmer errors throw**; a lookup of an unknown id or kind is always a `RangeError` (instrument id, view, scale, division, duplicate track id), `TypeError` is for the wrong kind of value (a non-note given to `StepPattern.set`, a non-numeric tempo). `StepPattern.set` is strict; only `fromJSON` repairs bad data. The form editing functions (`setActive`, `moveSection`, …) throw `RangeError` for a section or instrument that does not exist; `generatePattern` throws for an unknown scale.
- **Silent normalisation happens only at I/O boundaries**: loading saved state (`hydrateSession`, `hydrateInstrument`), `StepPattern.fromJSON`, `sanitizeSynthParams` / `sanitizeFxParams` / `sanitizeGeneratorOptions` / `sanitizeProgression` / `sanitizeForm` / `sanitizeKey` for values from the UI or files, and NaN or out-of-range numbers from user Strudel code (`createNoteEvent`). Patch files must say `format: "synth-lab-patch"`; anything else is shown to the user. Saved state of an older schema version is ignored and the defaults are used.
- **User code never throws into the audio clock**: `StrudelSource.evaluate` returns `{ok, error}` and keeps the previous pattern; a source that throws while playing is reported through `onSourceError`, a channel failure through `onEngineError`, once per track until it recovers; the other tracks keep playing.
- **User gestures never leave an unhandled rejection**: if audio cannot start, `togglePlay` and `auditionNote` publish an `error` event (toast). A second Play click while audio is still starting is ignored.
- **Cancelling is not an error** (closing the patch dialog resolves `null`); **unavailable storage is not an error** (`createLocalStore` falls back to a no-op store).
- **Leaving the page**: `pagehide` / `visibilitychange` flush a pending save; `pagehide` also disposes controller, player, views and audio nodes unless the page may return from the back/forward cache.

### Tests and verification

`npm test` (112 tests, no browser) covers the domain (every bass/arpeggio pattern, phrase and varied phrase: in key, in range, deterministic, different seed differs; accent/slide probabilities; progression bar counting; pattern length = bars × 16; form position, looping and editing; intensity gating; link/unlink; evolve; tempo sync, schemas, mixer rules), sources (multi-bar, held notes, slide chains, humanize, gating, Strudel), audio with a fake Tone (voice, strip, master, player, swing, debounce), the application layer (controller, instrument, session, hand-edited bars staying until Generate) and the pure UI helpers. The DOM, Tone's real audio graph and `Tone.Offline` renders were verified separately in Chromium with Playwright (see the delivery notes); nothing here is judged by ear.

## Licence note

Strudel (`@strudel/*`) is licensed **AGPL-3.0-or-later**. Using it in this app means a deployed version of the app must offer its source under compatible terms. Tone.js and Tonal are MIT; Inter is OFL.
