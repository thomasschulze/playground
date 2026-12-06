// Sound-effect player: renders recipes to AudioBuffers once (lazily, plus an
// idle-time warm-up), then plays them with pitch variation, stereo pan and
// per-sound voice limiting.

import { SFX_RECIPES, SFX_NAMES } from './sfx-recipes.js';
import { toAudioBuffer } from './buffers.js';

export { SFX_NAMES };

/** Sample rate used to render effect buffers (lo-fi on purpose, cheap to render). */
const SFX_SAMPLE_RATE = 24000;
/** Hard ceiling of simultaneously playing effects. */
const GLOBAL_MAX_VOICES = 32;

export class SfxPlayer {
  /**
   * @param {import('./engine.js').AudioEngine} engine
   * @param {object} [options]
   * @param {Record<string, import('./sfx-recipes.js').SfxRecipe>} [options.recipes]
   * @param {() => number} [options.random]
   */
  constructor(engine, { recipes = SFX_RECIPES, random = Math.random } = {}) {
    this._engine = engine;
    this._recipes = recipes;
    this._random = random;
    this._buffers = new Map();
    this._active = new Map(); // name → [{ source, endsAt }]
    this._lastStart = new Map();
    this._activeCount = 0;
    engine.onUnlock(() => this._scheduleWarmup());
  }

  /** Names of all known effects. */
  get names() { return Object.keys(this._recipes); }

  /**
   * Play an effect.
   * @param {string} name
   * @param {{volume?: number, pan?: number, rate?: number}} [opts]
   * @returns {boolean} whether a sound was started
   */
  play(name, { volume = 1, pan = 0, rate = 1 } = {}) {
    const ctx = this._engine.ctx;
    const recipe = this._recipes[name];
    if (!ctx || !recipe || volume <= 0.001) return false;

    const now = ctx.currentTime;
    if (now - (this._lastStart.get(name) ?? -Infinity) < recipe.minInterval) return false;
    if (this._activeCount >= GLOBAL_MAX_VOICES && volume < 0.5) return false;

    const voices = this._pruneVoices(name, now);
    if (voices.length >= recipe.maxVoices) this._stopVoice(voices.shift());

    const source = ctx.createBufferSource();
    source.buffer = this._buffer(name);
    source.playbackRate.value = rate * (1 + (this._random() * 2 - 1) * recipe.variation);

    const gain = ctx.createGain();
    gain.gain.value = recipe.gain * volume;
    source.connect(gain);
    let tail = gain;
    if (ctx.createStereoPanner && pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      tail = panner;
    }
    tail.connect(this._engine.bus('sfx'));

    const voice = { source, endsAt: now + source.buffer.duration / source.playbackRate.value };
    source.onended = () => { this._activeCount = Math.max(0, this._activeCount - 1); voice.ended = true; };
    source.start(now);
    voices.push(voice);
    this._activeCount++;
    this._lastStart.set(name, now);
    return true;
  }

  /** Render (and cache) the buffer of an effect. */
  _buffer(name) {
    let buf = this._buffers.get(name);
    if (!buf) {
      buf = toAudioBuffer(this._engine.ctx, this._recipes[name].render(SFX_SAMPLE_RATE));
      this._buffers.set(name, buf);
    }
    return buf;
  }

  _pruneVoices(name, now) {
    let voices = this._active.get(name);
    if (!voices) { voices = []; this._active.set(name, voices); }
    for (let i = voices.length - 1; i >= 0; i--) {
      if (voices[i].ended || voices[i].endsAt <= now) voices.splice(i, 1);
    }
    return voices;
  }

  _stopVoice(voice) {
    try { voice.source.stop(); } catch { /* already stopped */ }
  }

  /** Render all buffers in small idle slices so the first play never hitches. */
  _scheduleWarmup() {
    const pending = this.names.filter((n) => !this._buffers.has(n));
    const step = () => {
      const deadline = Date.now() + 8;
      while (pending.length && Date.now() < deadline) this._buffer(pending.shift());
      if (pending.length) setTimeout(step, 30);
    };
    setTimeout(step, 50);
  }
}
