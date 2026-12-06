import { STATUS } from '../data/status.js';

export const speedOf = (a) => {
  let s = a.speed;
  if (a.hasStatus('verlangsamt')) s *= 0.6;
  if (a.hasStatus('hast')) s *= 1.4;
  return s;
};
export const effArmor = (a) => {
  let v = a.armor;
  if (a.hasStatus('virus')) v *= 0.7;
  if (a.hasStatus('panzer')) v *= 1.4;
  return v;
};

/** Fügt einen Status hinzu (oder frischt ihn auf). Maschinen sind immun gegen Blutung/Gift. */
export function addStatus(game, actor, id, turns, power = 1) {
  if (actor.robot && (id === 'blutung' || id === 'gift')) return false;
  if (id === 'betaeubt') {
    if (actor.stunImmune > 0) return false;
    if (actor.boss) turns = 1;
  }
  const ex = actor.getStatus(id);
  if (ex) { ex.turns = Math.max(ex.turns, turns); ex.power = Math.max(ex.power, power); }
  else actor.statuses.push({ id, turns, power });
  game.emit('status', { actor, id });
  return true;
}
export function removeStatus(actor, id) { actor.statuses = actor.statuses.filter((s) => s.id !== id); }

/** Beginn des Zuges eines Akteurs: Schaden über Zeit, Dauer herunterzählen. Liefert true, wenn der Zug ausfällt. */
export function startTurn(game, actor) {
  let skip = false;
  if (actor.stunImmune > 0) actor.stunImmune--;
  for (const s of [...actor.statuses]) {
    const lvl = actor.level || 1;
    if (s.id === 'blutung') game.damage(null, actor, Math.round((1.5 + lvl * 0.3) * s.power), 'blutung', { dot: true });
    else if (s.id === 'gift' || s.id === 'virus') game.damage(null, actor, Math.round((2 + lvl * 0.4) * s.power), 'gift', { dot: true });
    else if (s.id === 'brennen') game.damage(null, actor, Math.round((2.5 + lvl * 0.5) * s.power), 'feuer', { dot: true });
    if (!actor.alive) return true;
    if (s.id === 'betaeubt') { skip = true; if (actor.boss) actor.stunImmune = 4; }
    s.turns--;
    if (s.turns <= 0) {
      actor.statuses = actor.statuses.filter((o) => o !== s);
      if (s.id === 'schild') actor.shield = 0;
      if (s.id === 'betaeubt') actor.stunImmune = Math.max(actor.stunImmune || 0, actor.boss ? 4 : 1);
    }
  }
  for (const k of Object.keys(actor.cooldowns)) if (actor.cooldowns[k] > 0) actor.cooldowns[k]--;
  return skip;
}
export const statusName = (id) => STATUS[id]?.name || id;
