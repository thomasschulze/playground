// Procedural sound-effect recipes. Pure: each recipe renders a SampleBuffer
// for a given sample rate. Mixing metadata (gain, voice limit, pitch spread)
// lives next to the recipe so a sound is defined in exactly one place.

import { SampleBuffer, Env } from './dsp.js';

const { exp, perc, sweep, swell, vibrato, mul, lerp } = Env;

/**
 * @typedef {object} SfxRecipe
 * @property {(sr:number) => SampleBuffer} render
 * @property {number} gain        mix gain (0..1)
 * @property {number} maxVoices   simultaneous instances before the oldest is stolen
 * @property {number} variation   random playback-rate spread (± fraction)
 * @property {number} minInterval seconds between two starts of this sound
 */

/** Short helper to build a recipe with defaults. */
const recipe = (render, { gain = 0.8, maxVoices = 4, variation = 0.06, minInterval = 0.02 } = {}) =>
  Object.freeze({ render, gain, maxVoices, variation, minInterval });

/** A tiny blip used by many UI sounds. */
function blip(buf, start, freq, dur, wave = 'square', amp = 0.6, duty = 0.25) {
  return buf.tone({ start, dur, freq, wave, duty, amp: exp(dur / 3, amp) });
}

/** Low frequency thump shared by explosions and impacts. */
function thump(buf, start, f0, f1, dur, amp = 1) {
  return buf.tone({ start, dur, freq: sweep(f0, f1), wave: 'sine', amp: perc(0.004, dur / 3, amp) });
}

