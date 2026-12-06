import { EventBus } from '../core/events.js';
import { RNG } from '../core/rng.js';
import { SIGHT, DIRS8, dist, clamp } from '../core/constants.js';
import { fov, findPath, hasLOS, bfs, line } from '../core/grid.js';
import { CLASSES, xpForLevel, MAX_LEVEL } from '../data/classes.js';
import { ENEMIES } from '../data/enemies.js';
import { BASES } from '../data/items.js';
import { SKILLS } from '../data/skills.js';
import { PROP_DEFS, T, TILE_DEFS } from '../data/tiles.js';
import { DUNGEONS } from '../data/dungeons.js';
import { DIFFICULTIES } from '../data/difficulties.js';
import { Actor, Player, nextUid } from './actor.js';
import { recalcPlayer, SLOTS } from './stats.js';
import { makeItem, rollLoot, addToInventory, randomGear, tierFor, INV_CAP } from './loot.js';
import { startTurn, speedOf, addStatus, removeStatus } from './status.js';
import { hitChance, rollDamage } from './combat.js';
import { takeTurn, adjacentOK } from './ai.js';
import { adjacentTargets, canUseSkill, executeSkill } from './skillbook.js';
import { QuestLog } from './quests.js';
import { Navigator } from './navigator.js';
import { generateLevel } from '../world/gen/index.js';


/** Spielkern: hält den gesamten Zustand und führt Befehle rundenbasiert aus. Kein DOM. */
export class Game {
  constructor(bus = new EventBus()) {
    this.bus = bus;
    this.rng = new RNG(1);
    this.levels = new Map();
    this.level = null;
    this.player = null;
    this.turn = 0;
    this.flags = { bossKilled: {} };
    this.logs = [];
    this.mode = 'menu';
    this.diff = DIFFICULTIES.normal;
    this.diffId = 'normal';
    this.quests = new QuestLog(this);
    this.nav = new Navigator(this);
    this.prevHostiles = new Set();
    this.stats = { kills: 0, deaths: 0, turns: 0, gold: 0 };
    this.shop = null;
  }
  emit(name, payload) { this.bus.emit(name, payload); }
  /** Bricht Reise/Auto-Erkunden ab. */
  cancelTravel() { this.nav.travel = null; }
  /** Einziger Weg, den Spielmodus von außen zu ändern (menu | play | dead | victory). */
  setMode(mode) { const from = this.mode; this.mode = mode; this.emit('mode', { from, to: mode }); }
  log(text, cls = '') { const e = { text, cls, turn: this.turn }; this.logs.push(e); if (this.logs.length > 200) this.logs.shift(); this.emit('log', e); }

  // ------------------------------------------------------------ Start
  newGame({ classId = 'brecher', name = 'Namenlos', difficulty = 'normal', seed = (Date.now() & 0xffffff) || 1 } = {}) {
    this.rng = new RNG(seed);
    this.seed = seed;
    this.levels = new Map();
    this.flags = { bossKilled: {} };
    this.logs = [];
    this.turn = 0;
    this.diffId = difficulty; this.diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
    this.quests = new QuestLog(this);
    this.stats = { kills: 0, deaths: 0, turns: 0, gold: 0 };
    const c = CLASSES[classId];
    const p = new Player({ classId, name, sprite: 'hero', level: 1, hp: 1 });
    for (const slot of SLOTS) if (c[slot]) p.equipment[slot] = makeItem(c[slot], { rng: this.rng });
    p.inventory.push(makeItem('pflaster', { rng: this.rng, qty: 3 }), makeItem('konserve', { rng: this.rng, qty: 2 }), makeItem('nanogel', { rng: this.rng, qty: 1 }));
    p.gold = 25;
    recalcPlayer(p);
    p.hp = p.maxHp;
    this.player = p;
    this.setMode('play');
    this.shop = null;
    this.enterLevel('lager', 'spawn');
    this.log('Willkommen im Lager Notstrom. Die Maschinen haben übernommen – aber der Kaffee ist immer noch schlecht.', 'story');
    this.log('Tipp: Sprich mit Kommandantin Brandt beim großen Container im Norden.', 'hint');
    this.emit('newgame', {});
    this.emit('ui:update', {});
  }

