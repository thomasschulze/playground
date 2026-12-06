// TrackPlayer: schedules one music track bar by bar onto a (realtime or offline) AudioContext.
// It has no timer of its own – the owner calls scheduleUntil(t) – which keeps it usable
// with OfflineAudioContext for verification.

import { createRng } from './dsp.js';
import {
  SCALES, STEPS_PER_BAR, degreeToMidi, chordDegrees, parsePattern,
  BASS_PATTERNS, arpeggioBar, generatePhrase, varyPhrase,
} from './music-theory.js';
import { PRESETS, playNote } from './instruments.js';
import { DRUM_PATTERNS } from './music-tracks.js';
import { getDrumKit, playDrum } from './drums.js';

const BATTLE_THRESHOLD = 0.6;
/** Default output level of a track before the music bus (keeps the pre-limiter mix below 0 dBFS). */
const DEFAULT_TRACK_LEVEL = 0.5;

export class TrackPlayer {
  /**
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} destination
   * @param {object} spec  a TRACKS entry
   * @param {{seed?: number, intensity?: number}} [options]
   */
  constructor(ctx, destination, spec, { seed = 1, intensity } = {}) {
    this.ctx = ctx;
    this.spec = spec;
    this.scale = SCALES[spec.scale];
    this.intensity = intensity ?? spec.intensity ?? 1;
    this.finished = false;
    this.nextBarTime = 0;

    this._rng = createRng(seed);
    this._kit = getDrumKit(ctx);
    this._barDur = (60 / spec.bpm) * 4;
    this._stepDur = this._barDur / STEPS_PER_BAR;
    this._section = 0;
    this._barInSection = 0;
    this._barsPlayed = 0;
    this._phrase = null;
    this._phraseCycles = 0;

    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(destination);
    this._echoIn = this._buildEcho(spec.echo);
  }

  get barDuration() { return this._barDur; }

  /** Begin playback at ctx time `when`, fading in over `fadeIn` seconds. */
  start(when, fadeIn = 0.5) {
    this.nextBarTime = when;
    const g = this.output.gain;
    g.setValueAtTime(0, when);
    g.linearRampToValueAtTime(this.spec.level ?? DEFAULT_TRACK_LEVEL, when + Math.max(0.01, fadeIn));
  }

