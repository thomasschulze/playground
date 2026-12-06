// localStorage wrapper that never throws. In sandboxed frames storage may be missing or
// refuse access; the game then keeps state only in memory for the session.

export class SafeStorage {
  /** @param {object} env global object that may expose `localStorage` */
  constructor(env, prefix = 'stellar-dominion.') {
    this.prefix = prefix;
    this._memory = new Map();
    this._backend = null;
    try {
      const ls = env.localStorage;
      const probe = prefix + '__probe';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      this._backend = ls;
    } catch {
      this._backend = null;
    }
  }

  /** Whether values survive a page reload. */
  get persistent() {
    return this._backend !== null;
  }

  readJson(key, fallback) {
    try {
      const raw = this._backend ? this._backend.getItem(this.prefix + key) : this._memory.get(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  writeJson(key, value) {
    const raw = JSON.stringify(value);
    this._memory.set(key, raw);
    try {
      if (this._backend) this._backend.setItem(this.prefix + key, raw);
    } catch {
      /* quota or permission problems: memory copy remains */
    }
  }
}