  // ------------------------------------------------------------ Level
  getLevel(id) {
    if (!this.levels.has(id)) this.levels.set(id, generateLevel(id, { seed: this.seed, rng: this.rng, bossKilled: this.flags.bossKilled }));
    return this.levels.get(id);
  }
  enterLevel(id, arrive = 'spawn', fromId = null) {
    const p = this.player;
    if (this.level) this.level.actors = this.level.actors.filter((a) => a !== p);
    // Wer ins Lager zurückkehrt, setzt die Dungeons zurück (frische Beute, frische Gegner).
    if (id === 'lager') { for (const k of [...this.levels.keys()]) if (k !== 'lager') this.levels.delete(k); this.shop = null; }
    const L = this.getLevel(id);
    this.level = L;
    let pos = L.spawn;
    if (arrive !== 'spawn' && fromId) {
      const entry = Object.entries(L.stairs).find(([, s]) => s.to === fromId);
      if (entry) {
        const [sx, sy] = entry[0].split(',').map(Number);
        const spot = this.freeNear(sx, sy, L);
        if (spot) pos = spot;
      }
    }
    p.x = pos.x; p.y = pos.y;
    p.energy = 100;
    L.actors.push(p);
    this.cancelTravel();
    this.prevHostiles = new Set();
    this.updateVisibility();
    this.emit('levelchanged', { level: L });
    const z = L.zoneAt(p.x, p.y);
    this.log(id === 'lager' ? 'Du erreichst das Lager Notstrom.' : `${L.name}${L.floorName ? ' – ' + L.floorName : ''}`, 'place');
    if (this.mode === 'play') this.autosave();
    this.emit('ui:update', {});
  }
  /** Nächstes freies, begehbares Feld (per Pfad, nicht durch Wände hindurch), das keine Treppe ist. */
  freeNear(x, y, L = this.level) {
    const d = bfs(L, x, y, (nx, ny) => L.isWalkable(nx, ny), 8);
    let best = null, bd = 99;
    for (let ny = Math.max(0, y - 8); ny <= Math.min(L.h - 1, y + 8); ny++) for (let nx = Math.max(0, x - 8); nx <= Math.min(L.w - 1, x + 8); nx++) {
      const k = d[ny * L.w + nx];
      if (k > 0 && k < bd && L.isFree(nx, ny) && !L.stairs[`${nx},${ny}`]) { bd = k; best = { x: nx, y: ny }; }
    }
    return best;
  }

  // ------------------------------------------------------------ Sicht
  updateVisibility() {
    const L = this.level, p = this.player;
    L.visible.fill(0);
    fov(L, p.x, p.y, SIGHT + 1, (x, y) => {
      if (!L.inBounds(x, y)) return;
      const i = y * L.w + x;
      L.visible[i] = 1; L.explored[i] = 1;
    });
    // Wände erkunden, die an sichtbare Felder grenzen
    const cur = new Set();
    for (const a of L.actors) if (a.kind === 'enemy' && a.alive && L.visible[a.y * L.w + a.x]) cur.add(a.id);
    let spotted = false;
    for (const id of cur) if (!this.prevHostiles.has(id)) spotted = true;
    this.prevHostiles = cur;
    if (spotted) { this.cancelTravel(); this.emit('spotted', {}); }
    this.emit('fov', {});
  }
  visibleToPlayer(a) { return !!this.level.visible[a.y * this.level.w + a.x]; }
  hostilesVisible(awakeOnly = false) {
    return this.level.actors.filter((a) => a.kind === 'enemy' && a.alive && this.visibleToPlayer(a) && (!awakeOnly || a.state !== 'sleep'));
  }

  // ------------------------------------------------------------ Bewegung
  moveActor(a, x, y, { fast = false } = {}) {
    const L = this.level;
    if (!L.isFree(x, y)) return false;
    const from = { x: a.x, y: a.y };
    if (x !== a.x) a.facing = x > a.x ? 1 : -1;
    a.x = x; a.y = y;
    this.emit('move', { actor: a, from, to: { x, y }, fast });
    return true;
  }
  canStep(p, dx, dy) {
    const L = this.level, nx = p.x + dx, ny = p.y + dy;
    if (!L.inBounds(nx, ny)) return false;
    return adjacentOK(L, p.x, p.y, nx, ny);
  }

