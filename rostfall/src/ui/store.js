import { serializeGame, loadGame, encodeSave, decodeSave } from '../game/saveload.js';

const KEY = 'rostfall.save.v3', OPT = 'rostfall.options';
const mem = {};
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
};

/** Persistenz: localStorage (falls verfügbar) plus Export-/Import-Code als Rückfallebene. */
export class Store {
  constructor(game) { this.game = game; }
  hasSave() { return !!ls.get(KEY); }
  save() { if (!this.game.player || this.game.mode !== 'play') return false; try { ls.set(KEY, JSON.stringify(serializeGame(this.game))); return true; } catch (e) { return false; } }
  load() { const raw = ls.get(KEY); if (!raw) return false; try { loadGame(this.game, JSON.parse(raw)); return true; } catch (e) { console.warn(e); return false; } }
  exportCode() { return encodeSave(serializeGame(this.game)); }
  importCode(code) { try { loadGame(this.game, decodeSave(code)); return true; } catch (e) { return false; } }
  options() { try { return JSON.parse(ls.get(OPT) || '{}'); } catch (e) { return {}; } }
  saveOptions(o) { ls.set(OPT, JSON.stringify(o)); }
}