  /** Fade to silence; returns the ctx time at which the fade completes. */
  fadeOut(duration = 1) {
    const now = this.ctx.currentTime;
    const g = this.output.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + Math.max(0.01, duration));
    return now + duration;
  }

  /** Jump the schedule forward (e.g. after the tab was throttled in the background). */
  resync(time) { this.nextBarTime = time; }

  setIntensity(level) { this.intensity = Math.min(1, Math.max(0, level)); }

  /** Schedule every bar that starts before `time`. */
  scheduleUntil(time) {
    while (!this.finished && this.nextBarTime < time) {
      this._scheduleBar(this.nextBarTime);
      this.nextBarTime += this._barDur;
      this._advance();
    }
  }

  dispose() {
    this.output.disconnect();
    this._echoNodes.forEach((n) => n.disconnect());
  }

  // ------------------------------------------------------------------ internals

  _buildEcho({ beats = 0.75, feedback = 0.35, mix = 0.3 } = {}) {
    const ctx = this.ctx;
    const input = ctx.createGain();
    const delay = ctx.createDelay(4);
    delay.delayTime.value = Math.min(3.9, beats * (60 / this.spec.bpm));
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2800;
    const fb = ctx.createGain();
    fb.gain.value = feedback;
    const wet = ctx.createGain();
    wet.gain.value = mix;
    input.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(wet);
    wet.connect(this.output);
    this._echoNodes = [input, delay, tone, fb, wet];
    return input;
  }

  _advance() {
    const form = this.spec.form;
    this._barsPlayed++;
    this._barInSection++;
    if (this._barInSection < form[this._section].bars) return;
    this._barInSection = 0;
    this._section++;
    this._phrase = null;
    if (this._section < form.length) return;
    if (this.spec.loop === false) { this.finished = true; return; }
    this._section = this.spec.loopFrom ?? 0;
  }

  _layerActive(name, sectionLayers) {
    const layer = this.spec.layers[name];
    return !!layer && sectionLayers.includes(name) && (layer.minIntensity ?? 0) <= this.intensity;
  }

  /** music-lab: a spec may carry its own presets (`spec.presets`); otherwise the built-in table is used. */
  _preset(name) { return (this.spec.presets && this.spec.presets[name]) || PRESETS[name]; }

  _stepTime(barStart, step) {
    const swing = this.spec.swing || 0;
    return barStart + step * this._stepDur + (step % 2 ? swing * this._stepDur : 0);
  }

  _midi(degree, octave) {
    return degreeToMidi(this.spec.root, this.scale, degree) + 12 * octave;
  }

  _scheduleBar(t) {
    const spec = this.spec;
    const sectionLayers = spec.form[this._section].layers;
    const progIndex = this._barsPlayed % spec.progression.length;
    const chord = spec.progression[progIndex];
    const on = (name) => this._layerActive(name, sectionLayers);

    if (on('bass')) this._bass(t, chord);
    if (on('pad')) this._pad(t, chord);
    if (on('arp')) this._arp(t, chord);
    if (on('lead')) this._lead(t, progIndex);
    if (on('drums')) this._drums(t);
  }

  _bass(t, chord) {
    const layer = this.spec.layers.bass;
    const preset = this._preset(layer.preset);
    for (const [step, len, oct] of BASS_PATTERNS[layer.pattern]) {
      const vel = step % 4 === 0 ? 1 : 0.8;
      playNote(this.ctx, this.output, null, this._stepTime(t, step), this._midi(chord, layer.octave + oct), len * this._stepDur * 0.9, preset, vel);
    }
  }

  _pad(t, chord) {
    const layer = this.spec.layers.pad;
    const preset = this._preset(layer.preset);
    for (const degree of chordDegrees(chord)) {
      playNote(this.ctx, this.output, this._echoIn, t, this._midi(degree, layer.octave), this._barDur * 0.96, preset, 1);
    }
  }

  _arp(t, chord) {
    const layer = this.spec.layers.arp;
    const preset = this._preset(layer.preset);
    const tones = chordDegrees(chord);
    const span = this.scale.length;
    for (const n of arpeggioBar(layer.pattern, this._rng)) {
      const degree = tones[n.toneIndex % tones.length] + span * Math.floor(n.toneIndex / tones.length);
      const vel = 0.75 + 0.25 * this._rng();
      playNote(this.ctx, this.output, this._echoIn, this._stepTime(t, n.step), this._midi(degree, layer.octave), n.len * this._stepDur * 0.8, preset, vel);
    }
  }

  _lead(t, progIndex) {
    const layer = this.spec.layers.lead;
    const preset = this._preset(layer.preset);
    const notes = layer.melody ? this._fixedMelodyBar(layer.melody) : this._generatedMelodyBar(layer, progIndex);
    for (const n of notes) {
      playNote(this.ctx, this.output, this._echoIn, this._stepTime(t, n.step), this._midi(n.degree, layer.octave), n.len * this._stepDur * 0.92, preset, 1);
    }
  }

  /** Notes of a hand-written melody ([step, len, degree] from track start) falling into this bar. */
  _fixedMelodyBar(melody) {
    const from = this._barsPlayed * STEPS_PER_BAR;
    return melody
      .filter(([step]) => step >= from && step < from + STEPS_PER_BAR)
      .map(([step, len, degree]) => ({ step: step - from, len, degree }));
  }

  /** Generative lead: a phrase spanning the progression, varied every other cycle. */
  _generatedMelodyBar(layer, progIndex) {
    const prog = this.spec.progression;
    if (progIndex === 0 || !this._phrase) {
      const opts = { density: layer.density ?? 0.5, low: layer.low ?? 0, high: layer.high ?? 9 };
      const fresh = !this._phrase || this._phraseCycles % 2 === 0;
      this._phrase = fresh ? generatePhrase(this._rng, prog, opts) : varyPhrase(this._rng, this._phrase, prog, opts);
      this._phraseCycles++;
    }
    const from = progIndex * STEPS_PER_BAR;
    return this._phrase
      .filter((n) => n.step >= from && n.step < from + STEPS_PER_BAR)
      .map((n) => ({ ...n, step: n.step - from }));
  }

  _drums(t) {
    const layer = this.spec.layers.drums;
    const battle = this.intensity >= BATTLE_THRESHOLD;
    const patternName = !battle && layer.calmPattern ? layer.calmPattern : layer.pattern;
    const pattern = (this.spec.drumPatterns && this.spec.drumPatterns[patternName]) || DRUM_PATTERNS[patternName];
    const gain = layer.gain ?? 0.8;
    const fillBar = battle && this._barInSection % 4 === 3 && pattern.snare;

    for (const [voice, steps] of Object.entries(pattern)) {
      for (const hit of parsePattern(steps)) {
        if (fillBar && voice === 'snare' && hit.step >= 12) continue;
        const humanize = voice === 'hat' || voice === 'shaker' ? 0.75 + 0.25 * this._rng() : 1;
        playDrum(this.ctx, this.output, this._kit, voice, this._stepTime(t, hit.step), { gain: gain * (hit.accent ? 1 : 0.78) * humanize });
      }
    }
    if (fillBar) {
      for (let s = 12; s < 16; s++) playDrum(this.ctx, this.output, this._kit, 'snare', this._stepTime(t, s), { gain: gain * (0.5 + (s - 12) * 0.15) });
    }
    if (battle && this._barInSection === 0 && this._section > 0) {
      playDrum(this.ctx, this.output, this._kit, 'crash', t, { gain: gain * 0.7 });
    }
  }
}
