import { zoneCenter } from '../map/zones.js';
import { EVENT, MESSAGE_KIND, MISSION_STATUS, LOSS_REASON } from '../../data/protocol.js';
import { ORDER } from './orders.js';

const MESSAGE_KINDS = new Set(Object.values(MESSAGE_KIND));
/** Mission data may name a message kind; anything unknown falls back to a hint. */
const messageKind = (kind) => (MESSAGE_KINDS.has(kind) ? kind : MESSAGE_KIND.HINT);

const CHECK_INTERVAL = 0.5;

/**
 * Mission rules: objectives, victory/defeat, scripted hints, reinforcements and
 * scripted enemy waves. Writes the `world.mission` read-model.
 */
export class MissionSystem {
  /**
   * @param {import('../World.js').World} world
   * @param {object} def mission definition (src/data/missions.js)
   */
  constructor(world, def) {
    this.world = world;
    this.def = def;
    this.checkTimer = 0;
    this.firedHints = new Set();
    this.seenEvents = new Set();
    this.reinforcementIndex = 0;
    this.waveIndex = 0;
    this.objectiveDefs = def.objectives || [{ type: 'eliminate', text: 'Vernichten Sie alle feindlichen Kräfte.' }];
    const survive = this.objectiveDefs.find((o) => o.type === 'survive');
    const harvest = this.objectiveDefs.find((o) => o.type === 'harvest');
    world.mission = {
      id: def.id,
      title: def.title,
      objectives: this.objectiveDefs.map((o) => ({ text: o.text, done: false })),
      timer: survive ? survive.seconds : null,
      progress: harvest ? { harvested: 0, goal: harvest.goal } : null,
      status: MISSION_STATUS.RUNNING,
    };
    for (const o of this.objectiveDefs) if (o.type === 'destroy') world.protectedStructures.add(o.building);
    this.reinforcements = [...(def.reinforcements || [])].sort((a, b) => a.at - b.at);
    this.waves = [...(def.enemyWaves || [])].sort((a, b) => a.at - b.at);
  }

  /** Records event types for hint triggers (only the human player's own events count). */
  noteEvent(event) {
    if (event.owner !== undefined && event.owner !== 0) return;
    this.seenEvents.add(event.type);
  }

  update(dt) {
    const world = this.world;
    const m = world.mission;
    const survive = this.objectiveDefs.find((o) => o.type === 'survive');
    if (survive) m.timer = Math.max(0, survive.seconds - world.time);
    if (m.progress) m.progress.harvested = Math.floor(world.stats[0].harvested);
    this.scheduleArrivals();
    this.checkTimer -= dt;
    if (this.checkTimer > 0) return;
    this.checkTimer = CHECK_INTERVAL;
    this.updateHints();
    this.checkDefeats();
    if (m.status === MISSION_STATUS.RUNNING) this.evaluate();
  }

  scheduleArrivals() {
    const world = this.world;
    while (this.reinforcementIndex < this.reinforcements.length && this.reinforcements[this.reinforcementIndex].at <= world.time) {
      const r = this.reinforcements[this.reinforcementIndex++];
      const base = world.baseCenter(0);
      world.dropships.launch(0, base.x + 2, base.y + 3, r.units, { announce: true });
      if (r.text) world.emit(EVENT.MESSAGE_POSTED, { text: r.text, kind: MESSAGE_KIND.HINT });
    }
    while (this.waveIndex < this.waves.length && this.waves[this.waveIndex].at <= world.time) {
      const wave = this.waves[this.waveIndex++];
      const owner = (wave.enemy ?? 0) + 1;
      const player = world.players[owner];
      if (!player || player.defeated) continue;
      const map = world.map;
      const from = zoneCenter(wave.from || 'n', map.w, map.h, 4);
      const target = world.baseCenter(0);
      world.dropships.launch(owner, from.x, from.y, wave.units, { cargoOrder: { type: ORDER.ATTACK_MOVE, x: target.x, y: target.y } });
      if (wave.text) world.emit(EVENT.MESSAGE_POSTED, { text: wave.text, kind: MESSAGE_KIND.WARNING });
    }
  }

  updateHints() {
    const world = this.world;
    for (const hint of this.def.hints || []) {
      const key = hint.id || hint.text;
      if (this.firedHints.has(key)) continue;
      if (hint.after && !this.firedHints.has(hint.after)) continue;
      const t = hint.trigger || {};
      let ok = true;
      if (t.time !== undefined && world.time < t.time) ok = false;
      if (ok && t.has && world.countBuildings(0, t.has, { completeOnly: true }) === 0) ok = false;
      if (ok && t.unit && !world.units.some((u) => !u.dead && u.owner === 0 && u.type === t.unit)) ok = false;
      if (ok && t.event && !this.seenEvents.has(t.event)) ok = false;
      if (!ok) continue;
      this.firedHints.add(key);
      world.emit(EVENT.MESSAGE_POSTED, { text: hint.text, kind: messageKind(hint.kind) });
    }
  }

  checkDefeats() {
    const world = this.world;
    if (world.time < 3) return;
    for (const p of world.players) {
      if (p.defeated) continue;
      let structures = 0;
      for (const b of world.buildings) if (!b.dead && b.owner === p.index && !b.def.wall) structures++;
      if (structures > 0) continue;
      let units = 0;
      for (const u of world.units) {
        if (u.dead || u.owner !== p.index || u.isScripted) continue;
        if (p.isHuman || u.weapon || u.def.special === 'deploy') units++;
      }
      if (units > 0 || world.dropships.pendingCargo(p.index) > 0) continue;
      this.defeat(p);
    }
  }

  defeat(p) {
    const world = this.world;
    p.defeated = true;
    for (const p2 of p.queues ? Object.values(p.queues) : []) p2.items.length = 0;
    for (const u of world.units) if (!u.dead && u.owner === p.index && !u.isScripted) world.destroy(u);
    for (const b of world.buildings) if (!b.dead && b.owner === p.index) world.destroy(b);
    world.emit(EVENT.PLAYER_DEFEATED, { owner: p.index });
  }

  evaluate() {
    const world = this.world;
    const m = world.mission;
    const human = world.players[0];
    if (human.defeated) {
      m.status = MISSION_STATUS.LOST;
      world.emit(EVENT.MISSION_LOST, { reason: LOSS_REASON.DEFEAT });
      return;
    }
    this.objectiveDefs.forEach((o, i) => {
      const state = m.objectives[i];
      if (state.done) return;
      if (this.isObjectiveMet(o)) {
        state.done = true;
        world.emit(EVENT.OBJECTIVE_COMPLETED, { index: i });
      }
    });
    if (m.objectives.every((o) => o.done)) {
      m.status = MISSION_STATUS.WON;
      world.emit(EVENT.MISSION_WON, {});
    }
  }

  isObjectiveMet(o) {
    const world = this.world;
    const humanTeam = world.players[0].team;
    switch (o.type) {
      case 'eliminate':
        if (o.enemy !== undefined) return world.players[o.enemy + 1]?.defeated ?? true;
        return world.players.every((p) => p.team === humanTeam || p.defeated);
      case 'destroy':
        return !world.buildings.some((b) => !b.dead && b.type === o.building && world.players[b.owner].team !== humanTeam);
      case 'harvest':
        return world.stats[0].harvested >= o.goal;
      case 'survive':
        return world.time >= o.seconds;
      default:
        return false;
    }
  }
}
