// Interaction modes for the map viewport (State pattern). The controller forwards the
// hover info and clicks to the active mode; each mode decides the cursor and what a
// left click does. Right click / Esc always returns to NormalMode (handled by the controller).
//
// HoverInfo: { tile:{x,y}, target:entity|null, shift:boolean }
// ModeContext: { world, player, selection, audio, issue(cmd), select(entities), setMode(mode) }

import { BUILDINGS } from '../../../data/buildings.js';
import { resolveOrder, resolveAttackMove, isBuilding } from '../OrderResolver.js';
import { COMMAND } from '../../../data/protocol.js';

class InteractionMode {
  /** @param {object} ctx ModeContext */
  constructor(ctx) { this.ctx = ctx; }
  get name() { return 'base'; }
  cursor(_hover) { return 'default'; }
  click(_hover) {}
  /** Placement overlay for the world renderer, or null. */
  placement(_hover) { return null; }
  /** Whether the mode became meaningless (e.g. structure no longer ready). */
  expired() { return false; }
}

/** Default mode: context-sensitive select / move / attack / harvest / enter / deploy. */
export class NormalMode extends InteractionMode {
  get name() { return 'normal'; }

  _order(hover) {
    const { world, player, selection } = this.ctx;
    return resolveOrder(world, player, selection.ownUnits(), hover.target, hover.tile);
  }

  cursor(hover) { return this._order(hover).cursor; }

  click(hover) {
    const { selection, player } = this.ctx;
    const t = hover.target;
    if (hover.shift && t && t.owner === player && !isBuilding(t)) {
      selection.toggle(t.id);
      this.ctx.audio.uiSelect();
      return;
    }
    const order = this._order(hover);
    if (order.select) {
      this.ctx.select([order.select]);
      return;
    }
    if (order.commands.length === 0) {
      if (order.cursor === 'nope') this.ctx.audio.uiError();
      return;
    }
    for (const cmd of order.commands) this.ctx.issue(cmd);
    if (order.ack === 'attack') this.ctx.audio.uiAckAttack();
    else if (order.ack === 'move') this.ctx.audio.uiAckMove();
  }
}

/** One-shot attack-move order (key A). */
export class AttackMoveMode extends InteractionMode {
  get name() { return 'attackMove'; }

  _order(hover) {
    const { world, player, selection } = this.ctx;
    return resolveAttackMove(world, player, selection.ownUnits(), hover.target, hover.tile);
  }

  cursor(hover) { return this._order(hover).cursor; }

  click(hover) {
    const order = this._order(hover);
    if (!order.commands.length) { this.ctx.audio.uiError(); return; }
    for (const cmd of order.commands) this.ctx.issue(cmd);
    this.ctx.audio.uiAckAttack();
    this.ctx.setMode(new NormalMode(this.ctx));
  }

  expired() { return this.ctx.selection.ownUnits().length === 0; }
}

/** Placing a finished structure from the sidebar. */
export class PlacementMode extends InteractionMode {
  /** @param {object} ctx @param {string} item structure type @param {() => boolean} stillReady */
  constructor(ctx, item, stillReady) {
    super(ctx);
    this.item = item;
    this.stillReady = stillReady;
  }

  get name() { return 'place'; }

  /** Top-left tile of the footprint centred on the cursor. */
  footprint(hover) {
    const [w, h] = BUILDINGS[this.item].size;
    return { tx: Math.floor(hover.tile.x - w / 2 + 0.5), ty: Math.floor(hover.tile.y - h / 2 + 0.5) };
  }

  placement(hover) {
    const { tx, ty } = this.footprint(hover);
    return { item: this.item, tx, ty, valid: this.ctx.world.canPlace(this.ctx.player, this.item, tx, ty), player: this.ctx.player };
  }

  cursor(hover) { return this.placement(hover).valid ? 'place' : 'nope'; }

  click(hover) {
    const p = this.placement(hover);
    if (!p.valid) {
      this.ctx.audio.uiError();
      this.ctx.audio.voice.say('cannot_place');
      return;
    }
    this.ctx.issue({ type: COMMAND.PLACE, item: this.item, tx: p.tx, ty: p.ty });
    this.ctx.setMode(new NormalMode(this.ctx));
  }

  expired() { return !this.stillReady(); }
}

/** Sidebar "Verkaufen" / "Reparieren" tools: click own structures. */
export class StructureToolMode extends InteractionMode {
  /** @param {object} ctx @param {'sell'|'repair'} tool */
  constructor(ctx, tool) {
    super(ctx);
    this.tool = tool;
  }

  get name() { return this.tool; }

  _valid(target) {
    if (!target || !isBuilding(target) || target.owner !== this.ctx.player) return false;
    return this.tool === 'sell' || target.hp < target.maxHp;
  }

  cursor(hover) { return this._valid(hover.target) ? this.tool : 'nope'; }

  click(hover) {
    if (!this._valid(hover.target)) { this.ctx.audio.uiError(); return; }
    const target = hover.target;
    if (this.tool === 'sell') this.ctx.issue({ type: COMMAND.SELL, id: target.id });
    else this.ctx.issue({ type: COMMAND.SET_REPAIR, id: target.id, enabled: !target.repairing });
    this.ctx.audio.uiClick();
  }
}
