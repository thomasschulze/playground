import { Game } from '../src/game/game.js';
import { findPath } from '../src/core/grid.js';
import { CLASSES } from '../src/data/classes.js';
import { SKILLS } from '../src/data/skills.js';
import { canUseSkill, validTargets } from '../src/game/skillbook.js';

const cls = process.argv[2] || 'brecher';
const dungeon = process.argv[3] || 'ruinen';
const maxTurns = Number(process.argv[4] || 4000);
const g = new Game();
g.newGame({ classId: cls, name: 'Bot', seed: Number(process.argv[5] || 42) });
let floor = 0;
g.enterLevel(`${dungeon}:0`, 'stairs', 'lager');
let deaths = 0;
for (let i = 0; i < maxTurns; i++) {
  if (i < 6) console.log("iter", i, g.mode, g.turn, g.player.x, g.player.y);
  if (g.mode === 'dead') { deaths++; g.respawn(); g.enterLevel(`${dungeon}:0`, 'stairs', 'lager'); floor = 0; continue; }
  if (g.mode === 'victory') { console.log('VICTORY at turn', g.turn); break; }
  const p = g.player, L = g.level;
  if (p.hp < p.maxHp * 0.4 && g.quickHeal()) continue;
  // Gefahrenfelder meiden
  const danger = new Set();
  for (const a of L.actors) if (a.pending) for (const t of a.pending.tiles) danger.add(t.x + ',' + t.y);
  if (danger.has(p.x + ',' + p.y)) {
    const opts = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].filter(([dx,dy]) => g.canStep(p,dx,dy) && L.isFree(p.x+dx,p.y+dy) && !danger.has((p.x+dx)+','+(p.y+dy)));
    if (opts.length) { g.step(...opts[0]); continue; }
  }
  const enemies = L.actors.filter((a) => a.kind === 'enemy' && a.alive);
  const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
  const target = enemies.map((e) => ({ e, d: Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) })).sort((a, b) => a.d - b.d)[0];
  if (target && (target.d <= 9 || g.hostilesVisible(true).length)) {
    // Skills
    let used = false;
    for (const id of [...CLASSES[p.classId].skills].reverse()) {
      if (!canUseSkill(g, id).ok) continue;
      const def = SKILLS[id];
      const vt = validTargets(g, id);
      if (def.target === 'self') { if (id === 'schutzfeld' || id === 'adrenalinschub') { if (p.hp < p.maxHp * 0.7 && enemies.some(e=>e.d<4||true)) { used = g.useSkill(id, null); } } else if (id==='emp_puls'||id==='wirbelhieb') { used = vt.length && g.useSkill(id, null); } }
      else if (def.target === 'enemy') { const v = vt.find((t) => t.x === target.e.x && t.y === target.e.y); if (v) used = g.useSkill(id, v); }
      else if (def.target === 'tile' && ['sperrfeuer','ueberlastung'].includes(id)) { const v = vt.find((t) => t.x === target.e.x && t.y === target.e.y); if (v) used = g.useSkill(id, v); }
      if (used) break;
    }
    if (used) continue;
    if (g.canAttack(target.e) && target.e.state !== 'sleep' || (g.canAttack(target.e))) { g.attack(target.e); continue; }
    const path = findPath(L, p.x, p.y, target.e.x, target.e.y, pass, { goalAdjacent: p.range <= 1 || true, maxNodes: 3000 });
    if (path && path.length) { if (p.range > 1 && target.d <= p.range && target.d > 1) { g.attack(target.e) || g.step(path[0].x - p.x, path[0].y - p.y); } else g.step(path[0].x - p.x, path[0].y - p.y); continue; }
  }
  const r = g.exploreStep();
  if (r === 'done' || r === 'stop') {
    // Treppe suchen
    const st = Object.entries(L.stairs).find(([k, s]) => s.to === `${dungeon}:${floor + 1}`);
    if (st) { const [x, y] = st[0].split(',').map(Number); const path = findPath(L, p.x, p.y, x, y, pass, { maxNodes: 8000 }); if (path && path.length) { g.step(path[0].x - p.x, path[0].y - p.y); continue; } else { g.interact(); if (L.id !== g.level.id) floor++; } }
    if (st && p.x === +st[0].split(',')[0] && p.y === +st[0].split(',')[1]) { g.useStairs(L.stairs[st[0]]); floor++; }
    else if (!st && r === 'done') { const bossAlive = enemies.find(e => e.boss); if (bossAlive) { const path = findPath(L, p.x, p.y, bossAlive.x, bossAlive.y, pass, {goalAdjacent:true,maxNodes:8000}); if (path&&path.length) g.step(path[0].x-p.x, path[0].y-p.y); } else { console.log('cleared', g.level.id); break; } }
    else if (r === 'stop') { g.wait(); }
  }
}
const p = g.player;
console.log(cls, dungeon, 'turn', g.turn, 'lvl', p.level, 'hp', p.hp + '/' + p.maxHp, 'kills', g.stats.kills, 'deaths', deaths, 'floor', g.level.id, 'xp', p.xp, 'gold', p.gold);
