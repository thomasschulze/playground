import { GAME_SPEEDS, DIFFICULTIES } from '../data/options.js';

// Player settings: volumes, announcer, scroll and game speed, difficulty.
// Persisted through SafeStorage; observers are notified on every change so the audio
// layer (and anything else) can apply them.

const DEFAULTS = Object.freeze({
  master: 0.8,
  music: 0.6,
  sfx: 0.8,
  voice: 0.9,
  voiceEnabled: true,
  scrollSpeed: 1,      // multiplier 0.5 .. 2
  gameSpeed: 1,        // one of GAME_SPEEDS
  difficulty: 'normal',
  edgeScroll: true,
});


/**
 * @typedef {'master'|'music'|'sfx'|'voice'|'voiceEnabled'|'scrollSpeed'|'gameSpeed'|'difficulty'|'edgeScroll'} SettingKey
 */

export class Settings {
  /** @param {import('./SafeStorage.js').SafeStorage} storage */
  constructor(storage) {
    this._storage = storage;
    this._values = { ...DEFAULTS, ...storage.readJson('settings', {}) };
    if (!GAME_SPEEDS.includes(this._values.gameSpeed)) this._values.gameSpeed = 1;
    if (!DIFFICULTIES.some((d) => d.key === this._values.difficulty)) this._values.difficulty = 'normal';
    this._listeners = new Set();
  }

  /** @param {SettingKey} key  unknown keys are a programming error and throw */
  get(key) {
    if (!(key in DEFAULTS)) throw new Error(`Unknown setting: ${key}`);
    return this._values[key];
  }

  /** @param {SettingKey} key  unknown keys are a programming error and throw */
  set(key, value) {
    if (!(key in DEFAULTS)) throw new Error(`Unknown setting: ${key}`);
    if (this._values[key] === value) return;
    this._values[key] = value;
    this._storage.writeJson('settings', this._values);
    for (const fn of this._listeners) fn(key, value, this);
  }

  /** Step the game speed up (+1) or down (-1). Returns the new speed. */
  stepGameSpeed(direction) {
    const i = GAME_SPEEDS.indexOf(this._values.gameSpeed);
    const next = GAME_SPEEDS[Math.max(0, Math.min(GAME_SPEEDS.length - 1, i + direction))];
    this.set('gameSpeed', next);
    return next;
  }

  /** Subscribe to changes. Returns an unsubscribe function. */
  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }
}
