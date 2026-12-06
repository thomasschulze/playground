import { rotateToward, angleDiff, distanceToRect } from '../core/geometry.js';
import { Projectile } from '../entities/Projectile.js';
import { canTarget, inWeaponRange, findTarget } from './targeting.js';
import { applyDamage } from './damage.js';
import { isNavIdle } from './navigation.js';
import { EVENT } from '../../data/protocol.js';

const TURRET_TURN_RATE = 6;
const BODY_TURN_RATE = 5;
const BURST_GAP = 0.12;
const AIM_TOLERANCE = 0.18;

/**
 * Aiming and firing for every armed unit and structure. Target *selection* for units is
 * done by the OrderSystem; structures pick their own targets here.
 */
export class CombatSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  update(dt) {
    const world = this.world;
    for (const b of world.buildings) {
      if (b.dead || !b.weapon || !b.complete) continue;
      this.updateStructure(b, dt);
    }
    for (const u of world.units) {
      if (u.dead || !u.weapon) continue;
      u.fireFlash = Math.max(0, u.fireFlash - dt);
      u.cooldown -= dt;
      this.updateShooter(u, world.getEntity(u.targetId), dt);
    }
  }

  updateStructure(b, dt) {
    const world = this.world;
    b.fireFlash = Math.max(0, b.fireFlash - dt);
    b.cooldown -= b.powered ? dt : dt * 0.4;
    let t = world.getEntity(b.targetId);
    if (!t || !canTarget(b.weapon, t) || !inWeaponRange(b, t, b.weapon)) {
      t = null;
      b.targetId = 0;
      b.scanTimer -= dt;
      if (b.scanTimer <= 0) {
        b.scanTimer = 0.4 + world.rng.next() * 0.2;
        const found = findTarget(world, b, b.weapon.range);
        if (found && inWeaponRange(b, found, b.weapon)) {
          t = found;
          b.targetId = found.id;
        }
      }
    }
    this.updateShooter(b, t, dt);
  }

  /** Rotates towards the target and fires when aligned, in range and loaded. */
  updateShooter(e, t, dt) {
    const weapon = e.weapon;
    if (!t || !canTarget(weapon, t)) {
      e.burstLeft = 0;
      if (e.kind === 'unit' && e.def.turret) e.turretFacing = rotateToward(e.turretFacing, e.facing, TURRET_TURN_RATE * 0.5 * dt);
      return;
    }
    const ang = Math.atan2(t.y - e.y, t.x - e.x);
    let aligned;
    const hasTurret = e.kind === 'building' || e.def.turret;
    if (hasTurret) {
      e.turretFacing = rotateToward(e.turretFacing, ang, TURRET_TURN_RATE * dt);
      aligned = Math.abs(angleDiff(e.turretFacing, ang)) < AIM_TOLERANCE;
    } else if (e.isAir || e.isInfantry) {
      if (e.isInfantry && e.moving) aligned = false;
      else {
        e.facing = e.isAir ? rotateToward(e.facing, ang, BODY_TURN_RATE * dt) : ang;
        aligned = e.isInfantry || Math.abs(angleDiff(e.facing, ang)) < 0.35;
      }
    } else if (isNavIdle(e)) {
      e.facing = rotateToward(e.facing, ang, BODY_TURN_RATE * dt);
      aligned = Math.abs(angleDiff(e.facing, ang)) < AIM_TOLERANCE;
    } else {
      aligned = false;
    }
    const inRange = inWeaponRange(e, t, weapon);
    if (e.burstLeft > 0) {
      e.burstTimer -= dt;
      if (e.burstTimer <= 0) {
        if (inRange) this.fire(e, t, ang);
        e.burstLeft--;
        e.burstTimer = BURST_GAP;
      }
      return;
    }
    if (e.cooldown <= 0 && aligned && inRange) {
      this.fire(e, t, ang);
      e.burstLeft = weapon.burst - 1;
      e.burstTimer = BURST_GAP;
      e.cooldown = weapon.cooldown;
    }
  }

  fire(e, t, ang) {
    const world = this.world;
    const weapon = e.weapon;
    const weaponKey = e.def.weapon;
    const dmgMul = 1 + 0.2 * (e.rank || 0);
    e.fireFlash = 0.12;
    const muzzle = e.kind === 'building' ? 0.45 : 0.4;
    const sx = e.x + Math.cos(ang) * muzzle;
    const sy = e.y + Math.sin(ang) * muzzle;
    world.emit(EVENT.WEAPON_FIRED, { sourceId: e.id, weapon: weaponKey, x: sx, y: sy, targetX: t.x, targetY: t.y, owner: e.owner });
    if (weapon.projectile === 'bullet') {
      applyDamage(world, t, weapon.damage * dmgMul, weapon.warhead, e, e.owner);
      const jx = t.x + world.rng.range(-0.25, 0.25);
      const jy = t.y + world.rng.range(-0.25, 0.25);
      world.emit(EVENT.WEAPON_IMPACTED, { weapon: weaponKey, warhead: weapon.warhead, x: jx, y: jy, splash: 0 });
      return;
    }
    let tx = t.x;
    let ty = t.y;
    if (t.kind === 'building') {
      // aim at the nearest part of the footprint, slightly inside
      const cx = Math.max(t.tx + 0.3, Math.min(t.tx + t.w - 0.3, sx));
      const cy = Math.max(t.ty + 0.3, Math.min(t.ty + t.h - 0.3, sy));
      tx = (cx + t.x) / 2;
      ty = (cy + t.y) / 2;
    }
    if (weapon.inaccuracy > 0) {
      const a = world.rng.range(0, Math.PI * 2);
      const r = world.rng.range(0, weapon.inaccuracy);
      tx += Math.cos(a) * r;
      ty += Math.sin(a) * r;
    }
    const homing = weapon.projectile === 'rocket' ? t.id : 0;
    const z = e.kind === 'unit' && e.isAir ? e.z : 0.25;
    const p = new Projectile(world.nextId++, weaponKey, weapon, e.owner, e.id, sx, sy, z, tx, ty, homing, dmgMul);
    p.directTargetId = t.id;
    p.targetAir = t.kind === 'unit' && t.isAir;
    world.projectiles.push(p);
  }
}

