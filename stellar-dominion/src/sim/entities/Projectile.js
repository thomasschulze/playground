/** In-flight projectile (read-model: id, type, x, y, z, angle, owner, age). */
export class Projectile {
  constructor(id, weaponKey, weapon, owner, sourceId, x, y, z, tx, ty, targetId, damageMul) {
    this.id = id;
    this.type = weapon.projectile;
    this.x = x;
    this.y = y;
    this.z = z;
    this.angle = Math.atan2(ty - y, tx - x);
    this.owner = owner;
    this.age = 0;

    // internal
    this.weaponKey = weaponKey;
    this.weapon = weapon;
    this.sourceId = sourceId;
    this.sx = x;
    this.sy = y;
    this.z0 = z;
    this.tx = tx;
    this.ty = ty;
    this.targetId = targetId;
    this.damageMul = damageMul;
    this.totalDist = Math.max(0.01, Math.hypot(tx - x, ty - y));
    this.dead = false;
  }
}
