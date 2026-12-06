// Pure DSP toolkit: renders procedural sounds into Float32Arrays.
// No Web Audio dependency – runs identically in the browser and in Node tests.

const TAU = Math.PI * 2;

/** Deterministic xorshift32 RNG returning floats in [0, 1). */
export function createRng(seed = 1) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** A parameter is either a constant or a function of (t seconds, p progress 0..1). */
const resolve = (v, t, p) => (typeof v === 'function' ? v(t, p) : v);

export const Waves = Object.freeze({
  sine: (ph) => Math.sin(TAU * ph),
  square: (ph, duty = 0.5) => ((ph % 1) < duty ? 1 : -1),
  saw: (ph) => 2 * (ph % 1) - 1,
  triangle: (ph) => { const x = ph % 1; return x < 0.5 ? 4 * x - 1 : 3 - 4 * x; },
});

/** Envelope and sweep builders producing (t, p) => value functions. */
export const Env = Object.freeze({
  /** Exponential decay with time constant `tau` seconds. */
  exp: (tau, peak = 1) => (t) => peak * Math.exp(-t / tau),
  /** Linear attack then exponential decay. */
  perc: (attack, tau, peak = 1) => (t) => (t < attack ? peak * (t / attack) : peak * Math.exp(-(t - attack) / tau)),
  /** Attack, hold at 1, linear release over the last `release` fraction of the note. */
  swell: (attackFrac, releaseFrac, peak = 1) => (t, p) => {
    if (p < attackFrac) return peak * (p / attackFrac);
    if (p > 1 - releaseFrac) return peak * Math.max(0, (1 - p) / releaseFrac);
    return peak;
  },
  /** Exponential frequency sweep from f0 to f1 across the note. */
  sweep: (f0, f1) => (t, p) => f0 * Math.pow(f1 / f0, p),
  /** Linear interpolation from a to b across the note. */
  lerp: (a, b) => (t, p) => a + (b - a) * p,
  /** Multiplies two parameter functions/constants. */
  mul: (a, b) => (t, p) => resolve(a, t, p) * resolve(b, t, p),
  /** Sinusoidal modulation: base * (1 + depth * sin(2π rate t)). */
  vibrato: (base, rate, depth) => (t, p) => resolve(base, t, p) * (1 + depth * Math.sin(TAU * rate * t)),
});

/**
 * Chamberlin state-variable filter. Stateful – one instance per signal path.
 * mode: 'lp' | 'bp' | 'hp'
 */
export class StateVariableFilter {
  constructor(sampleRate, mode = 'lp') {
    this.sampleRate = sampleRate;
    this.mode = mode;
    this.low = 0;
    this.band = 0;
  }

  process(x, cutoff, q = 1) {
    const fc = Math.min(Math.max(cutoff, 20), this.sampleRate / 6);
    const f = 2 * Math.sin(Math.PI * fc / this.sampleRate);
    const damping = 1 / Math.max(q, 0.5);
    this.low += f * this.band;
    const high = x - this.low - damping * this.band;
    this.band += f * high;
    if (this.mode === 'hp') return high;
    if (this.mode === 'bp') return this.band;
    return this.low;
  }
}

/**
 * Mono sample buffer with additive generators and in-place post effects.
 * All generator calls mix into the buffer; effects return `this` for chaining.
 */
export class SampleBuffer {
  constructor(sampleRate, duration) {
    this.sampleRate = sampleRate;
    this.data = new Float32Array(Math.max(1, Math.ceil(sampleRate * duration)));
  }

  get duration() { return this.data.length / this.sampleRate; }

  _span(start, dur) {
    const i0 = Math.max(0, Math.floor(start * this.sampleRate));
    const n = Math.min(this.data.length - i0, Math.floor(dur * this.sampleRate));
    return { i0, n: Math.max(0, n) };
  }