/** Moves projectiles and resolves impacts (direct hits + splash). */
export class ProjectileSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  update(dt) {
    const world = this.world;
    for (const p of world.projectiles) {
      if (p.dead) continue;
      p.age += dt;
      if (p.targetId) {
        const t = world.getEntity(p.targetId);
        if (t && !t.dead && t.targetable) {
          p.tx = t.x;
          p.ty = t.y;
        } else p.targetId = 0;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.weapon.speed * dt;
      const targetZ = p.targetAir ? 1 : 0.05;
      if (d <= step || p.age > 6) {
        p.x = p.tx;
        p.y = p.ty;
        p.z = targetZ;
        this.impact(p);
        continue;
      }
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      p.angle = Math.atan2(dy, dx);
      const travelled = Math.hypot(p.x - p.sx, p.y - p.sy);
      const progress = Math.min(1, travelled / Math.max(0.01, travelled + d));
      if (p.type === 'missile') p.z = p.z0 + (targetZ - p.z0) * progress + Math.sin(progress * Math.PI) * Math.max(1, p.totalDist * 0.3);
      else p.z = p.z0 + (targetZ - p.z0) * progress;
    }
    world.projectiles = world.projectiles.filter((p) => !p.dead);
  }

  impact(p) {
    const world = this.world;
    p.dead = true;
    const weapon = p.weapon;
    world.emit(EVENT.WEAPON_IMPACTED, { weapon: p.weaponKey, warhead: weapon.warhead, x: p.x, y: p.y, splash: weapon.splash });
    const source = world.getEntity(p.sourceId);
    const damage = weapon.damage * p.damageMul;
    const direct = world.getEntity(p.directTargetId);
    let directHit = null;
    if (direct && !direct.dead && direct.targetable) {
      const d = direct.kind === 'building'
        ? distanceToRect(p.x, p.y, direct.tx, direct.ty, direct.w, direct.h)
        : Math.hypot(direct.x - p.x, direct.y - p.y);
      if (d <= 0.6) {
        directHit = direct;
        applyDamage(world, direct, damage, weapon.warhead, source, p.owner);
      }
    }
    if (weapon.splash <= 0) return;
    const r = weapon.splash;
    for (const u of world.units) {
      if (u === directHit || !u.targetable || u.isAir !== !!p.targetAir) continue;
      if (!world.areEnemies(p.owner, u.owner)) continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d > r) continue;
      applyDamage(world, u, damage * (1 - 0.6 * (d / r)) * (directHit ? 0.5 : 1), weapon.warhead, source, p.owner);
    }
    if (p.targetAir) return;
    for (const b of world.buildings) {
      if (b === directHit || b.dead || !world.areEnemies(p.owner, b.owner)) continue;
      const d = distanceToRect(p.x, p.y, b.tx, b.ty, b.w, b.h);
      if (d > r) continue;
      applyDamage(world, b, damage * (1 - 0.6 * (d / r)) * (directHit ? 0.5 : 1), weapon.warhead, source, p.owner);
    }
  }
}
