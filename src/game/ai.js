import { ENEMIES } from '../data/enemies.js';
import { dist, DIRS8 } from '../core/constants.js';
import { hasLOS, findPath, line } from '../core/grid.js';
import { makeEnemy } from './actor.js';
import { addStatus } from './status.js';
import { rollDamage, hitChance } from './combat.js';

const barkChance = 0.28;

/** Darf von (ax,ay) nach (bx,by) angegriffen/gegangen werden (keine Ecken schneiden)? */
export function adjacentOK(L, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1) return false;
  if (dx !== 0 && dy !== 0 && (!L.isWalkable(ax + dx, ay) || !L.isWalkable(ax, ay + dy))) return false;
  return true;
}

function bark(game, a, force = false) {
  const t = ENEMIES[a.tpl];
  if (!t || !t.barks || !game.visibleToPlayer(a)) return;
  if (force || game.rng.chance(barkChance)) game.emit('bark', { actor: a, text: game.rng.pick(t.barks) });
}

function stepToward(game, a, tx, ty, { adjacent = true } = {}) {
  const L = game.level;
  const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
  const path = findPath(L, a.x, a.y, tx, ty, pass, { maxNodes: 600, goalAdjacent: adjacent });
  if (path && path.length) return game.moveActor(a, path[0].x, path[0].y);
  // Fallback: gierig
  let best = null, bd = dist(a, { x: tx, y: ty }) * 10 + 5;
  for (const [dx, dy] of DIRS8) {
    const nx = a.x + dx, ny = a.y + dy;
    if (!adjacentOK(L, a.x, a.y, nx, ny) || !L.isFree(nx, ny)) continue;
    const d = Math.hypot(nx - tx, ny - ty) * 10;
    if (d < bd) { bd = d; best = [nx, ny]; }
  }
  return best ? game.moveActor(a, best[0], best[1]) : false;
}
function stepAway(game, a, from) {
  const L = game.level;
  let best = null, bd = Math.hypot(a.x - from.x, a.y - from.y);
  for (const [dx, dy] of DIRS8) {
    const nx = a.x + dx, ny = a.y + dy;
    if (!adjacentOK(L, a.x, a.y, nx, ny) || !L.isFree(nx, ny)) continue;
    const d = Math.hypot(nx - from.x, ny - from.y);
    if (d > bd + 0.2) { bd = d; best = [nx, ny]; }
  }
  return best ? game.moveActor(a, best[0], best[1]) : false;
}

/** Nahkampfangriff eines Gegners gegen den Spieler (mit Trefferwurf). */
export function enemyMelee(game, a, mult = 1) {
  const p = game.player;
  game.emit('attack', { attacker: a, target: p, kind: 'melee' });
  const ch = hitChance(a, p);
  if (!game.rng.chance(ch / 100)) { game.emit('miss', { attacker: a, target: p }); game.log(`${a.name} verfehlt dich.`, 'miss'); return; }
  const r = rollDamage(game.rng, a, p, { mult: mult * game.diff.enemyDmg, element: a.element });
  game.damage(a, p, r.dmg, a.element, { crit: r.crit });
  const t = ENEMIES[a.tpl];
  if (t?.effect && p.alive && game.rng.chance(0.45)) addStatus(game, p, t.effect[0], t.effect[1], t.effect[2]);
}

/** Setzt eine Gefahrenzone, die im NÄCHSTEN Zug dieses Gegners auslöst. */
function telegraph(game, a, kind, tiles, extra = {}) {
  a.pending = { kind, tiles, ...extra };
  game.emit('telegraph', { actor: a, kind, tiles });
}