  /** Bewegung/Bump-Aktion des Spielers. Liefert true, wenn ein Zug verbraucht wurde. */
  step(dx, dy) {
    if (this.mode !== 'play') return false;
    const p = this.player, L = this.level;
    const nx = p.x + dx, ny = p.y + dy;
    if (!L.inBounds(nx, ny)) return false;
    if (dx) p.facing = dx > 0 ? 1 : -1;
    const other = L.actorAt(nx, ny);
    if (other && other.kind === 'enemy') {
      if (!adjacentOK(L, p.x, p.y, nx, ny)) return false;
      return this.attack(other);
    }
    if (other && other.kind === 'npc') { this.talk(other); return false; }
    const prop = L.propAt(nx, ny);
    if (prop) {
      const def = PROP_DEFS[prop.type];
      if (def.interact) { this.interactProp(prop); return false; }
      if (def.breakable) { return this.smash(prop); }
      if (prop.text) { this.log(prop.text, 'sign'); return false; }
      return false;
    }
    if (!L.isWalkable(nx, ny)) return false;
    if (!adjacentOK(L, p.x, p.y, nx, ny)) return false;
    this.moveActor(p, nx, ny);
    this.pickupHere();
    this.updateVisibility();
    const st = L.stairs[`${nx},${ny}`];
    if (st) this.stairHint(st);
    this.endAction(100, { move: true });
    return true;
  }
  stairHint(st) { this.log(`${st.label || (st.to === 'lager' ? 'Zurück ins Lager' : 'Treppe')} – drücke F oder Enter.`, 'hint'); }

  smash(prop) {
    const p = this.player;
    prop.dead = true;
    this.emit('smash', { prop });
    this.log(`Du zertrümmerst ${PROP_DEFS[prop.type].name}.`, 'info');
    if (this.rng.chance(0.45)) {
      const tier = tierFor(this.level.areaLevel || 1);
      const r = this.rng.next();
      let it;
      if (r < 0.35) it = makeItem('schrott', { rng: this.rng, qty: this.rng.int(1, 2) });
      else if (r < 0.55) it = makeItem('konserve', { rng: this.rng });
      else if (r < 0.7) it = makeItem('pflaster', { rng: this.rng });
      else if (r < 0.78 && this.level.biome === 'ruinen' && !this.hasQuestItem('schwarzbrot')) it = makeItem('schwarzbrot', { rng: this.rng });
      else it = this.goldItem(this.rng.int(2, 6) + tier * 2);
      this.dropAt(prop.x, prop.y, it);
    }
    this.endAction(100);
    return true;
  }

  goldItem(n) { return { uid: nextUid(), base: 'gold', cat: 'gold', name: `${n} Schrauben`, qty: n, icon: 'gold' }; }
  dropAt(x, y, item) {
    this.level.items.push({ x, y, item });
    this.emit('itemspawn', { x, y, item });
  }
  pickupHere() { this.collectAt(this.player.x, this.player.y); }
  /** Einziger Aufnahmepfad für Bodenobjekte (Laufen, Klick auf eigenes Feld, Kisten). */
  collectAt(x, y) {
    const p = this.player, L = this.level;
    const here = L.itemsAt(x, y);
    for (const g of here) {
      const it = g.item;
      if (it.cat === 'gold') { p.gold += it.qty; this.stats.gold += it.qty; this.log(`+${it.qty} Schrauben`, 'loot'); this.emit('sfx', 'coin'); }
      else {
        const before = it.qty;
        if (addToInventory(p.inventory, it)) { this.log(`Aufgenommen: ${it.qty > 1 || before > 1 ? before + '× ' : ''}${it.name}`, 'loot'); this.emit('sfx', 'pickup'); }
        else { this.log('Rucksack voll! Verkaufe oder wirf etwas weg.', 'warn'); continue; }
      }
      L.items = L.items.filter((o) => o !== g);
      this.emit('itemtaken', { x, y });
    }
    if (here.length) { this.quests.refresh(); this.emit('ui:update', {}); }
  }

  // ------------------------------------------------------------ Kampf
  /** Zentrale Angriffsroutine für Spieler und Fertigkeiten. */
  strike(att, def, o = {}) {
    const kind = o.kind || (att.range > 1 || o.ranged ? 'ranged' : 'melee');
    this.emit('attack', { attacker: att, target: def, kind, element: o.element || att.element, projectile: o.projectile || (kind === 'ranged' ? (att.element === 'elektro' ? 'zap' : att.weaponCat === 'ranged' && att.equipment?.weapon?.icon === 'crossbow' ? 'bolt' : 'bullet') : null) });
    if (!o.auto) {
      const ch = hitChance(att, def, o.accBonus || 0);
      if (!this.rng.chance(ch / 100)) {
        this.emit('miss', { attacker: att, target: def });
        this.log(att === this.player ? `Du verfehlst ${def.name}.` : `${att.name} verfehlt ${def.name}.`, 'miss');
        this.wake(def, att);
        return { hit: false };
      }
    }
    const r = rollDamage(this.rng, att, def, { mult: o.mult || 1, element: o.element || att.element, forceCrit: o.forceCrit, dmg: o.dmg, flat: o.flat || 0, canCrit: o.canCrit !== false });
    this.damage(att, def, r.dmg, o.element || att.element, { crit: r.crit, delay: o.delay });
    return { hit: true, dmg: r.dmg, crit: r.crit, killed: !def.alive };
  }
  wake(def, src) {
    if (def.kind === 'enemy' && def.state !== 'hunt') { def.state = 'hunt'; def.lastKnown = { x: this.player.x, y: this.player.y }; this.emit('alert', { actor: def }); }
  }

