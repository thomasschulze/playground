// Procedural drum kit: pure SampleBuffer recipes plus a per-context AudioBuffer cache.

import { SampleBuffer, Env } from './dsp.js';
import { toAudioBuffer } from './buffers.js';

const { exp, perc, sweep } = Env;
const KIT_SAMPLE_RATE = 32000;

export const DRUM_RECIPES = Object.freeze({
  kick: (sr) => new SampleBuffer(sr, 0.45)
    .tone({ dur: 0.42, freq: sweep(150, 42), wave: 'sine', amp: perc(0.002, 0.13, 1) })
    .noise({ dur: 0.01, amp: exp(0.002, 0.5), filter: 'lp', cutoff: 3000 })
    .drive(1.6).fade(0.0005, 0.05).normalize(0.95),
  snare: (sr) => new SampleBuffer(sr, 0.3)
    .tone({ dur: 0.12, freq: sweep(240, 160), wave: 'triangle', amp: exp(0.03, 0.6) })
    .noise({ dur: 0.28, amp: exp(0.06, 0.9), filter: 'bp', cutoff: 2600, q: 0.8 })
    .drive(1.4).fade(0.0005, 0.04).normalize(0.85),
  hat: (sr) => new SampleBuffer(sr, 0.06)
    .noise({ dur: 0.05, amp: exp(0.012, 1), filter: 'hp', cutoff: 7000 })
    .fade(0.0005, 0.01).normalize(0.6),
  openhat: (sr) => new SampleBuffer(sr, 0.3)
    .noise({ dur: 0.28, amp: exp(0.08, 1), filter: 'hp', cutoff: 6500 })
    .fade(0.0005, 0.04).normalize(0.55),
  tom: (sr) => new SampleBuffer(sr, 0.4)
    .tone({ dur: 0.38, freq: sweep(180, 90), wave: 'sine', amp: perc(0.002, 0.11, 1) })
    .noise({ dur: 0.05, amp: exp(0.01, 0.25), filter: 'lp', cutoff: 1500 })
    .fade(0.0005, 0.05).normalize(0.85),
  clap: (sr) => {
    const b = new SampleBuffer(sr, 0.25);
    for (const s of [0, 0.011, 0.022]) b.noise({ start: s, dur: 0.2, amp: exp(s === 0.022 ? 0.05 : 0.008, 0.8), filter: 'bp', cutoff: 1300, q: 1.5, seed: 3 + s * 1000 });
    return b.fade(0.0005, 0.04).normalize(0.8);
  },
  shaker: (sr) => new SampleBuffer(sr, 0.08)
    .noise({ dur: 0.07, amp: perc(0.015, 0.015, 1), filter: 'bp', cutoff: 6000, q: 1.2 })
    .fade(0.0005, 0.01).normalize(0.5),
  rim: (sr) => new SampleBuffer(sr, 0.08)
    .tone({ dur: 0.05, freq: 1700, wave: 'triangle', amp: exp(0.008, 0.8) })
    .noise({ dur: 0.02, amp: exp(0.004, 0.5), filter: 'bp', cutoff: 3500, q: 3 })
    .fade(0.0005, 0.01).normalize(0.7),
  crash: (sr) => new SampleBuffer(sr, 1.8)
    .noise({ dur: 1.75, amp: perc(0.002, 0.5, 1), filter: 'hp', cutoff: 4500 })
    .noise({ dur: 1.0, amp: exp(0.3, 0.3), filter: 'bp', cutoff: 3000, q: 2, seed: 19 })
    .fade(0.0005, 0.2).normalize(0.5),
});

export const DRUM_NAMES = Object.freeze(Object.keys(DRUM_RECIPES));

const kitCache = new WeakMap();

/** @returns {Record<string, AudioBuffer>} the drum kit rendered for this context. */
export function getDrumKit(ctx) {
  let kit = kitCache.get(ctx);
  if (!kit) {
    kit = {};
    for (const name of DRUM_NAMES) kit[name] = toAudioBuffer(ctx, DRUM_RECIPES[name](KIT_SAMPLE_RATE));
    kitCache.set(ctx, kit);
  }
  return kit;
}

/** Schedule one drum hit. */
export function playDrum(ctx, destination, kit, name, when, { gain = 1, rate = 1 } = {}) {
  const buffer = kit[name];
  if (!buffer) return;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  g.connect(destination);
  src.onended = () => g.disconnect();
  src.start(when);
}