function resolvePending(game, a) {
  const pd = a.pending; a.pending = null;
  const p = game.player;
  const L = game.level;
  if (pd.kind === 'charge') {
    // bewegt sich entlang der Linie bis zum Hindernis; trifft den Spieler, falls er im Weg steht
    let hit = false;
    for (const t of pd.tiles) {
      if (p.x === t.x && p.y === t.y) { hit = true; break; }
      if (!L.isFree(t.x, t.y)) break;
      game.moveActor(a, t.x, t.y, { fast: true });
    }
    if (hit) {
      game.emit('attack', { attacker: a, target: p, kind: 'melee' });
      const r = rollDamage(game.rng, a, p, { mult: 1.4 * game.diff.enemyDmg, canCrit: false });
      game.damage(a, p, r.dmg, 'physisch', {});
      addStatus(game, p, 'betaeubt', 1);
    }
    return;
  }
  const el = pd.element || a.element;
  game.emit('fx', { name: pd.kind === 'shot' ? 'shot' : 'blast', tiles: pd.tiles, from: { x: a.x, y: a.y }, element: el });
  if (pd.kind === 'shot' && !hasLOS(L, a.x, a.y, pd.tiles[0].x, pd.tiles[0].y)) return;
  for (const t of pd.tiles) {
    if (p.x === t.x && p.y === t.y) {
      const r = rollDamage(game.rng, a, p, { mult: (pd.mult || 1) * game.diff.enemyDmg, element: el, canCrit: false });
      game.damage(a, p, r.dmg, el, {});
      if (pd.status && p.alive) addStatus(game, p, ...pd.status);
      break;
    }
  }
}

function summon(game, a, tpl, n) {
  const L = game.level;
  let made = 0;
  for (const [dx, dy] of game.rng.shuffle([...DIRS8, [2, 0], [-2, 0], [0, 2], [0, -2]])) {
    if (made >= n) break;
    const x = a.x + dx, y = a.y + dy;
    if (!L.isFree(x, y) || (x === game.player.x && y === game.player.y)) continue;
    const m = makeEnemy(tpl, Math.max(1, a.level - 1), x, y, game.rng, { state: 'hunt' });
    m.lastKnown = { x: game.player.x, y: game.player.y }; m.summoned = true; m.summonedBy = a.id; m.energy = 0;
    L.addActor(m); made++;
    game.emit('fx', { name: 'spawn', x, y });
  }
  if (made) a.minions = (a.minions || 0) + made;
  return made;
}
const countMinions = (game, a) => game.level.actors.filter((o) => o.summoned && o.alive && o.summonedBy === a.id).length;

function alertAllies(game, a) {
  for (const o of game.level.actors) {
    if (o === a || o.kind !== 'enemy' || !o.alive || o.state === 'hunt') continue;
    if (dist(o, a) <= 7) { o.state = 'hunt'; o.lastKnown = { x: game.player.x, y: game.player.y }; o.energy = Math.min(o.energy, 60); }
  }
}

