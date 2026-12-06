import { canTarget, inWeaponRange, findTarget, centreDistance } from './targeting.js';
import { applyDamage } from './damage.js';
import { EVENT } from '../../data/protocol.js';
import {
  setDestination, setAirDestination, haltNav, holdPosition, isNavIdle, distanceTo, approachTile, nearestFreeTile,
} from './navigation.js';
import { ORDER } from './orders.js';
import { enterAction, ENTER_ACTION } from './entering.js';

const GUARD_LEASH = 3;
const SCAN_INTERVAL = 0.5;
const CHASE_REPATH = 1.0;

/**
 * Per-unit behaviour driven by the current order:
 * idle/guard (auto-acquire), move, attack, attackMove, enter (capture / repair pad).
 * Harvesters are driven by the HarvestSystem, beasts and dropships by their own systems.
 */
export class OrderSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    /** Order type → behaviour. Harvest orders are run by the HarvestSystem. @type {Record<string, (u:object, dt:number) => void>} */
    this.behaviours = {
      [ORDER.MOVE]: (u) => this.move(u),
      [ORDER.ATTACK]: (u) => this.attack(u),
      [ORDER.ATTACK_MOVE]: (u) => this.attackMove(u),
      [ORDER.ENTER]: (u) => this.enter(u),
      [ORDER.DEPLOY]: (u, dt) => this.deploy(u, dt),
    };
  }

  update(dt) {
    for (const u of this.world.units) {
      if (u.dead || u.isScripted) continue;
      u.scanTimer -= dt;
      u.repathTimer -= dt;
      if (!u.order) this.idle(u);
      else this.behaviours[u.order.type]?.(u, dt);
      this.updateState(u);
    }
  }

  updateState(u) {
    if (u.isHarvester) return;
    if (u.targetId && this.world.getEntity(u.targetId)) u.state = 'attack';
    else if (u.moving) u.state = 'move';
    else u.state = 'idle';
  }

  idle(u) {
    if (!u.weapon) return;
    const world = this.world;
    const t = world.getEntity(u.targetId);
    if (t && canTarget(u.weapon, t)) {
      const leash = u.def.sight + GUARD_LEASH;
      if (Math.hypot(t.x - u.guardX, t.y - u.guardY) > leash) {
        u.targetId = 0;
        this.returnToGuard(u);
        return;
      }
      this.engage(u, t, true);
      return;
    }
    if (u.targetId) {
      u.targetId = 0;
      this.returnToGuard(u);
    }
    if (u.scanTimer <= 0) {
      u.scanTimer = SCAN_INTERVAL + world.rng.next() * 0.25;
      const radius = Math.max(u.def.sight, u.weapon.range);
      const found = findTarget(world, u, radius);
      if (found) {
        if (isNavIdle(u)) {
          u.guardX = u.x;
          u.guardY = u.y;
        }
        u.targetId = found.id;
      }
    }
  }

  returnToGuard(u) {
    if (Math.hypot(u.x - u.guardX, u.y - u.guardY) > 1.2) {
      setDestination(this.world, u, this.world.map.tileIndexAt(u.guardX, u.guardY));
    }
  }

  move(u) {
    // turreted units snipe targets of opportunity without leaving their path
    if (u.weapon && u.def.turret && u.scanTimer <= 0) {
      u.scanTimer = SCAN_INTERVAL;
      const t = findTarget(this.world, u, u.weapon.range);
      u.targetId = t ? t.id : 0;
    }
    if (isNavIdle(u)) holdPosition(u);
  }

  attack(u) {
    const t = this.world.getEntity(u.order.targetId);
    if (!t || t.dead || !u.weapon || !canTarget(u.weapon, t) || (t.owner === u.owner)) {
      haltNav(u);
      holdPosition(u);
      return;
    }
    this.engage(u, t, true);
  }

  attackMove(u) {
    const world = this.world;
    const order = u.order;
    let t = world.getEntity(u.targetId);
    if (t && (!u.weapon || !canTarget(u.weapon, t) || Math.hypot(t.x - u.x, t.y - u.y) > u.def.sight + 3)) {
      t = null;
      u.targetId = 0;
      u.nav = null;
    }
    if (!t && u.weapon && u.scanTimer <= 0) {
      u.scanTimer = SCAN_INTERVAL + world.rng.next() * 0.2;
      t = findTarget(world, u, Math.max(u.def.sight, u.weapon.range));
      if (t) {
        u.targetId = t.id;
        haltNav(u);
      }
    }
    if (t) {
      this.engage(u, t, true);
      return;
    }
    if (!u.nav && u.nextTile < 0) {
      const goal = world.map.tileIndexAt(order.x, order.y);
      if (Math.hypot(order.x - u.x, order.y - u.y) < 1.5 || order.arrived) {
        holdPosition(u);
        return;
      }
      if (u.isAir) setAirDestination(u, order.x, order.y);
      else {
        setDestination(world, u, goal);
        order.tries = (order.tries || 0) + 1;
        if (order.tries > 25) order.arrived = true;
      }
    }
  }

  /** Close in on a target until in range, then hold position (combat system fires). */
  engage(u, t, chase) {
    const world = this.world;
    const weapon = u.weapon;
    u.targetId = t.id;
    if (inWeaponRange(u, t, weapon)) {
      if (u.isAir) u.nav = null;
      else haltNav(u);
      return;
    }
    if (!chase) return;
    if (weapon.minRange > 0 && centreDistance(u, t) < weapon.minRange) {
      this.backOff(u, t);
      return;
    }
    if (u.isAir) {
      if (!u.nav || u.repathTimer <= 0) {
        u.repathTimer = 0.5;
        const ang = Math.atan2(u.y - t.y, u.x - t.x);
        const keep = weapon.range * 0.75;
        setAirDestination(u, t.x + Math.cos(ang) * keep, t.y + Math.sin(ang) * keep);
      }
      return;
    }
    if (u.repathTimer <= 0 || !u.nav) {
      u.repathTimer = CHASE_REPATH;
      const goal = approachTile(world, u, t);
      if (!u.nav || u.nav.goal !== goal) setDestination(world, u, goal);
    }
  }

  backOff(u, t) {
    if (u.nav) return;
    const ang = Math.atan2(u.y - t.y, u.x - t.x);
    const tx = u.x + Math.cos(ang) * 3;
    const ty = u.y + Math.sin(ang) * 3;
    const tile = nearestFreeTile(this.world, tx, ty, u.moveClass, 3);
    if (tile >= 0) setDestination(this.world, u, tile);
  }

  deploy(u, dt) {
    if (!isNavIdle(u)) return;
    const order = u.order;
    if (order.wait > 0) {
      order.wait -= dt;
      return;
    }
    u.order = null;
    this.world.deployment.deploy(u.owner, u.id, order.attempt || 0);
  }

  /** Enter behaviour; every eligibility decision comes from the shared rule in entering.js (OO-021). */
  enter(u) {
    const world = this.world;
    const target = world.getEntity(u.order.targetId);
    switch (enterAction(world, u, target)) {
      case ENTER_ACTION.CAPTURE: this.approachForCapture(u, target); break;
      case ENTER_ACTION.REPAIR: this.driveOntoPad(u, target); break;
      default: u.order = null; // target gone, changed owner, or no longer enterable
    }
  }

  approachForCapture(u, target) {
    if (distanceTo(u, target) <= 1.15 && u.nextTile < 0) {
      this.capture(u, target);
      return;
    }
    if (!u.nav && u.repathTimer <= 0) {
      u.repathTimer = CHASE_REPATH;
      setDestination(this.world, u, approachTile(this.world, u, target));
    }
  }

  driveOntoPad(u, pad) {
    const world = this.world;
    const onPad = u.tile >= 0 && world.map.buildingAt[u.tile] === pad.id;
    if (onPad && u.nextTile < 0) {
      holdPosition(u);
      return;
    }
    if (u.nav || u.repathTimer > 0) return;
    u.repathTimer = CHASE_REPATH;
    const free = [...pad.tiles(world.map.w)].find((i) => world.map.unitAt[i] === 0);
    if (free === undefined) {
      u.order = null;
      return;
    }
    setDestination(world, u, free);
  }

  /** Engineer action: capture a damaged building or sabotage a healthy one. */
  capture(u, b) {
    const world = this.world;
    if (b.hp < b.maxHp * 0.5) {
      const oldOwner = b.owner;
      b.owner = u.owner;
      b.targetId = 0;
      b.repairing = false;
      world.emit(EVENT.CAPTURED, { id: b.id, entityType: b.type, owner: u.owner, previousOwner: oldOwner });
      world.structuresChanged();
    } else {
      applyDamage(world, b, b.maxHp * 0.3, 'he', u, u.owner);
    }
    world.despawn(u); // the engineer is consumed, not killed
  }
}