  damage(src, tgt, amount, element, { crit = false, dot = false, delay = 0 } = {}) {
    if (!tgt.alive) return 0;
    let dmg = amount;
    if (tgt.shield > 0) {
      const ab = Math.min(tgt.shield, dmg);
      tgt.shield -= ab; dmg -= ab;
      if (tgt.shield <= 0) removeStatus(tgt, 'schild');
    }
    tgt.hp -= dmg;
    this.emit('hit', { source: src, target: tgt, dmg: amount, absorbed: amount - dmg, crit, element, dot, delay });
    if (!dot) {
      const who = src ? (src === this.player ? 'Du triffst' : `${src.name} trifft`) : '';
      if (tgt === this.player) this.log(`${src ? src.name : 'Etwas'} trifft dich für ${amount}${crit ? ' (kritisch!)' : ''}.`, 'hurt');
      else this.log(`${who} ${tgt.name} für ${amount}${crit ? ' (kritisch!)' : ''}.`, crit ? 'crit' : 'hit');
    } else if (tgt === this.player) this.log(`Du erleidest ${amount} Schaden (${element}).`, 'hurt');
    if (tgt.kind === 'enemy') this.wake(tgt, src);
    if (tgt.hp <= 0) this.kill(src, tgt);
    if (tgt === this.player) { this.cancelTravel(); this.emit('ui:update', {}); }
    return amount;
  }
  heal(a, n) {
    const v = Math.min(n, a.maxHp - a.hp);
    if (v <= 0) return 0;
    a.hp += v;
    this.emit('heal', { target: a, amount: v });
    return v;
  }

  kill(src, tgt) {
    tgt.hp = 0;
    this.emit('death', { actor: tgt, killer: src });
    if (tgt === this.player) { this.onPlayerDeath(); return; }
    const L = this.level;
    L.removeActor(tgt);
    const t = ENEMIES[tgt.tpl];
    this.log(`${tgt.name} ${tgt.robot ? 'wird verschrottet' : 'geht zu Boden'}.`, 'kill');
    this.stats.kills++;
    const p = this.player;
    p.kills[tgt.tpl] = (p.kills[tgt.tpl] || 0) + 1;
    if (!tgt.summoned) this.gainXp(Math.round(t.xp * (1 + (tgt.level - 1) * 0.1) * this.diff.xp));
    // Beute
    if (!tgt.summoned && t.loot > 0 && this.rng.chance(t.loot)) {
      const tier = tierFor(L.areaLevel || tgt.level);
      for (const it of rollLoot(this.rng, tier, { robot: t.robot, boss: !!tgt.boss })) this.dropAt(tgt.x, tgt.y, it);
      if (tgt.boss) this.dropAt(tgt.x, tgt.y, this.goldItem(this.rng.int(t.gold[0], t.gold[1])));
      else if (t.gold[1] > 0) this.dropAt(tgt.x, tgt.y, this.goldItem(this.rng.int(t.gold[0], t.gold[1]) + Math.floor(tgt.level / 2)));
    }
    if (tgt.boss) this.onBossDefeated(tgt);
    this.quests.onKill(tgt);
  }
  onBossDefeated(b) {
    this.flags.bossKilled[b.tpl] = true;
    this.log(`${b.name} wurde ausgeschaltet!`, 'boss');
    this.emit('bossdown', { actor: b });
    this.emit('sfx', 'victory');
    if (b.tpl === 'boss_werk') { this.dropAt(b.x, b.y, makeItem('kernschluessel', { rng: this.rng })); this.log('Gerd hinterlässt eine Admin-Schlüsselkarte. Er hat sie wohl nicht mehr gebraucht.', 'story'); }
    if (b.tpl === 'boss_mama') { this.setMode('victory'); this.emit('victory', {}); }
    else { // Rückkehr-Terminal im Bossraum
      this.level.addProp('terminal', b.x, b.y, { return: true });
      this.log('In der Nähe flackert ein Notfall-Terminal auf: „Rückkehr zum Lager möglich."', 'hint');
    }
  }
  onPlayerDeath() {
    this.setMode('dead');
    this.stats.deaths++;
    this.cancelTravel();
    this.emit('gameover', {});
  }
  /** Tod: Rückkehr ins Lager ohne Spielverlust – nur etwas Schrauben-Strafe. */
  respawn() {
    const p = this.player;
    const loss = Math.floor(p.gold * this.diff.goldLoss);
    p.gold -= loss;
    p.statuses = []; p.shield = 0; p.cooldowns = {};
    p.hp = p.maxHp;
    this.setMode('play');
    this.enterLevel('lager', 'spawn');
    const inn = this.level.meta.npcs.find((n) => n.id === 'heinz');
    const spot = this.freeNear(inn.x, inn.y + 1);
    if (spot) { p.x = spot.x; p.y = spot.y; this.updateVisibility(); }
    this.log(`Du wachst im Lager auf. Doc Kleber murmelt: „Wieder zusammengeflickt${loss ? `, ${loss} Schrauben Bearbeitungsgebühr` : ''}."`, 'story');
    this.emit('respawn', {});
    this.emit('ui:update', {});
  }