/** Hauptentscheidung eines Gegners pro Zug. */
export function takeTurn(game, a) {
  const p = game.player, L = game.level, t = ENEMIES[a.tpl];
  if (a.pending) { resolvePending(game, a); return; }
  const d = dist(a, p);
  const sees = d <= t.sight && hasLOS(L, a.x, a.y, p.x, p.y);

  if (a.state === 'sleep') {
    if (d <= 1 || (d <= 4 && sees && game.rng.chance(0.3))) { a.state = 'hunt'; a.lastKnown = { x: p.x, y: p.y }; game.emit('alert', { actor: a }); bark(game, a, true); }
    return;
  }
  if (a.state === 'idle') {
    if (sees) { // Reaktionszeit: erster Zug nur Aufmerksamkeit – das ist die faire Vorwarnung
      a.state = 'hunt'; a.lastKnown = { x: p.x, y: p.y }; a.lost = 0;
      game.emit('alert', { actor: a }); bark(game, a, true);
      if (t.pack) alertAllies(game, a);
      return;
    }
    if (game.rng.chance(0.25)) { const [dx, dy] = game.rng.pick(DIRS8); const nx = a.x + dx, ny = a.y + dy; if (adjacentOK(L, a.x, a.y, nx, ny) && L.isFree(nx, ny) && dist({ x: nx, y: ny }, a.home) <= 4) game.moveActor(a, nx, ny); }
    return;
  }
  // hunt
  if (sees) { a.lastKnown = { x: p.x, y: p.y }; a.lost = 0; } else a.lost++;
  if (a.lost > 14) { a.state = 'idle'; return; }
  const target = sees ? p : a.lastKnown;
  if (!target) { a.state = 'idle'; return; }
  const adjacent = adjacentOK(L, a.x, a.y, p.x, p.y);
  if (a.aiCd > 0) a.aiCd--;

  switch (t.ai) {
    case 'melee':
      if (adjacent) { enemyMelee(game, a); if (game.rng.chance(0.12)) bark(game, a); }
      else stepToward(game, a, target.x, target.y);
      break;
    case 'swarm':
      if (adjacent) { enemyMelee(game, a); if (game.rng.chance(0.4)) stepAway(game, a, p); }
      else if (game.rng.chance(0.3)) { const [dx, dy] = game.rng.pick(DIRS8); if (adjacentOK(L, a.x, a.y, a.x + dx, a.y + dy) && L.isFree(a.x + dx, a.y + dy)) game.moveActor(a, a.x + dx, a.y + dy); }
      else stepToward(game, a, target.x, target.y);
      break;
    case 'ranged': {
      const r = a.range;
      if (sees && d <= r) {
        if (d <= 2 && game.rng.chance(0.6) && stepAway(game, a, p)) break;
        telegraph(game, a, 'shot', [{ x: p.x, y: p.y }], { mult: 1 });
        if (game.rng.chance(0.35)) bark(game, a);
      } else if (adjacent) enemyMelee(game, a, 0.7);
      else stepToward(game, a, target.x, target.y, { adjacent: false });
      break;
    }
    case 'charger': {
      if (adjacent) { enemyMelee(game, a); break; }
      const dx = p.x - a.x, dy = p.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy);
      const aligned = sees && (dx === 0 || dy === 0 || ax === ay) && Math.max(ax, ay) >= 2 && Math.max(ax, ay) <= 6;
      if (aligned && a.aiCd <= 0) {
        const sx = Math.sign(dx), sy = Math.sign(dy), tiles = [];
        let x = a.x, y = a.y;
        for (let i = 0; i < Math.max(ax, ay) + 1; i++) { x += sx; y += sy; if (!L.isWalkable(x, y)) break; tiles.push({ x, y }); }
        if (tiles.length) { telegraph(game, a, 'charge', tiles); a.aiCd = 3; bark(game, a); break; }
      }
      stepToward(game, a, target.x, target.y);
      break;
    }
    case 'caster': {
      if (sees && d <= a.range) {
        if (countMinions(game, a) < 2 && a.aiCd <= 0 && game.rng.chance(0.3)) { summon(game, a, 'mini_drohne', 1); a.aiCd = 6; bark(game, a, true); break; }
        const tiles = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) tiles.push({ x: p.x + dx, y: p.y + dy });
        telegraph(game, a, 'blast', tiles, { element: 'elektro', mult: 1 });
        bark(game, a);
      } else stepToward(game, a, target.x, target.y, { adjacent: false });
      break;
    }
    case 'boss': bossTurn(game, a, t, p, sees, d, adjacent, target); break;
    default:
      if (adjacent) enemyMelee(game, a); else stepToward(game, a, target.x, target.y);
  }
}

function ringTiles(a, r) {
  const out = [];
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if ((dx || dy)) out.push({ x: a.x + dx, y: a.y + dy });
  return out;
}

