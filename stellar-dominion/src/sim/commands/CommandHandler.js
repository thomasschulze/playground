import { SELL_REFUND } from '../../data/constants.js';
import { COMMAND, EVENT, MISSION_STATUS } from '../../data/protocol.js';
import { canTarget } from '../systems/targeting.js';
import { enterAction, ENTER_ACTION } from '../systems/entering.js';
import { setDestination, setAirDestination, haltNav } from '../systems/navigation.js';
import { ORDER } from '../systems/orders.js';

/**
 * Validates player commands (src/data/protocol.js) and hands them to the systems.
 * Used identically by the human UI and by AI controllers.
 */
export class CommandHandler {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    /** @type {Record<string, (player:number, cmd:any) => boolean|void>} */
    this.handlers = {
      [COMMAND.MOVE]: (p, c) => this.move(p, c, ORDER.MOVE),
      [COMMAND.ATTACK_MOVE]: (p, c) => this.move(p, c, ORDER.ATTACK_MOVE),
      [COMMAND.ATTACK]: (p, c) => this.attack(p, c),
      [COMMAND.STOP]: (p, c) => this.stop(p, c),
      [COMMAND.HARVEST]: (p, c) => this.harvest(p, c),
      [COMMAND.ENTER]: (p, c) => this.enter(p, c),
      [COMMAND.DEPLOY]: (p, c) => this.world.deployment.deploy(p, c.id),
      [COMMAND.BUILD]: (p, c) => this.world.production.queue(p, c.item),
      [COMMAND.CANCEL]: (p, c) => this.world.production.cancel(p, c.item),
      [COMMAND.PLACE]: (p, c) => !!this.world.production.place(p, c.item, c.tx, c.ty),
      [COMMAND.SELL]: (p, c) => this.sell(p, c.id),
      [COMMAND.SET_REPAIR]: (p, c) => this.setRepair(p, c.id, c.enabled),
    };
  }

  /**
   * @param {number} player
   * @param {import('../../data/protocol.js').Command} cmd
   * @returns {boolean} whether the command was accepted
   */
  issue(player, cmd) {
    const world = this.world;
    if (!cmd || !world.players[player] || world.players[player].defeated) return false;
    if (world.mission && world.mission.status !== MISSION_STATUS.RUNNING && player === 0) return false;
    const handler = this.handlers[cmd.type];
    return handler ? handler(player, cmd) !== false : false;
  }

  /** Alive, controllable units of player among ids. */
  ownUnits(player, ids) {
    const out = [];
    for (const id of ids || []) {
      const u = this.world.getEntity(id);
      if (u && u.kind === 'unit' && !u.dead && u.owner === player && !u.isScripted) out.push(u);
    }
    return out;
  }

  move(player, cmd, orderType) {
    const units = this.ownUnits(player, cmd.ids);
    if (units.length === 0) return false;
    this.assignGroupDestinations(units, cmd.x, cmd.y, orderType);
    return true;
  }

  /** Spreads a group over distinct free tiles around the destination. */
  assignGroupDestinations(units, x, y, orderType) {
    const world = this.world;
    const map = world.map;
    const pf = world.pathfinder;
    const gx = Math.max(0, Math.min(map.w - 1, Math.floor(x)));
    const gy = Math.max(0, Math.min(map.h - 1, Math.floor(y)));
    const ground = units.filter((u) => !u.isAir);
    const air = units.filter((u) => u.isAir);
    const R = Math.ceil(Math.sqrt(ground.length)) + 3;
    const cands = [];
    for (let oy = -R; oy <= R; oy++) {
      for (let ox = -R; ox <= R; ox++) {
        const tx = gx + ox;
        const ty = gy + oy;
        if (map.inBounds(tx, ty)) cands.push({ i: map.idx(tx, ty), d: ox * ox + oy * oy });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    const taken = new Set();
    const group = new Set(units.map((u) => u.id));
    ground.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    for (const u of ground) {
      const comp = pf.componentOf(u.moveClass, u.tile >= 0 ? u.tile : map.tileIndexAt(u.x, u.y));
      let chosen = -1;
      for (const c of cands) {
        if (taken.has(c.i) || !map.isPassable(c.i, u.moveClass)) continue;
        if (comp && pf.componentOf(u.moveClass, c.i) !== comp) continue;
        const occ = map.unitAt[c.i];
        if (occ !== 0 && !group.has(occ)) {
          const o = world.getEntity(occ);
          if (o && !o.nav) continue;
        }
        chosen = c.i;
        break;
      }
      if (chosen < 0) chosen = map.idx(gx, gy);
      taken.add(chosen);
      const c = map.tileCenter(chosen);
      u.order = { type: orderType, x: c.x, y: c.y };
      u.targetId = 0;
      setDestination(world, u, chosen);
    }
    air.forEach((u, k) => {
      const a = k * 2.4;
      const r = k === 0 ? 0 : 0.6 + 0.25 * k;
      const ax = x + Math.cos(a) * r;
      const ay = y + Math.sin(a) * r;
      u.order = { type: orderType, x: ax, y: ay };
      u.targetId = 0;
      setAirDestination(u, ax, ay);
    });
  }

  attack(player, cmd) {
    const world = this.world;
    const target = world.getEntity(cmd.targetId);
    const units = this.ownUnits(player, cmd.ids);
    if (!target || target.dead || units.length === 0) return false;
    if (!world.areEnemies(player, target.owner)) {
      if (target.kind === 'building') return this.enter(player, { ids: cmd.ids, targetId: target.id });
      this.assignGroupDestinations(units, target.x, target.y, ORDER.MOVE);
      return true;
    }
    const movers = [];
    for (const u of units) {
      if (enterAction(world, u, target) === ENTER_ACTION.CAPTURE) {
        u.order = { type: ORDER.ENTER, targetId: target.id };
        u.repathTimer = 0;
      } else if (u.weapon && canTarget(u.weapon, target)) {
        u.order = { type: ORDER.ATTACK, targetId: target.id };
        u.targetId = target.id;
        u.repathTimer = 0;
      } else {
        movers.push(u);
      }
    }
    if (movers.length) this.assignGroupDestinations(movers, target.x, target.y, ORDER.MOVE);
    return true;
  }

  stop(player, cmd) {
    const units = this.ownUnits(player, cmd.ids);
    for (const u of units) {
      u.order = null;
      u.targetId = 0;
      haltNav(u);
      const guard = u.nextTile >= 0 ? this.world.map.tileCenter(u.nextTile) : u;
      u.guardX = guard.x;
      u.guardY = guard.y;
    }
    return units.length > 0;
  }

  harvest(player, cmd) {
    const units = this.ownUnits(player, cmd.ids);
    const others = [];
    for (const u of units) {
      if (u.isHarvester) this.world.harvesting.assignField(u, cmd.x, cmd.y);
      else others.push(u);
    }
    if (others.length) this.assignGroupDestinations(others, cmd.x, cmd.y, ORDER.MOVE);
    return units.length > 0;
  }

  enter(player, cmd) {
    const world = this.world;
    const target = world.getEntity(cmd.targetId);
    const units = this.ownUnits(player, cmd.ids);
    if (!target || target.kind !== 'building' || target.dead || units.length === 0) return false;
    const movers = [];
    for (const u of units) {
      const action = enterAction(world, u, target);
      if (action === ENTER_ACTION.DOCK) {
        world.harvesting.assignRefinery(u, target);
      } else if (action === ENTER_ACTION.REPAIR) {
        u.order = { type: ORDER.ENTER, targetId: target.id };
        u.repathTimer = 0;
        u.nav = null;
      } else if (action === ENTER_ACTION.CAPTURE) {
        u.order = { type: ORDER.ENTER, targetId: target.id };
        u.repathTimer = 0;
      } else if (u.weapon && world.areEnemies(player, target.owner) && canTarget(u.weapon, target)) {
        u.order = { type: ORDER.ATTACK, targetId: target.id };
        u.repathTimer = 0;
      } else movers.push(u);
    }
    if (movers.length) this.assignGroupDestinations(movers, target.x, target.y + target.h / 2 + 1, ORDER.MOVE);
    return true;
  }

  sell(player, id) {
    const world = this.world;
    const b = world.getEntity(id);
    if (!b || b.kind !== 'building' || b.dead || b.owner !== player) return false;
    const refund = Math.round(b.def.cost * SELL_REFUND * (b.hp / b.maxHp) * (b.complete ? 1 : b.buildProgress));
    world.players[player].credits += refund;
    world.emit(EVENT.SOLD, { owner: player, entityType: b.type, tx: b.tx, ty: b.ty, w: b.w, h: b.h });
    world.despawn(b);
    return true;
  }

  /** Starts (`enabled`) or stops repairing a structure. Idempotent. */
  setRepair(player, id, enabled) {
    const b = this.world.getEntity(id);
    if (!b || b.kind !== 'building' || b.dead || b.owner !== player) return false;
    const on = !!enabled;
    if (on && b.hp >= b.maxHp) return false;
    b.repairing = on;
    return true;
  }
}
