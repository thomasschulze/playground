import { codeForMission, missionForCode } from './missionCodes.js';

// Campaign progress: which planets are conquered and which missions are unlocked.

export class CampaignProgress {
  /**
   * @param {import('./SafeStorage.js').SafeStorage} storage
   * @param {number[]} missionIds campaign order
   */
  constructor(storage, missionIds) {
    this._storage = storage;
    this._ids = missionIds;
    const saved = storage.readJson('progress', null);
    this._conquered = new Set(saved && Array.isArray(saved.conquered) ? saved.conquered.filter((id) => missionIds.includes(id)) : []);
    this._unlocked = saved && missionIds.includes(saved.unlocked) ? saved.unlocked : missionIds[0];
    this._best = (saved && saved.best) || {};
  }

  /** Id of the furthest mission in campaign order that is unlocked. */
  get highestUnlockedId() { return this._unlocked; }

  /** True when the player has started (anything beyond the first mission unlocked or conquered). */
  get started() { return this._conquered.size > 0 || this._unlocked !== this._ids[0]; }

  get complete() { return this._ids.every((id) => this._conquered.has(id)); }

  isUnlocked(id) { return this._ids.indexOf(id) <= this._ids.indexOf(this._unlocked); }
  isConquered(id) { return this._conquered.has(id); }
  bestRating(id) { return this._best[id] || 0; }

  /** First unlocked mission that is not conquered yet (the "current" target). */
  nextTarget() {
    return this._ids.find((id) => this.isUnlocked(id) && !this._conquered.has(id)) ?? this._unlocked;
  }

  /** Mark a mission as won and unlock the next one. */
  conquer(id, rating = 1) {
    this._conquered.add(id);
    this._best[id] = Math.max(this._best[id] || 0, rating);
    const next = this._ids[this._ids.indexOf(id) + 1];
    if (next !== undefined && this._ids.indexOf(next) > this._ids.indexOf(this._unlocked)) this._unlocked = next;
    this._save();
  }

  /** Mission codes: mark every mission before `id` conquered and unlock `id`. */
  conquerUpTo(id) {
    if (!this._ids.includes(id)) return;
    const idx = this._ids.indexOf(id);
    for (let i = 0; i < idx; i++) this._conquered.add(this._ids[i]);
    if (idx > this._ids.indexOf(this._unlocked)) this._unlocked = id;
    this._save();
  }

  /** 6-character code that unlocks mission `id` (shown on the briefing). */
  codeFor(id) { return codeForMission(id); }

  /** Redeem a mission code. Returns the unlocked mission id or null. */
  redeemCode(code) {
    const id = missionForCode(code, this._ids);
    if (id !== null) this.conquerUpTo(id);
    return id;
  }

  reset() {
    this._conquered.clear();
    this._unlocked = this._ids[0];
    this._best = {};
    this._save();
  }

  _save() {
    this._storage.writeJson('progress', { conquered: [...this._conquered], unlocked: this._unlocked, best: this._best });
  }
}
