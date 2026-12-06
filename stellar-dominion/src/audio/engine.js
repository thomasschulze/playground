// Audio engine: owns the AudioContext and the mixer graph.
//
//   music ─┐
//   sfx   ─┼─► master ─► glue compressor ─► limiter ─► destination
//   voice ─┘
//
// The context is created lazily on unlock() (browsers require a user gesture).
// Without Web Audio (Node, old browsers) the engine stays unavailable and every
// consumer degrades to a silent no-op.

export const BUS_NAMES = Object.freeze(['music', 'sfx', 'voice']);

const DEFAULT_VOLUMES = Object.freeze({ master: 0.8, music: 0.55, sfx: 0.8, voice: 1.0 });
const DUCK_LEVEL = 0.45;
const RAMP_SEC = 0.05;

const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));

export class AudioEngine {
  /** @param {object} [env] global object to look up AudioContext on (injectable for tests). */
  constructor(env = globalThis) {
    this._AudioContextCtor = env.AudioContext || env.webkitAudioContext || null;
    this.ctx = null;
    this._buses = {};
    this._master = null;
    this._volumes = { ...DEFAULT_VOLUMES };
    this._muted = false;
    this._ducked = false;
    this._unlockListeners = [];
  }

  /** True when the platform supports Web Audio at all. */
  get available() { return this._AudioContextCtor !== null; }

  /** True once unlock() created a context (it may still be suspended by the browser). */
  get started() { return this.ctx !== null; }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  /**
   * Create/resume the AudioContext. Call from a user gesture handler.
   * @returns {boolean} whether audio is usable.
   */
  unlock() {
    if (!this.available) return false;
    if (!this.ctx) {
      try {
        this.ctx = new this._AudioContextCtor({ latencyHint: 'interactive' });
      } catch {
        this._AudioContextCtor = null;
        return false;
      }
      this._buildGraph();
      const listeners = this._unlockListeners.splice(0);
      for (const fn of listeners) fn(this.ctx);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  /** Run `fn(ctx)` once the context exists (immediately if it already does). */
  onUnlock(fn) {
    if (this.ctx) fn(this.ctx);
    else this._unlockListeners.push(fn);
  }

  /** @returns {AudioNode|null} input node of a bus ('music' | 'sfx' | 'voice'). */
  bus(name) { return this._buses[name] || null; }

  getVolumes() { return { ...this._volumes }; }

  setVolumes(volumes = {}) {
    for (const key of Object.keys(DEFAULT_VOLUMES)) {
      if (volumes[key] !== undefined) this._volumes[key] = clamp01(volumes[key]);
    }
    this._applyVolumes();
  }

  setMuted(muted) {
    this._muted = !!muted;
    this._applyVolumes();
  }

  /** Lower the music bus while the announcer speaks. */
  setDucked(ducked) {
    this._ducked = !!ducked;
    this._applyVolumes();
  }

  /** Effective linear volume of a bus including master (used for speechSynthesis). */
  effectiveVolume(bus) {
    if (this._muted) return 0;
    return this._volumes.master * (this._volumes[bus] ?? 1);
  }

  _buildGraph() {
    const ctx = this.ctx;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.knee.value = 12;
    glue.ratio.value = 3.5;
    glue.attack.value = 0.004;
    glue.release.value = 0.25;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.1;

    this._master = ctx.createGain();
    this._master.connect(glue);
    glue.connect(limiter);
    limiter.connect(ctx.destination);

    for (const name of BUS_NAMES) {
      const g = ctx.createGain();
      g.connect(this._master);
      this._buses[name] = g;
    }
    this._applyVolumes();
  }

  _applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const set = (node, value) => {
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(value, t, RAMP_SEC);
    };
    set(this._master, this._muted ? 0 : this._volumes.master);
    set(this._buses.music, this._volumes.music * (this._ducked ? DUCK_LEVEL : 1));
    set(this._buses.sfx, this._volumes.sfx);
    set(this._buses.voice, this._volumes.voice);
  }
}