export const SFX_RECIPES = Object.freeze({
  // ---------------------------------------------------------------- UI
  click: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.05);
    blip(b, 0, 1800, 0.03, 'square', 0.6, 0.5);
    b.noise({ dur: 0.01, amp: exp(0.003, 0.3), filter: 'hp', cutoff: 3000 });
    return b.fade(0.0005, 0.005).normalize(0.8);
  }, { gain: 0.45, maxVoices: 2, variation: 0.02 }),

  menu_hover: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.06);
    b.tone({ dur: 0.05, freq: sweep(1100, 1600), wave: 'triangle', amp: exp(0.015, 0.7) });
    return b.fade(0.001, 0.01).normalize(0.7);
  }, { gain: 0.3, maxVoices: 2, variation: 0.01, minInterval: 0.04 }),

  menu_confirm: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.35);
    blip(b, 0, 660, 0.08, 'square', 0.6, 0.25);
    blip(b, 0.07, 990, 0.12, 'square', 0.6, 0.25);
    blip(b, 0.07, 1320, 0.12, 'triangle', 0.4);
    return b.echo(0.06, 0.3, 0.3).fade(0.001, 0.05).normalize(0.85);
  }, { gain: 0.5, maxVoices: 2, variation: 0 }),

  select: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.18);
    b.tone({ dur: 0.06, freq: sweep(900, 1500), wave: 'triangle', amp: exp(0.03, 0.8) });
    blip(b, 0.06, 1500, 0.07, 'square', 0.35, 0.125);
    return b.echo(0.045, 0.25, 0.3).fade(0.001, 0.03).normalize(0.8);
  }, { gain: 0.45, maxVoices: 2, variation: 0.03, minInterval: 0.06 }),

  ack_move: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.2);
    blip(b, 0, 700, 0.06, 'square', 0.6, 0.25);
    blip(b, 0.06, 1050, 0.09, 'square', 0.6, 0.25);
    return b.echo(0.05, 0.2, 0.25).fade(0.001, 0.03).normalize(0.8);
  }, { gain: 0.45, maxVoices: 2, variation: 0.02, minInterval: 0.08 }),

  ack_attack: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.24);
    blip(b, 0, 1200, 0.05, 'saw', 0.5);
    blip(b, 0.05, 900, 0.05, 'saw', 0.5);
    blip(b, 0.1, 600, 0.09, 'saw', 0.6);
    b.noise({ start: 0.1, dur: 0.06, amp: exp(0.02, 0.25), filter: 'bp', cutoff: 1500, q: 2 });
    return b.filter('lp', 5000).fade(0.001, 0.03).normalize(0.8);
  }, { gain: 0.45, maxVoices: 2, variation: 0.02, minInterval: 0.08 }),

  error: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.32);
    for (const s of [0, 0.15]) {
      b.tone({ start: s, dur: 0.12, freq: 220, wave: 'square', amp: swell(0.05, 0.3, 0.4) });
      b.tone({ start: s, dur: 0.12, freq: 207, wave: 'square', amp: swell(0.05, 0.3, 0.4) });
    }
    return b.filter('lp', 2500).fade(0.001, 0.02).normalize(0.75);
  }, { gain: 0.45, maxVoices: 1, variation: 0, minInterval: 0.25 }),

  typing: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.03);
    b.noise({ dur: 0.015, amp: exp(0.004, 0.8), filter: 'bp', cutoff: 3200, q: 3 });
    blip(b, 0, 2000, 0.012, 'square', 0.3, 0.5);
    return b.fade(0.0005, 0.005).normalize(0.7);
  }, { gain: 0.22, maxVoices: 3, variation: 0.15, minInterval: 0.02 }),

  // ---------------------------------------------------------------- base building
  build_place: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.45);
    thump(b, 0, 130, 45, 0.3, 1);
    b.noise({ dur: 0.18, amp: exp(0.05, 0.5), filter: 'lp', cutoff: sweep(2000, 200) });
    blip(b, 0.03, 340, 0.2, 'square', 0.25, 0.5);
    blip(b, 0.03, 517, 0.2, 'square', 0.18, 0.5);
    return b.filter('lp', 4500).fade(0.001, 0.05).normalize(0.9);
  }, { gain: 0.7, maxVoices: 2, variation: 0.03 }),

  construct_tick: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.09);
    b.noise({ dur: 0.04, amp: exp(0.01, 0.7), filter: 'bp', cutoff: 2600, q: 4 });
    blip(b, 0, 880, 0.05, 'triangle', 0.4);
    return b.fade(0.0005, 0.01).normalize(0.7);
  }, { gain: 0.3, maxVoices: 3, variation: 0.08 }),

  ready: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.6);
    [523, 659, 784, 1046].forEach((f, i) => blip(b, i * 0.07, f, 0.16, 'triangle', 0.6));
    return b.echo(0.09, 0.3, 0.3).fade(0.001, 0.08).normalize(0.8);
  }, { gain: 0.5, maxVoices: 1, variation: 0, minInterval: 0.3 }),

  deploy: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.45);
    b.tone({ dur: 1.0, freq: vibrato(lerp(95, 170), 9, 0.03), wave: 'saw', amp: swell(0.1, 0.15, 0.35) });
    b.noise({ dur: 1.0, amp: swell(0.1, 0.2, 0.15), filter: 'hp', cutoff: 3000 });
    for (const s of [0.25, 0.55, 0.85]) blip(b, s, 420, 0.12, 'square', 0.25, 0.5);
    thump(b, 1.05, 110, 40, 0.38, 1);
    b.noise({ start: 1.05, dur: 0.3, amp: exp(0.08, 0.5), filter: 'lp', cutoff: 900 });
    return b.filter('lp', 4000).fade(0.01, 0.06).normalize(0.85);
  }, { gain: 0.7, maxVoices: 1, variation: 0.02 }),

  sell: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.6);
    [1319, 988, 659].forEach((f, i) => blip(b, i * 0.08, f, 0.12, 'square', 0.5, 0.5));
    thump(b, 0.26, 200, 70, 0.25, 0.7);
    b.noise({ start: 0.26, dur: 0.2, amp: exp(0.05, 0.4), filter: 'bp', cutoff: 1800, q: 2 });
    return b.fade(0.001, 0.05).normalize(0.8);
  }, { gain: 0.6, maxVoices: 1, variation: 0 }),

  repair: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.55);
    for (const s of [0, 0.17, 0.33]) {
      b.tone({ start: s, dur: 0.15, freq: 2100, wave: 'sine', amp: exp(0.03, 0.5) });
      b.tone({ start: s, dur: 0.15, freq: 3370, wave: 'sine', amp: exp(0.02, 0.35) });
      b.noise({ start: s, dur: 0.03, amp: exp(0.006, 0.5), filter: 'bp', cutoff: 4000, q: 3 });
    }
    return b.fade(0.0005, 0.04).normalize(0.75);
  }, { gain: 0.45, maxVoices: 2, variation: 0.05, minInterval: 0.3 }),

  capture: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.95);
    [392, 494, 587, 784].forEach((f, i) => blip(b, i * 0.09, f, 0.2, 'square', 0.5, 0.25));
    b.noise({ dur: 0.7, amp: swell(0.4, 0.4, 0.2), filter: 'bp', cutoff: sweep(500, 4000), q: 3 });
    return b.echo(0.11, 0.35, 0.35).fade(0.002, 0.1).normalize(0.85);
  }, { gain: 0.6, maxVoices: 1, variation: 0 }),

  credits: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.4);
    blip(b, 0, 988, 0.08, 'square', 0.5, 0.5);
    blip(b, 0.07, 1319, 0.25, 'square', 0.5, 0.5);
    b.noise({ start: 0.07, dur: 0.15, amp: exp(0.04, 0.12), filter: 'hp', cutoff: 6000 });
    return b.fade(0.001, 0.05).normalize(0.75);
  }, { gain: 0.35, maxVoices: 2, variation: 0.01, minInterval: 0.15 }),

  power_down: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.2);
    b.tone({ dur: 1.15, freq: sweep(440, 38), wave: 'saw', amp: swell(0.02, 0.4, 0.6) });
    b.tone({ dur: 1.15, freq: sweep(445, 39), wave: 'square', amp: swell(0.02, 0.4, 0.25), duty: 0.3 });
    return b.filter('lp', sweep(5000, 300)).crush(7, 2).fade(0.002, 0.1).normalize(0.8);
  }, { gain: 0.55, maxVoices: 1, variation: 0, minInterval: 1 }),

  alarm: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.25);
    for (let i = 0; i < 5; i++) {
      b.tone({ start: i * 0.24, dur: 0.22, freq: i % 2 ? 440 : 660, wave: 'square', amp: swell(0.05, 0.2, 0.5), duty: 0.4 });
    }
    return b.filter('lp', 3000).fade(0.002, 0.05).normalize(0.75);
  }, { gain: 0.45, maxVoices: 1, variation: 0, minInterval: 2 }),

  harvest: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.38);
    for (const s of [0, 0.11, 0.22]) {
      b.noise({ start: s, dur: 0.1, amp: exp(0.03, 0.7), filter: 'bp', cutoff: 900, q: 1.5, hold: 9, seed: 11 + s * 100 });
    }
    b.tone({ dur: 0.35, freq: 70, wave: 'square', amp: swell(0.1, 0.3, 0.15) });
    return b.filter('lp', 3500).fade(0.002, 0.03).normalize(0.75);
  }, { gain: 0.3, maxVoices: 2, variation: 0.1, minInterval: 0.3 }),

  // ---------------------------------------------------------------- weapons
  rifle: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.13);
    b.noise({ dur: 0.04, amp: exp(0.01, 0.9), filter: 'bp', cutoff: 2500, q: 1.2 });
    b.tone({ dur: 0.1, freq: sweep(1900, 280), wave: 'saw', amp: exp(0.025, 0.6) });
    return b.drive(2.2).filter('lp', 6000).fade(0.0005, 0.02).normalize(0.85);
  }, { gain: 0.32, maxVoices: 6, variation: 0.1, minInterval: 0.03 }),

  mg: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.09);
    b.noise({ dur: 0.06, amp: exp(0.012, 1), filter: 'lp', cutoff: 4000, hold: 2 });
    b.tone({ dur: 0.05, freq: sweep(320, 110), wave: 'square', amp: exp(0.012, 0.6) });
    return b.drive(2.5).crush(8, 1).fade(0.0005, 0.01).normalize(0.85);
  }, { gain: 0.28, maxVoices: 6, variation: 0.08, minInterval: 0.03 }),

  cannon: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.65);
    b.noise({ dur: 0.025, amp: exp(0.006, 1), filter: 'hp', cutoff: 2500 });
    thump(b, 0, 95, 34, 0.5, 1);
    b.noise({ dur: 0.45, amp: exp(0.09, 0.8), filter: 'lp', cutoff: sweep(1600, 180) });
    return b.drive(1.8).fade(0.0005, 0.08).normalize(0.9);
  }, { gain: 0.6, maxVoices: 4, variation: 0.07, minInterval: 0.04 }),

  heavyCannon: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.95);
    b.noise({ dur: 0.03, amp: exp(0.008, 1), filter: 'hp', cutoff: 2000 });
    thump(b, 0, 75, 25, 0.8, 1);
    b.noise({ dur: 0.8, amp: exp(0.15, 0.9), filter: 'lp', cutoff: sweep(1200, 110) });
    b.crackle({ start: 0.05, dur: 0.4, density: 50, amp: 0.25 });
    return b.drive(2).fade(0.0005, 0.12).normalize(0.95);
  }, { gain: 0.7, maxVoices: 3, variation: 0.05, minInterval: 0.05 }),

  rocket: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.75);
    b.noise({ dur: 0.04, amp: exp(0.01, 0.9), filter: 'lp', cutoff: 1500 });
    b.noise({ dur: 0.7, amp: perc(0.03, 0.22, 0.8), filter: 'bp', cutoff: sweep(600, 2600), q: 1.4, seed: 21 });
    b.tone({ dur: 0.5, freq: sweep(180, 600), wave: 'saw', amp: perc(0.02, 0.12, 0.15) });
    return b.fade(0.001, 0.1).normalize(0.85);
  }, { gain: 0.5, maxVoices: 4, variation: 0.08, minInterval: 0.04 }),

  missile: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.1);
    thump(b, 0, 160, 60, 0.3, 0.8);
    b.noise({ dur: 0.08, amp: exp(0.02, 0.9), filter: 'lp', cutoff: 2000 });
    b.noise({ start: 0.03, dur: 1.05, amp: perc(0.08, 0.35, 0.7), filter: 'bp', cutoff: sweep(1400, 380), q: 1.2, seed: 33 });
    return b.drive(1.4).fade(0.001, 0.15).normalize(0.85);
  }, { gain: 0.55, maxVoices: 3, variation: 0.06, minInterval: 0.06 }),

  plasma: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.55);
    b.tone({ dur: 0.4, freq: vibrato(sweep(1300, 140), 38, 0.12), wave: 'square', duty: 0.3, amp: exp(0.12, 0.6) });
    b.tone({ dur: 0.35, freq: sweep(160, 60), wave: 'sine', amp: exp(0.1, 0.8) });
    return b.filter('lp', 5000).echo(0.07, 0.3, 0.35).fade(0.001, 0.08).normalize(0.85);
  }, { gain: 0.6, maxVoices: 3, variation: 0.05 }),

  impact_small: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.15);
    b.noise({ dur: 0.08, amp: exp(0.015, 0.8), filter: 'hp', cutoff: 1200 });
    b.tone({ dur: 0.04, freq: sweep(1600, 600), wave: 'triangle', amp: exp(0.01, 0.3) });
    return b.fade(0.0005, 0.02).normalize(0.7);
  }, { gain: 0.18, maxVoices: 4, variation: 0.15, minInterval: 0.03 }),

  // ---------------------------------------------------------------- explosions
  explosion_small: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.7);
    thump(b, 0, 80, 30, 0.45, 1);
    b.noise({ dur: 0.6, amp: perc(0.003, 0.14, 0.9), filter: 'lp', cutoff: sweep(3200, 280) });
    b.crackle({ start: 0.02, dur: 0.3, density: 60, amp: 0.25 });
    return b.drive(1.8).crush(10, 1).fade(0.0005, 0.1).normalize(0.9);
  }, { gain: 0.55, maxVoices: 5, variation: 0.1, minInterval: 0.03 }),

  explosion_medium: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.25);
    thump(b, 0, 65, 24, 0.8, 1);
    b.noise({ dur: 1.15, amp: perc(0.004, 0.3, 1), filter: 'lp', cutoff: sweep(2600, 140) });
    b.crackle({ start: 0.05, dur: 0.9, density: 45, amp: mul(exp(0.4), 0.35) });
    return b.drive(2).fade(0.0005, 0.2).normalize(0.95);
  }, { gain: 0.7, maxVoices: 4, variation: 0.08, minInterval: 0.04 }),

  explosion_large: recipe((sr) => {
    const b = new SampleBuffer(sr, 2.3);
    thump(b, 0, 55, 18, 1.4, 1);
    b.noise({ dur: 2.2, amp: perc(0.006, 0.6, 1), filter: 'lp', cutoff: sweep(2200, 80) });
    b.noise({ dur: 0.15, amp: exp(0.03, 0.6), filter: 'hp', cutoff: 1800, seed: 9 });
    b.crackle({ start: 0.1, dur: 1.8, density: 35, amp: mul(exp(0.7), 0.35) });
    return b.drive(2.2).echo(0.16, 0.3, 0.25).fade(0.001, 0.35).normalize(0.97);
  }, { gain: 0.85, maxVoices: 3, variation: 0.06, minInterval: 0.08 }),

  building_collapse: recipe((sr) => {
    const b = new SampleBuffer(sr, 3.0);
    thump(b, 0, 60, 20, 1.0, 1);
    b.noise({ dur: 2.9, amp: (t, p) => 0.8 * Math.exp(-t / 1.1) * (0.75 + 0.25 * Math.sin(t * 23)), filter: 'lp', cutoff: 420 });
    b.tone({ start: 0.3, dur: 1.4, freq: vibrato(sweep(190, 110), 6, 0.04), wave: 'saw', amp: swell(0.2, 0.5, 0.18) });
    b.noise({ start: 0.3, dur: 1.4, amp: swell(0.2, 0.5, 0.2), filter: 'bp', cutoff: 900, q: 6, seed: 5 });
    b.crackle({ start: 0.2, dur: 2.5, density: 30, amp: mul(exp(1.0), 0.45), decay: 0.006 });
    return b.drive(1.6).echo(0.21, 0.3, 0.25).fade(0.002, 0.4).normalize(0.95);
  }, { gain: 0.8, maxVoices: 2, variation: 0.05, minInterval: 0.2 }),

  unit_death_infantry: recipe((sr) => {
    const b = new SampleBuffer(sr, 0.45);
    b.tone({ dur: 0.38, freq: vibrato(sweep(950, 280), 28, 0.08), wave: 'saw', amp: perc(0.01, 0.12, 0.7) });
    return b.filter('bp', 1400, 1.5).crush(6, 2).fade(0.001, 0.05).normalize(0.75);
  }, { gain: 0.35, maxVoices: 3, variation: 0.18, minInterval: 0.06 }),

  // ---------------------------------------------------------------- planet / vehicles
  beast_roar: recipe((sr) => {
    const b = new SampleBuffer(sr, 2.6);
    const env = swell(0.15, 0.45, 1);
    b.noise({ dur: 2.5, amp: (t, p) => env(t, p) * 0.8 * (0.7 + 0.3 * Math.sin(t * 75)), filter: 'lp', cutoff: 650 });
    b.tone({ dur: 2.5, freq: vibrato(sweep(95, 52), 7, 0.06), wave: 'saw', amp: mul(env, 0.4) });
    b.tone({ dur: 2.5, freq: vibrato(46, 31, 0.2), wave: 'square', amp: mul(env, 0.2), duty: 0.3 });
    return b.drive(2.4).filter('lp', 2200).fade(0.01, 0.3).normalize(0.95);
  }, { gain: 0.8, maxVoices: 2, variation: 0.08, minInterval: 0.6 }),

  beast_rumble: recipe((sr) => {
    const b = new SampleBuffer(sr, 2.0);
    b.noise({ dur: 2.0, amp: swell(0.3, 0.4, 1), filter: 'lp', cutoff: 160 });
    b.tone({ dur: 2.0, freq: vibrato(36, 3, 0.15), wave: 'sine', amp: swell(0.3, 0.4, 0.6) });
    return b.drive(1.5).fade(0.05, 0.3).normalize(0.9);
  }, { gain: 0.7, maxVoices: 2, variation: 0.05, minInterval: 0.6 }),

  dropship_engine: recipe((sr) => {
    const b = new SampleBuffer(sr, 2.6);
    const env = swell(0.35, 0.35, 1);
    b.noise({ dur: 2.6, amp: mul(env, 0.7), filter: 'bp', cutoff: 320, q: 1.2 });
    b.noise({ dur: 2.6, amp: mul(env, 0.25), filter: 'hp', cutoff: 3500, seed: 13 });
    b.tone({ dur: 2.6, freq: 58, wave: 'saw', amp: mul(env, 0.3) });
    b.tone({ dur: 2.6, freq: 59.3, wave: 'saw', amp: mul(env, 0.3) });
    return b.filter('lp', 3000).fade(0.05, 0.3).normalize(0.85);
  }, { gain: 0.65, maxVoices: 2, variation: 0.03, minInterval: 0.5 }),

  dropship_land: recipe((sr) => {
    const b = new SampleBuffer(sr, 1.6);
    thump(b, 0, 90, 30, 0.6, 1);
    b.noise({ dur: 0.25, amp: exp(0.06, 0.7), filter: 'lp', cutoff: 900 });
    b.noise({ start: 0.15, dur: 1.3, amp: perc(0.05, 0.4, 0.45), filter: 'hp', cutoff: 2500, seed: 17 });
    blip(b, 0.5, 300, 0.2, 'square', 0.25, 0.5);
    blip(b, 0.62, 450, 0.2, 'square', 0.2, 0.5);
    return b.drive(1.4).fade(0.001, 0.2).normalize(0.9);
  }, { gain: 0.7, maxVoices: 1, variation: 0.02, minInterval: 0.5 }),
});

/** All sound effect names, in a stable order. */
export const SFX_NAMES = Object.freeze(Object.keys(SFX_RECIPES));