function bossTurn(game, a, t, p, sees, d, adjacent, target) {
  const L = game.level;
  const hpPct = a.hp / a.maxHp;
  if (hpPct < 0.5 && !a.enraged) { a.enraged = true; a.speed += 15; game.log(`${a.name} läuft heiß! (schneller)`, 'boss'); game.emit('bark', { actor: a, text: a.boss === 'mama' ? 'Jetzt reicht\'s!' : 'Überstunden!' }); game.emit('fx', { name: 'roar', x: a.x, y: a.y }); }
  a.cd = a.cd || {};
  for (const k of Object.keys(a.cd)) if (a.cd[k] > 0) a.cd[k]--;
  const ready = (k) => !(a.cd[k] > 0);
  const use = (k, n) => { a.cd[k] = n; };
  switch (t.boss) {
    case 'abriss': {
      if (d <= 2 && ready('slam')) { telegraph(game, a, 'slam', ringTiles(a, 2), { mult: 1.1 }); use('slam', 4); bark(game, a); return; }
      const dx = p.x - a.x, dy = p.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy);
      const aligned = sees && (dx === 0 || dy === 0 || ax === ay) && Math.max(ax, ay) >= 3 && Math.max(ax, ay) <= 7;
      if (aligned && ready('charge')) {
        const sx = Math.sign(dx), sy = Math.sign(dy), tiles = []; let x = a.x, y = a.y;
        for (let i = 0; i < Math.max(ax, ay) + 1; i++) { x += sx; y += sy; if (!L.isWalkable(x, y)) break; tiles.push({ x, y }); }
        if (tiles.length) { telegraph(game, a, 'charge', tiles); use('charge', 5); bark(game, a); return; }
      }
      if (a.enraged && ready('summon') && countMinions(game, a) < 2) { summon(game, a, 'mini_drohne', 2); use('summon', 8); return; }
      if (adjacent) enemyMelee(game, a); else stepToward(game, a, target.x, target.y);
      return;
    }
    case 'werk': {
      if (ready('summon') && countMinions(game, a) < (a.enraged ? 4 : 2) && sees) { summon(game, a, 'mini_drohne', a.enraged ? 2 : 1); use('summon', 7); bark(game, a, true); return; }
      if (sees && d >= 2 && d <= 7 && ready('wrench')) {
        const tiles = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) tiles.push({ x: p.x + dx, y: p.y + dy });
        telegraph(game, a, 'blast', tiles, { element: 'physisch', mult: 1.15 }); use('wrench', 3); bark(game, a); return;
      }
      if (d <= 2 && ready('slam')) { telegraph(game, a, 'slam', ringTiles(a, 2), { mult: 1 }); use('slam', 5); return; }
      if (adjacent) enemyMelee(game, a); else stepToward(game, a, target.x, target.y);
      return;
    }
    case 'mama': {
      if (sees && ready('beam')) {
        // „Hausarrest-Strahl": drei Felder um den Spieler + Spielerfeld
        const tiles = [{ x: p.x, y: p.y }];
        for (let i = 0; i < (a.enraged ? 6 : 3); i++) tiles.push({ x: p.x + game.rng.int(-2, 2), y: p.y + game.rng.int(-2, 2) });
        for (const t2 of [...tiles]) tiles.push(...DIRS8.slice(0, 4).map(([dx, dy]) => ({ x: t2.x + dx, y: t2.y + dy })));
        telegraph(game, a, 'blast', tiles, { element: 'elektro', mult: 1.1, status: ['betaeubt', 1, 1] }); use('beam', 3); bark(game, a); return;
      }
      if (ready('summon') && countMinions(game, a) < (a.enraged ? 4 : 2)) { summon(game, a, 'mini_drohne', 2); use('summon', 7); bark(game, a, true); return; }
      if (d <= 2 && ready('slam')) { telegraph(game, a, 'slam', ringTiles(a, 2), { element: 'elektro', mult: 1.2 }); use('slam', 4); return; }
      if (adjacent) enemyMelee(game, a);
      else if (d > 3) stepToward(game, a, target.x, target.y);
      return;
    }
  }
}