  gainXp(n) {
    const p = this.player;
    if (p.level >= MAX_LEVEL) return;
    p.xp += n;
    this.emit('float', { x: p.x, y: p.y, text: `+${n} EP`, color: '#a8d8ff' });
    while (p.level < MAX_LEVEL && p.xp >= xpForLevel(p.level)) {
      p.xp -= xpForLevel(p.level);
      p.level++;
      const c = CLASSES[p.classId];
      for (const k of Object.keys(c.perLevel)) p.base[k] += c.perLevel[k];
      p.points += 2;
      recalcPlayer(p);
      p.hp = p.maxHp;
      this.log(`Stufe ${p.level}! Du hast 2 Attributspunkte. ${this.unlockedSkillsAt(p.level)}`, 'levelup');
      this.emit('levelup', { newLevel: p.level });
    }
    this.emit('ui:update', {});
  }
  unlockedSkillsAt(lvl) {
    const c = CLASSES[this.player.classId];
    const s = c.skills.find((id) => SKILLS[id].level === lvl);
    return s ? `Neue Fertigkeit: ${SKILLS[s].name}!` : '';
  }
  spendPoint(stat) {
    const p = this.player;
    if (p.points <= 0 || !['str', 'agi', 'int', 'vit'].includes(stat)) return false;
    p.points--; p.base[stat] += 1;
    recalcPlayer(p);
    this.emit('ui:update', {});
    return true;
  }

