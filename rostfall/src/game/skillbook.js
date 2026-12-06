import { SKILLS } from '../data/skills.js';
import { dist, DIRS8 } from '../core/constants.js';
import { hasLOS, line } from '../core/grid.js';
import { adjacentOK } from './ai.js';
import { addStatus } from './status.js';
import { rollDamage } from './combat.js';

/** Alle Gegner, die der Spieler gerade ohne Bewegung im Nahkampf treffen kann. */
export function adjacentTargets(game) {
  const p = game.player, L = game.level;
  return L.actors.filter((a) => a.kind === 'enemy' && a.alive && adjacentOK(L, p.x, p.y, a.x, a.y));
}
export const skillRange = (game, def) => (def.range === 'weapon' ? game.player.range : def.range || 1);

export function canUseSkill(game, id) {
  const p = game.player, def = SKILLS[id];
  if (!def) return { ok: false, reason: 'Unbekannt.' };
  if (p.level < def.level) return { ok: false, reason: `Erst ab Stufe ${def.level}.` };
  if ((p.cooldowns[id] || 0) > 0) return { ok: false, reason: `${def.name} lädt noch ${p.cooldowns[id]} Züge.` };
  if (def.needs && p.weaponCat !== def.needs) {
    const nm = { melee: 'Nahkampfwaffe', ranged: 'Schusswaffe', focus: 'Hack-Gerät' }[def.needs];
    return { ok: false, reason: `Benötigt eine ${nm}.` };
  }
  return { ok: true };
}

/** Gültige Zielfelder (für Anzeige und Prüfung). Liefert Array von {x,y}. */
export function validTargets(game, id) {
  const p = game.player, L = game.level, def = SKILLS[id];
  const range = skillRange(game, def);
  const out = [];
  if (def.target === 'self') return [{ x: p.x, y: p.y }];
  if (def.target === 'enemy') {
    for (const a of L.actors) if (a.kind === 'enemy' && a.alive && game.visibleToPlayer(a)) {
      if (range <= 1 ? adjacentOK(L, p.x, p.y, a.x, a.y) : dist(a, p) <= range && hasLOS(L, p.x, p.y, a.x, a.y)) out.push({ x: a.x, y: a.y });
    }
    return out;
  }
  for (let dy = -range; dy <= range; dy++) for (let dx = -range; dx <= range; dx++) {
    const x = p.x + dx, y = p.y + dy;
    if (!L.inBounds(x, y) || (dx === 0 && dy === 0) || !L.visible[y * L.w + x]) continue;
    if (id === 'ansturm') {
      if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) continue;
      if (!L.isWalkable(x, y) && !L.actorAt(x, y)) continue;
      const ray = line(p.x, p.y, x, y).slice(1);
      if (ray.some((t, i) => i < ray.length - 1 && !L.isFree(t.x, t.y))) continue;
      out.push({ x, y });
    } else if (id === 'rueckzug' || id === 'phasensprung') {
      if (!L.isFree(x, y) || !hasLOS(L, p.x, p.y, x, y)) continue;
      out.push({ x, y });
    } else {
      if (L.isOpaque(x, y) && !L.isWalkable(x, y)) continue;
      if (!hasLOS(L, p.x, p.y, x, y)) continue;
      out.push({ x, y });
    }
  }
  return out;
}

const spell = (game, target, mult, extra = {}) => game.strike(game.player, target, { auto: true, element: 'elektro', mult, dmg: game.player.spell, kind: 'ranged', projectile: 'zap', ...extra });
const enemiesIn = (game, cx, cy, r, needLOS = true) => game.level.actors.filter((a) => a.kind === 'enemy' && a.alive && Math.max(Math.abs(a.x - cx), Math.abs(a.y - cy)) <= r && (!needLOS || hasLOS(game.level, cx, cy, a.x, a.y)));

