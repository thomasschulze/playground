// MusicPlayer: owns the realtime lookahead timer, crossfades between tracks and
// remembers the requested track until the audio engine is unlocked.

import { TRACKS } from './music-tracks.js';
import { TrackPlayer } from './sequencer.js';

const TIMER_MS = 50;
const LOOKAHEAD_SEC = 0.6;
const START_DELAY_SEC = 0.08;

export class MusicPlayer {
  /**
   * @param {import('./engine.js').AudioEngine} engine
   * @param {{tracks?: Record<string, object>, timers?: {setInterval: Function, clearInterval: Function}}} [options]
   */
  constructor(engine, { tracks = TRACKS, timers = globalThis } = {}) {
    this._engine = engine;
    this._tracks = tracks;
    this._timers = timers;
    this._current = null;     // { key, player }
    this._fading = [];        // [{ player, endsAt }]
    this._requested = null;   // { key, fade, intensity } waiting for unlock
    this._intensity = null;
    this._timer = null;
    this._seed = 1;
    engine.onUnlock(() => {
      if (this._requested) {
        const { key, fade, intensity } = this._requested;
        this._requested = null;
        this.play(key, { fade, intensity });
      }
    });
  }

  /** Key of the track currently playing (or requested), or null. */
  get current() { return this._current?.key ?? this._requested?.key ?? null; }

  get trackKeys() { return Object.keys(this._tracks); }

  /**
   * Crossfade to a track. Playing the current track again is a no-op.
   * @param {string} key
   * @param {{fade?: number, intensity?: number}} [opts]
   */
  play(key, { fade = 1.5, intensity } = {}) {
    const spec = this._tracks[key];
    if (!spec) return false;
    if (!this._engine.ctx) { this._requested = { key, fade, intensity }; return true; }
    if (this._current?.key === key && !this._current.player.finished) return true;

    const ctx = this._engine.ctx;
    this._retireCurrent(fade);
    this._intensity = intensity ?? spec.intensity ?? 1;
    const player = new TrackPlayer(ctx, this._engine.bus('music'), spec, { seed: this._seed++, intensity: this._intensity });
    player.start(ctx.currentTime + START_DELAY_SEC, spec.loop === false ? 0.05 : fade);
    this._current = { key, player };
    this._ensureTimer();
    this._tick();
    return true;
  }

  /** Fade out and stop whatever is playing. */
  stop(fade = 1) {
    this._requested = null;
    this._retireCurrent(fade);
  }

  /** 0..1 – layers flagged with minIntensity (battle layer) come in at higher levels. */
  setIntensity(level) {
    this._intensity = Math.min(1, Math.max(0, level));
    this._current?.player.setIntensity(this._intensity);
  }

  get intensity() { return this._intensity ?? 0; }

  _retireCurrent(fade) {
    if (!this._current) return;
    const endsAt = this._current.player.fadeOut(fade);
    this._fading.push({ player: this._current.player, endsAt });
    this._current = null;
  }

  _ensureTimer() {
    if (this._timer === null) this._timer = this._timers.setInterval(() => this._tick(), TIMER_MS);
  }

  _tick() {
    const ctx = this._engine.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this._current) {
      const player = this._current.player;
      // A throttled background tab can fall far behind: skip ahead instead of bursting notes.
      if (player.nextBarTime < now - 0.25) player.resync(now + START_DELAY_SEC);
      player.scheduleUntil(now + LOOKAHEAD_SEC);
      if (player.finished && now > player.nextBarTime + 2) {
        player.dispose();
        this._current = null;
      }
    }

    this._fading = this._fading.filter((f) => {
      if (now < f.endsAt + 0.1) return true;
      f.player.dispose();
      return false;
    });

    if (!this._current && this._fading.length === 0 && this._timer !== null) {
      this._timers.clearInterval(this._timer);
      this._timer = null;
    }
  }
}