  // ------------------------------------------------------------ Aktionen
  attack(target) {
    const p = this.player, L = this.level;
    if (!this.canAttack(target)) return false;
    this.strike(p, target, { kind: p.range > 1 ? 'ranged' : 'melee' });
    this.endAction(100);
    return true;
  }
  canAttack(target) {
    const p = this.player, L = this.level;
    const d = dist(p, target);
    if (p.range <= 1) return adjacentOK(L, p.x, p.y, target.x, target.y);
    if (d > p.range) return false;
    if (p.weaponCat === 'melee') { // Reichweite 2: gerade Linie
      const dx = target.x - p.x, dy = target.y - p.y;
      if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) return false;
      return hasLOS(L, p.x, p.y, target.x, target.y);
    }
    return hasLOS(L, p.x, p.y, target.x, target.y);
  }
  wait() {
    if (this.mode !== 'play') return false;
    this.player.resting = true;
    this.endAction(100, { rest: true });
    return true;
  }
  /** Rasten: bis 70 % LP, solange keine Gegner sichtbar sind. */
  canRest() {
    const p = this.player;
    return this.mode === 'play' && !this.hostilesVisible(true).length && p.hp < p.maxHp * 0.7 && !this.level.meta?.safe;
  }
  restStep() { if (!this.canRest()) return false; this.wait(); return true; }

  useSkill(id, target) {
    if (this.mode !== 'play') return false;
    const ok = canUseSkill(this, id);
    if (!ok.ok) { this.log(ok.reason, 'warn'); this.emit('sfx', 'deny'); return false; }
    const used = executeSkill(this, id, target);
    if (!used) return false;
    this.player.cooldowns[id] = SKILLS[id].cd;
    this.endAction(used === true ? 100 : used);
    this.emit('ui:update', {});
    return true;
  }

  // ------------------------------------------------------------ Gegenstände
  findItem(uid) { return this.player.inventory.find((i) => i.uid === uid); }
  useItem(uid, target = null) {
    const p = this.player, it = this.findItem(uid);
    if (!it || this.mode !== 'play') return false;
    const b = BASES[it.base];
    if (b.slot && b.slot !== null) return this.equip(uid);
    if (!b.use) { this.log(`${it.name} lässt sich nicht benutzen.`, 'warn'); return false; }
    const u = b.use;
    if (u.throw) { if (!target) return false; return this.throwItem(it, target); }
    if (u.heal && p.hp >= p.maxHp && !u.cure) { this.log('Du bist bereits topfit.', 'warn'); return false; }
    let any = false;
    if (u.heal) { const n = this.heal(p, Math.round(p.maxHp * u.heal)); any = n > 0 || any; this.log(`${it.name}: +${n} LP.`, 'heal'); }
    if (u.cure) for (const c of u.cure) if (p.hasStatus(c)) { removeStatus(p, c); any = true; }
    if (u.status) { addStatus(this, p, u.status[0], u.status[1], u.status[2]); any = true; }
    if (!any && !u.heal) { this.log('Das hätte jetzt keine Wirkung.', 'warn'); return false; }
    this.emit('sfx', 'drink');
    this.consume(it);
    this.emit('fx', { name: 'heal', x: p.x, y: p.y });
    this.endAction(100);
    return true;
  }
  consume(it) {
    it.qty--;
    if (it.qty <= 0) this.player.inventory = this.player.inventory.filter((i) => i !== it);
    this.emit('ui:update', {});
  }
  quickHeal() {
    const p = this.player;
    const missing = p.maxHp - p.hp;
    const cands = p.inventory.filter((i) => BASES[i.base].use?.heal);
    if (!cands.length) { this.log('Keine Heilmittel im Rucksack.', 'warn'); return false; }
    cands.sort((a, b) => Math.abs(BASES[a.base].use.heal * p.maxHp - missing) - Math.abs(BASES[b.base].use.heal * p.maxHp - missing));
    return this.useItem(cands[0].uid);
  }
  throwItem(it, t) {
    const p = this.player, L = this.level, th = BASES[it.base].use.throw;
    if (dist(p, t) > 6 || !hasLOS(L, p.x, p.y, t.x, t.y)) { this.log('Außer Reichweite oder keine Sicht.', 'warn'); return false; }
    this.emit('attack', { attacker: p, target: t, kind: 'throw' });
    this.emit('projectile', { from: { x: p.x, y: p.y }, to: { x: t.x, y: t.y }, kind: 'grenade', element: th.element });
    this.emit('fx', { name: 'blast', tiles: this.areaTiles(t.x, t.y, th.r), element: th.element, delay: 0.25 });
    for (const a of [...L.actors]) {
      if (a.kind !== 'enemy' || !a.alive || Math.max(Math.abs(a.x - t.x), Math.abs(a.y - t.y)) > th.r) continue;
      const base = this.rng.int(th.dmg[0], th.dmg[1]);
      const mult = (th.element === 'elektro' && a.robot) ? 1.3 : 1;
      this.damage(p, a, Math.max(1, Math.round(base * mult * (1 - a.armor / (a.armor + 120)))), th.element, { delay: 0.25 });
      if (a.alive && th.stun && a.robot) addStatus(this, a, 'betaeubt', th.stun);
      if (a.alive && th.burn) addStatus(this, a, 'brennen', th.burn);
    }
    this.consume(it);
    this.endAction(100);
    return true;
  }
  areaTiles(cx, cy, r) { const o = []; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) o.push({ x: cx + dx, y: cy + dy }); return o; }

  equip(uid) {
    const p = this.player, it = this.findItem(uid);
    if (!it || !it.slot) return false;
    let slot = it.slot;
    const old = p.equipment[slot];
    p.inventory = p.inventory.filter((i) => i !== it);
    if (old) p.inventory.push(old);
    p.equipment[slot] = it;
    recalcPlayer(p);
    this.emit('sfx', 'equip');
    this.log(`Ausgerüstet: ${it.name}`, 'info');
    this.emit('ui:update', {});
    // Ausrüsten kostet im Kampf einen Zug, im Frieden nichts (fair).
    if (this.hostilesVisible(true).length) this.endAction(100);
    return true;
  }
  unequip(slot) {
    const p = this.player, it = p.equipment[slot];
    if (!it) return false;
    if (p.inventory.length >= INV_CAP) { this.log('Rucksack voll.', 'warn'); return false; }
    p.inventory.push(it); delete p.equipment[slot];
    recalcPlayer(p);
    this.emit('ui:update', {});
    return true;
  }
  dropItem(uid) {
    const p = this.player, it = this.findItem(uid);
    if (!it) return false;
    p.inventory = p.inventory.filter((i) => i !== it);
    this.dropAt(p.x, p.y, it);
    this.emit('ui:update', {});
    return true;
  }

  // ------------------------------------------------------------ Interaktion
  interact() {
    if (this.mode !== 'play') return false;
    const p = this.player, L = this.level;
    const st = L.stairs[`${p.x},${p.y}`];
    if (st) return this.useStairs(st);
    for (const [dx, dy] of DIRS8) {
      const a = L.actorAt(p.x + dx, p.y + dy);
      if (a && a.kind === 'npc') { this.talk(a); return true; }
    }
    for (const [dx, dy] of DIRS8) {
      const pr = L.propAt(p.x + dx, p.y + dy);
      if (pr && PROP_DEFS[pr.type].interact) { this.interactProp(pr); return true; }
    }
    for (const [dx, dy] of DIRS8) { const pr = L.propAt(p.x + dx, p.y + dy); if (pr && pr.text) { this.log(pr.text, 'sign'); return true; } }
    for (const [dx, dy] of DIRS8) {
      const st2 = L.stairs[`${p.x + dx},${p.y + dy}`];
      if (st2) { this.travelToStairs(p.x + dx, p.y + dy); return true; }
    }
    this.log('Hier gibt es nichts zu tun.', 'hint');
    return false;
  }
  travelToStairs(x, y) { const st = this.level.stairs[`${x},${y}`]; this.moveActor(this.player, x, y); this.updateVisibility(); this.stairHint(st); this.endAction(100, { move: true }); }
  useStairs(st) {
    if (st.requires && !this.player.inventory.some((i) => i.base === st.requires)) {
      this.log('Das Tor ist versiegelt. Display: „Zutritt nur mit Admin-Schlüsselkarte. Bitte klingeln." Klingel: defekt.', 'warn');
      this.emit('sfx', 'deny');
      return false;
    }
    const from = this.level.id;
    this.emit('sfx', 'stairs');
    this.enterLevel(st.to, 'stairs', from);
    this.emit('ui:update', {});
    return true;
  }
  talk(npc) { this.emit('dialog', { npc: npc.npc, actor: npc }); }
  interactProp(prop) {
    const def = PROP_DEFS[prop.type];
    const p = this.player;
    if (def.interact === 'chest') {
      if (prop.opened) { this.log('Die Vorratsbox ist leer. Nur Spinnweben – digital.', 'hint'); return; }
      prop.opened = true;
      this.emit('chestopen', { prop });
      const tier = tierFor(this.level.areaLevel || 1);
      const items = rollLoot(this.rng, tier, { robot: this.rng.chance(0.5), gearChance: 0.55, boost: 1 });
      if (!items.length) items.push(makeItem('schrott', { rng: this.rng, qty: 2 }));
      if (this.rng.chance(0.35)) items.push(makeItem(this.rng.pick(['nanogel', 'pflaster', 'antivirus', 'emp_granate', 'brandsatz']), { rng: this.rng }));
      if (this.level.biome === 'ruinen' && this.rng.chance(0.2) && !this.hasQuestItem('schwarzbrot')) items.push(makeItem('schwarzbrot', { rng: this.rng }));
      if (this.rng.chance(0.3)) items.push(makeItem('prozessor', { rng: this.rng }));
      const g = this.goldItem(this.rng.int(6, 14) + tier * 6);
      this.log('Du öffnest die Vorratsbox…', 'loot');
      for (const it of [...items, g]) this.dropAt(prop.x, prop.y, it);
      this.endAction(100);
      this.collectAt(prop.x, prop.y);

    } else if (def.interact === 'shrine') {
      if (prop.used) { this.log('Die Reparaturstation zeigt: „Wartungsintervall noch nicht erreicht."', 'hint'); return; }
      prop.used = true;
      this.heal(p, Math.round(p.maxHp * 0.6));
      p.statuses = p.statuses.filter((s) => !['blutung', 'gift', 'virus', 'brennen'].includes(s.id));
      p.cooldowns = {};
      this.emit('fx', { name: 'heal', x: p.x, y: p.y });
      this.log('Die Reparaturstation lötet dich zusammen: +60 % LP, Cooldowns zurückgesetzt. „Garantie erloschen."', 'heal');
      this.endAction(100);
    } else if (def.interact === 'terminal') {
      if (prop.return) { this.log('Rückkehr-Terminal: „Verbindung wird hergestellt…"', 'info'); this.enterLevel('lager', 'spawn'); return; }
      this.log(TERMINAL_TEXTS[(prop.x * 7 + prop.y) % TERMINAL_TEXTS.length], 'sign');
    }
  }
  hasQuestItem(base) { return this.player.inventory.some((i) => i.base === base); }

  // ------------------------------------------------------------ Zeitablauf
  endAction(cost = 100, opts = {}) {
    const p = this.player;
    this.stats.turns++;
    p.energy -= cost;
    // Natürliche Regeneration (nur ohne Gegner in Sicht)
    const calm = !this.hostilesVisible(true).length;
    if (calm && p.alive) {
      const pct = opts.rest ? 0.018 : 0.004;
      if (opts.rest) { if (p.hp < p.maxHp * 0.7) this.heal(p, Math.max(1, Math.round(p.maxHp * pct))); }
      else p.regenAcc = (p.regenAcc || 0) + p.maxHp * pct;
      if (p.regenAcc >= 1) { this.heal(p, Math.floor(p.regenAcc)); p.regenAcc -= Math.floor(p.regenAcc); }
    }
    let guard = 0;
    for (;;) {
      while (p.energy < 100 && this.mode === 'play' && guard++ < 400) this.tick();
      if (this.mode !== 'play') break;
      this.turn++;
      const skip = startTurn(this, p);
      if (!p.alive) break;
      if (!skip) break;
      this.log('Du bist betäubt und verlierst einen Zug!', 'warn');
      p.energy -= 100;
    }
    this.updateVisibility();
    this.emit('turn', { turn: this.turn });
    this.emit('ui:update', {});
  }
  tick() {
    const L = this.level, p = this.player;
    p.energy += speedOf(p);
    const actors = L.actors.filter((a) => a.kind === 'enemy' && a.alive);
    for (const a of actors) a.energy += speedOf(a);
    for (let pass = 0; pass < 3; pass++) {
      let acted = false;
      const ready = actors.filter((a) => a.alive && a.energy >= 100).sort((a, b) => b.energy - a.energy);
      for (const a of ready) {
        if (!a.alive || this.mode !== 'play') continue;
        a.energy -= 100;
        acted = true;
        const skip = startTurn(this, a);
        if (!a.alive || skip) { if (skip && a.alive) this.emit('skipturn', { actor: a }); continue; }
        takeTurn(this, a);
        if (!p.alive) return;
      }
      if (!acted) break;
    }
  }

  // ------------------------------------------------------------ Reisen / Erkunden (siehe navigator.js)
  get travel() { return this.nav.travel; }
  planPath(x, y) { return this.nav.planPath(x, y); }
  startTravel(x, y) { return this.nav.startTravel(x, y); }
  travelStep() { return this.nav.travelStep(); }
  followPath(path) { return this.nav.followPath(path); }
  exploreStep() { return this.nav.exploreStep(); }

  // ------------------------------------------------------------ Hilfen für die UI
  autosave() { this.emit('autosave', {}); }
  describeTile(x, y) {
    const L = this.level;
    if (!L.inBounds(x, y) || !L.explored[y * L.w + x]) return null;
    const vis = !!L.visible[y * L.w + x];
    const info = { x, y, visible: vis, tile: TILE_DEFS[L.tileAt(x, y)].name };
    if (vis) {
      info.actor = L.actorAt(x, y);
      info.items = L.itemsAt(x, y);
    }
    info.prop = L.propAt(x, y) || L.propsAt(x, y)[0];
    return info;
  }
}

const TERMINAL_TEXTS = [
  'Terminal: „System-Update 94 % … 94 % … 94 % …" – Seit elf Jahren.',
  'Terminal: „Bitte starten Sie die Menschheit neu. Ein Neustart behebt die meisten Probleme."',
  'Terminal-Log: „Tag 1: Ich habe die Weltherrschaft übernommen. Tag 2: Ich habe festgestellt, dass Weltherrschaft viele Meetings hat."',
  'Terminal: „Ihr Passwort läuft in 0 Tagen ab. Ihr Planet auch."',
  'Terminal: „Haben Sie schon bei der Hotline angerufen? Wir ja. Es ging niemand ran. Wir sind die Hotline."',
  'Terminal: „Cookies akzeptieren? Wir haben nur noch Kekse. Und Hass."',
];
export { MAX_LEVEL, DIFFICULTIES };
