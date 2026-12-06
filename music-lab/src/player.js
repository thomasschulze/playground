// Realtime player for one track spec: AudioContext + master chain + lookahead scheduler (see music.js of the game).

import { TrackPlayer } from './sequencer.js';
import { buildMaster } from './master.js';

const TIMER_MS = 50;
const LOOKAHEAD_SEC = 0.6;
const START_DELAY_SEC = 0.08;

export class LabPlayer {
  constructor() {
    this.ctx = null;
    this._master = null;
    this._analyser = null;
    this._track = null;
    this._timer = null;
    this._volume = 0.8;
    this._onEnd = null;
  }

  get playing() { return !!this._track; }

  /** Bar position for the UI: { section, barInSection, bar } or null. */
  get position() {
    const t = this._track;
    return t ? { section: t._section, barInSection: t._barInSection, bar: t._barsPlayed } : null;
  }

  /** Create/resume the AudioContext – must run inside a user gesture. */
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this._master = buildMaster(this.ctx, { master: this._volume });
      this._analyser = this.ctx.createAnalyser();
      this._analyser.fftSize = 1024;
      this._master.tap.connect(this._analyser);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  /** Start (or restart) the spec. Restart crossfades over `fade` seconds. */
  play(spec, { seed = 1, intensity, fade = 0.05, onEnd } = {}) {
    this.unlock();
    this._retire(fade);
    this._onEnd = onEnd || null;
    const track = new TrackPlayer(this.ctx, this._master.input, spec, { seed, intensity });
    track.start(this.ctx.currentTime + START_DELAY_SEC, spec.loop === false ? 0.05 : Math.max(0.05, fade));
    this._track = track;
    this._ensureTimer();
    this._tick();
  }

  stop(fade = 0.2) {
    this._retire(fade);
    this._track = null;
    clearInterval(this._timer);
    this._timer = null;
  }

  setIntensity(level) { this._track?.setIntensity(level); }

  setVolume(v) {
    this._volume = Math.min(1, Math.max(0, v));
    if (this._master) this._master.master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.03);
  }

  /** Output level 0..1 (RMS of the last block), for the meter. */
  level() {
    if (!this._analyser) return 0;
    const buf = new Float32Array(this._analyser.fftSize);
    this._analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.min(1, Math.sqrt(sum / buf.length) * 3);
  }

  _retire(fade) {
    const old = this._track;
    if (!old) return;
    const end = old.fadeOut(fade);
    setTimeout(() => old.dispose(), Math.max(0, (end - this.ctx.currentTime) * 1000) + 3000);
  }

  _ensureTimer() {
    if (this._timer) return;
    this._timer = setInterval(() => this._tick(), TIMER_MS);
  }

  _tick() {
    const track = this._track;
    if (!track) return;
    const now = this.ctx.currentTime;
    if (track.nextBarTime < now - 0.25) track.resync(now + 0.05);
    track.scheduleUntil(now + LOOKAHEAD_SEC);
    if (track.finished && track.nextBarTime < now - 2) {
      const cb = this._onEnd;
      this.stop();
      cb?.();
    }
  }
}