/** Führt eine Fertigkeit aus; liefert true (Standardkosten) oder Zahl (Energiekosten). */
export function executeSkill(game, id, target) {
  const p = game.player, L = game.level, def = SKILLS[id];
  const tgtActor = target ? L.actorAt(target.x, target.y) : null;
  const valid = validTargets(game, id);
  if (def.target !== 'self' && !(target && valid.some((v) => v.x === target.x && v.y === target.y))) { game.log('Ungültiges Ziel.', 'warn'); return false; }
  game.emit('skillused', { id, target });
  if (target && target.x !== p.x) p.facing = target.x > p.x ? 1 : -1;
  switch (id) {
    case 'wuchtschlag': game.strike(p, tgtActor, { mult: 1.6 }); break;
    case 'schrottlawine': game.strike(p, tgtActor, { mult: 2.6, accBonus: 5 }); break;
    case 'tuerschlag': {
      const r = game.strike(p, tgtActor, { mult: 0.8 });
      if (r.hit && tgtActor.alive) {
        addStatus(game, tgtActor, 'betaeubt', 2);
        const dx = Math.sign(tgtActor.x - p.x), dy = Math.sign(tgtActor.y - p.y);
        if (adjacentOK(L, tgtActor.x, tgtActor.y, tgtActor.x + dx, tgtActor.y + dy) && L.isFree(tgtActor.x + dx, tgtActor.y + dy)) game.moveActor(tgtActor, tgtActor.x + dx, tgtActor.y + dy, { fast: true });
      }
      break;
    }
    case 'adrenalinschub': game.heal(p, Math.round(p.maxHp * 0.15)); addStatus(game, p, 'panzer', 4); game.emit('fx', { name: 'buff', x: p.x, y: p.y, color: '#ffd24a' }); game.log('Adrenalin! Du fühlst dich unverwundbar. (Täuschung.)', 'info'); break;
    case 'wirbelhieb': {
      game.emit('fx', { name: 'whirl', x: p.x, y: p.y });
      const ts = adjacentTargets(game);
      if (!ts.length) { game.log('Keine Gegner in Reichweite.', 'warn'); return false; }
      for (const a of ts) game.strike(p, a, { mult: 1.0 });
      break;
    }
    case 'ansturm': {
      const ray = line(p.x, p.y, target.x, target.y).slice(1);
      let hit = null;
      for (const t of ray) {
        const a = L.actorAt(t.x, t.y);
        if (a && a.kind === 'enemy') { hit = a; break; }
        if (!L.isFree(t.x, t.y)) break;
        game.moveActor(p, t.x, t.y, { fast: true });
      }
      if (hit) { const r = game.strike(p, hit, { mult: 1.3, kind: 'melee' }); if (r.hit && hit.alive) addStatus(game, hit, 'betaeubt', 1); }
      game.pickupHere();
      break;
    }
    case 'gezielter_schuss': game.strike(p, tgtActor, { mult: 1.5, accBonus: 30 }); break;
    case 'betaeubungsmunition': { const r = game.strike(p, tgtActor, { mult: 0.9 }); if (r.hit && tgtActor.alive) addStatus(game, tgtActor, 'verlangsamt', 3); break; }
    case 'brandmunition': { const r = game.strike(p, tgtActor, { mult: 1.0, element: 'feuer' }); if (r.hit && tgtActor.alive) addStatus(game, tgtActor, 'brennen', 4); break; }
    case 'praezisionsschuss': game.strike(p, tgtActor, { mult: 3, auto: true, forceCrit: true }); break;
    case 'sperrfeuer': {
      game.emit('fx', { name: 'blast', tiles: game.areaTiles(target.x, target.y, 1), element: 'physisch', delay: 0.1 });
      for (const a of enemiesIn(game, target.x, target.y, 1)) game.strike(p, a, { mult: 0.8, kind: 'ranged' });
      break;
    }
    case 'rueckzug': {
      game.emit('fx', { name: 'dust', x: p.x, y: p.y });
      game.moveActor(p, target.x, target.y, { fast: true });
      game.pickupHere();
      break;
    }
    case 'elektroschock': {
      spell(game, tgtActor, 1.3);
      const chain = L.actors.find((a) => a.kind === 'enemy' && a.alive && a !== tgtActor && dist(a, tgtActor) <= 2 && hasLOS(L, tgtActor.x, tgtActor.y, a.x, a.y));
      if (chain && game.rng.chance(0.5)) { game.emit('projectile', { from: { x: tgtActor.x, y: tgtActor.y }, to: { x: chain.x, y: chain.y }, kind: 'zap', element: 'elektro' }); game.damage(p, chain, Math.max(1, Math.round(rollDamage(game.rng, p, chain, { dmg: p.spell, mult: 0.6, element: 'elektro', canCrit: false }).dmg)), 'elektro', { delay: 0.15 }); }
      break;
    }
    case 'emp_puls': {
      game.emit('fx', { name: 'emp', x: p.x, y: p.y, r: 2 });
      const ts = enemiesIn(game, p.x, p.y, 2);
      for (const a of ts) { spell(game, a, 0.7, { kind: 'ranged', projectile: null }); if (a.alive && a.robot) addStatus(game, a, 'betaeubt', 2); }
      break;
    }
    case 'virus': { spell(game, tgtActor, 0.4); if (tgtActor.alive) addStatus(game, tgtActor, 'virus', 5, 1); break; }
    case 'schutzfeld': {
      const v = 20 + 3 * p.totals.int;
      p.shield = v; addStatus(game, p, 'schild', 6);
      game.emit('fx', { name: 'buff', x: p.x, y: p.y, color: '#4fd8ff' });
      game.log(`Schutzfeld: absorbiert ${v} Schaden.`, 'info');
      break;
    }
    case 'phasensprung': {
      game.emit('fx', { name: 'blink', x: p.x, y: p.y });
      game.moveActor(p, target.x, target.y, { fast: true });
      game.emit('fx', { name: 'blink', x: p.x, y: p.y });
      game.pickupHere();
      break;
    }
    case 'ueberlastung': {
      game.emit('fx', { name: 'blast', tiles: game.areaTiles(target.x, target.y, 2), element: 'elektro', delay: 0.15 });
      for (const a of enemiesIn(game, target.x, target.y, 2)) { spell(game, a, 2.2, { delay: 0.15 }); if (a.alive && a.robot) addStatus(game, a, 'betaeubt', 1); }
      break;
    }
    default: return false;
  }
  game.updateVisibility();
  return true;
}
