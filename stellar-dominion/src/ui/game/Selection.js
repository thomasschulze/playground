// The player's current selection and control groups (Ctrl+1..9 / 1..9).
// Holds entity ids only and resolves them against the world on demand, so dead or
// captured entities silently drop out.

export class Selection {
  /**
   * @param {object} world simulation (getEntity)
   * @param {number} player local player index
   */
  constructor(world, player) {
    this.world = world;
    this.player = player;
    this.ids = new Set();
    this.groups = new Map();
  }

  get size() { return this.ids.size; }
  has(id) { return this.ids.has(id); }

  /** Replace the selection. */
  set(ids) {
    this.ids = new Set(ids);
  }

  clear() {
    this.ids.clear();
  }

  /** Add or remove one id (shift-click). */
  toggle(id) {
    if (this.ids.has(id)) this.ids.delete(id); else this.ids.add(id);
  }

  /**
   * Live selected entities. Side effect: drops ids of entities that no longer exist
   * (captured entities stay selected but stop taking orders, see ownUnits).
   */
  liveEntities() {
    const out = [];
    for (const id of this.ids) {
      const e = this.world.getEntity(id);
      if (!e) { this.ids.delete(id); continue; }
      out.push(e);
    }
    return out;
  }

  /** Selected units owned by the local player (the ones that take orders). */
  ownUnits() {
    return this.liveEntities().filter((e) => e.kind === 'unit' && e.owner === this.player);
  }

  /** The single selected structure, if the selection is one building. */
  building() {
    const list = this.liveEntities();
    return list.length === 1 && list[0].kind === 'building' ? list[0] : null;
  }

  assignGroup(n) {
    const ids = this.ownUnits().map((u) => u.id);
    if (ids.length) this.groups.set(n, ids);
    return ids.length;
  }

  /** Select group n. Returns the live units of the group. */
  recallGroup(n) {
    const ids = (this.groups.get(n) || []).filter((id) => {
      const e = this.world.getEntity(id);
      return e && e.owner === this.player;
    });
    this.groups.set(n, ids);
    if (ids.length) this.set(ids);
    return ids.map((id) => this.world.getEntity(id));
  }
}