  /** Oscillator. freq/amp/duty may be constants or (t, p) functions. */
  tone({ start = 0, dur, freq, wave = 'sine', amp = 1, duty = 0.5 }) {
    const osc = Waves[wave];
    const sr = this.sampleRate;
    const { i0, n } = this._span(start, dur);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const p = i / n;
      phase += resolve(freq, t, p) / sr;
      this.data[i0 + i] += resolve(amp, t, p) * osc(phase, resolve(duty, t, p));
    }
    return this;
  }

  /**
   * Filtered white noise. `hold` > 1 keeps each random value for that many samples
   * (sample & hold) which gives a crunchy, lo-fi texture.
   */
  noise({ start = 0, dur, amp = 1, filter = null, cutoff = 1000, q = 1, hold = 1, seed = 7 }) {
    const rng = createRng(seed);
    const svf = filter ? new StateVariableFilter(this.sampleRate, filter) : null;
    const sr = this.sampleRate;
    const { i0, n } = this._span(start, dur);
    let value = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const p = i / n;
      if (i % hold === 0) value = rng() * 2 - 1;
      const x = svf ? svf.process(value, resolve(cutoff, t, p), resolve(q, t, p)) : value;
      this.data[i0 + i] += resolve(amp, t, p) * x;
    }
    return this;
  }

  /** Sparse random impulses (debris, crackle). density = impulses per second. */
  crackle({ start = 0, dur, density = 40, amp = 0.5, decay = 0.004, seed = 3 }) {
    const rng = createRng(seed);
    const sr = this.sampleRate;
    const { i0, n } = this._span(start, dur);
    const len = Math.floor(decay * sr * 5);
    for (let i = 0; i < n; i++) {
      if (rng() >= density / sr) continue;
      const a = resolve(amp, i / sr, i / n) * (0.4 + rng() * 0.6) * (rng() < 0.5 ? -1 : 1);
      for (let k = 0; k < len && i0 + i + k < this.data.length; k++) {
        this.data[i0 + i + k] += a * Math.exp(-k / (decay * sr)) * (rng() * 2 - 1);
      }
    }
    return this;
  }

  /** Mix another buffer in at `start` seconds. */
  mix(other, start = 0, gain = 1) {
    const i0 = Math.floor(start * this.sampleRate);
    const n = Math.min(other.data.length, this.data.length - i0);
    for (let i = 0; i < n; i++) this.data[i0 + i] += other.data[i] * gain;
    return this;
  }

  /** Apply a filter over the whole buffer; cutoff may vary over time. */
  filter(mode, cutoff, q = 1) {
    const svf = new StateVariableFilter(this.sampleRate, mode);
    const n = this.data.length;
    for (let i = 0; i < n; i++) this.data[i] = svf.process(this.data[i], resolve(cutoff, i / this.sampleRate, i / n), q);
    return this;
  }

  /** Soft saturation (tanh). */
  drive(amount = 2) {
    const norm = Math.tanh(amount);
    for (let i = 0; i < this.data.length; i++) this.data[i] = Math.tanh(this.data[i] * amount) / norm;
    return this;
  }

  /** Bit depth + sample-rate reduction for a retro grit. */
  crush(bits = 8, downsample = 1) {
    const levels = Math.pow(2, bits - 1);
    let held = 0;
    for (let i = 0; i < this.data.length; i++) {
      if (i % downsample === 0) held = Math.round(this.data[i] * levels) / levels;
      this.data[i] = held;
    }
    return this;
  }

  /** Feedback echo (delay in seconds). */
  echo(delay = 0.12, feedback = 0.35, mix = 0.35) {
    const d = Math.max(1, Math.floor(delay * this.sampleRate));
    const wet = new Float32Array(this.data.length);
    for (let i = d; i < this.data.length; i++) wet[i] = (this.data[i - d] + wet[i - d]) * feedback;
    for (let i = 0; i < this.data.length; i++) this.data[i] += wet[i] * mix;
    return this;
  }

  /** Linear fade in/out (seconds) to avoid clicks. */
  fade(fadeIn = 0.002, fadeOut = 0.01) {
    const sr = this.sampleRate;
    const n = this.data.length;
    const fi = Math.min(n, Math.floor(fadeIn * sr));
    const fo = Math.min(n, Math.floor(fadeOut * sr));
    for (let i = 0; i < fi; i++) this.data[i] *= i / fi;
    for (let i = 0; i < fo; i++) this.data[n - 1 - i] *= i / fo;
    return this;
  }

  peak() {
    let m = 0;
    for (let i = 0; i < this.data.length; i++) { const a = Math.abs(this.data[i]); if (a > m) m = a; }
    return m;
  }

  /** Scale so the absolute peak equals `target`. */
  normalize(target = 0.9) {
    const m = this.peak();
    if (m > 1e-6) { const g = target / m; for (let i = 0; i < this.data.length; i++) this.data[i] *= g; }
    return this;
  }
}

/** MIDI note number → frequency in Hz. */
export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
