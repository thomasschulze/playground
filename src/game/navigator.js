import { findPath, bfs } from '../core/grid.js';
import { DIRS8, dist } from '../core/constants.js';
import { T } from '../data/tiles.js';

/** Automatische Fortbewegung: Pfadplanung, Reise zu Zielfeldern und Auto-Erkunden. Steuert das Spiel nur über dessen öffentliche Befehle. */
export class Navigator {
  constructor(game) { this.game = game; this.travel = null; }
  /** Folgt einem vorberechneten Pfad (z. B. bis neben ein Ziel). */
  followPath(path) { this.travel = { path, i: 0, goal: path[path.length - 1] }; return this.travelStep(); }
  planPath(x, y) {
    const p = this.game.player, L = this.game.level;
    if (!L.inBounds(x, y) || !L.explored[y * L.w + x]) return null;
    const pass = (nx, ny) => L.isWalkable(nx, ny) && !L.actorAt(nx, ny);
    if (x === p.x && y === p.y) return null;
    if (!L.isWalkable(x, y)) {
      const adj = findPath(L, p.x, p.y, x, y, pass, { goalAdjacent: true, maxNodes: 4000 });
      return adj;
    }
    return findPath(L, p.x, p.y, x, y, pass, { maxNodes: 5000 });
  }
  startTravel(x, y) {
    const path = this.planPath(x, y);
    if (!path || !path.length) { this.game.log('Dorthin führt kein Weg.', 'hint'); return false; }
    if (this.game.hostilesVisible(true).length) { this.travel = null; const n = path[0]; return this.game.step(n.x - this.game.player.x, n.y - this.game.player.y); }
    this.travel = { path, i: 0, goal: { x, y } };
    return this.travelStep();
  }
  travelStep() {
    const t = this.travel;
    if (!t || this.game.mode !== 'play') { this.travel = null; return false; }
    if (this.game.hostilesVisible(true).length) { this.travel = null; return false; }
    const p = this.game.player;
    const n = t.path[t.i];
    if (!n) { this.travel = null; return false; }
    if (!this.game.level.isFree(n.x, n.y)) { this.travel = null; return false; }
    t.i++;
    const hp = p.hp;
    const done = t.i >= t.path.length;
    const ok = this.game.step(n.x - p.x, n.y - p.y);
    if (!ok || p.hp < hp || done) this.travel = null;
    return ok;
  }
  exploreStep() {
    if (this.game.mode !== 'play') return 'stop';
    if (this.game.hostilesVisible(true).length) { this.game.log('Gegner in Sicht – Auto-Erkunden pausiert.', 'warn'); return 'stop'; }
    const p = this.game.player, L = this.game.level;
    // sichtbare Beute zuerst
    const loot = L.items.filter((g) => L.explored[g.y * L.w + g.x] && L.isWalkable(g.x, g.y)).map((g) => ({ x: g.x, y: g.y })).sort((a, b) => dist(a, p) - dist(b, p))[0];
    const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y) && L.explored[y * L.w + x];
    const d = bfs(L, p.x, p.y, pass, 200);
    let best = null, bd = 1e9;
    const consider = (x, y) => { const k = d[y * L.w + x]; if (k > 0 && k < bd) { bd = k; best = { x, y }; } };
    if (loot) consider(loot.x, loot.y);
    if (!best) {
      for (let y = 1; y < L.h - 1; y++) for (let x = 1; x < L.w - 1; x++) {
        const i = y * L.w + x;
        if (d[i] <= 0) continue;
        if (L.tiles[i] === T.AUSGANG || L.stairs[`${x},${y}`]) continue;
        let frontier = false;
        for (const [dx, dy] of DIRS8) if (!L.explored[(y + dy) * L.w + x + dx]) { frontier = true; break; }
        if (frontier) consider(x, y);
      }
    }
    if (!best) { this.game.log('Hier gibt es nichts mehr zu entdecken.', 'hint'); return 'done'; }
    const path = findPath(L, p.x, p.y, best.x, best.y, pass, { maxNodes: 6000 });
    if (!path || !path.length) return 'done';
    const hp = p.hp;
    const ok = this.game.step(path[0].x - p.x, path[0].y - p.y);
    return ok && p.hp >= hp ? 'ok' : 'stop';
  }
}
