// In-game input handling (deliberately simple, C&C1 style):
//   left click  = context action of the active interaction mode (select / move / attack …)
//   left drag   = box selection        double click = select all of that type on screen
//   right click = cancel mode, otherwise deselect
// plus camera scrolling (arrows, screen edge, minimap, two-finger pan) and hotkeys.

import { VIEW_W, VIEW_H, EDGE_SCROLL_MARGIN } from './layout.js';
import { NormalMode, AttackMoveMode, PlacementMode, StructureToolMode } from './modes/modes.js';
import { isBuilding } from './OrderResolver.js';
import { UNITS } from '../../data/units.js';
import { SCREEN_W, SCREEN_H } from '../../data/constants.js';
import { COMMAND } from '../../data/protocol.js';

const SCROLL_SPEED = 560; // screen px per second at scroll speed 1
const DRAG_THRESHOLD = 5;
const GROUP_DOUBLE_TAP = 0.4;

export class GameController {
  /**
   * @param {{world:import('../../sim/index.js').Simulation, player:number,
   *          camera:import('./Camera.js').Camera, selection:import('./Selection.js').Selection,
   *          audio:import('../scenes/Scene.js').Services['audio'], settings:import('../scenes/Scene.js').SettingsPort,
   *          input:import('../input/InputRouter.js').InputRouter,
   *          issue:(cmd:import('../../data/protocol.js').Command) => void}} deps
   */
  constructor({ world, player, camera, selection, audio, settings, input, issue }) {
    Object.assign(this, { world, player, camera, selection, audio, settings, input });
    this.modeContext = {
      world, player, selection, audio, issue,
      select: (entities) => this.select(entities),
      setMode: (mode) => { this.mode = mode; },
    };
    this.mode = new NormalMode(this.modeContext);
    this.drag = null;
    this.hover = { tile: { x: -1, y: -1 }, target: null, shift: false };
    this.lastAlert = null;
    this._lastRecall = { n: -1, t: -10 };
    this._time = 0;
    this._edgeDir = null;
  }

  // ---------------------------------------------------------------- modes

  get modeName() { return this.mode.name; }

  resetMode() { this.mode = new NormalMode(this.modeContext); }

  startPlacement(item, stillReady) {
    this.mode = new PlacementMode(this.modeContext, item, stillReady);
  }

  /** Toggle a sidebar tool ('sell' | 'repair'). */
  toggleTool(tool) {
    this.mode = this.mode.name === tool ? new NormalMode(this.modeContext) : new StructureToolMode(this.modeContext, tool);
  }

  // ---------------------------------------------------------------- selection

  /** Select entities (own units, or a single structure / foreign entity for inspection). */
  select(entities) {
    const own = entities.filter((e) => e.owner === this.player && !isBuilding(e));
    if (own.length) {
      this.selection.set(own.map((e) => e.id));
      this.audio.uiSelect();
    } else if (entities.length) {
      this.selection.set([entities[0].id]);
      this.audio.uiClick();
    } else {
      this.selection.clear();
    }
  }

  // ---------------------------------------------------------------- per frame

  update(dt) {
    this._time += dt;
    this._scroll(dt);
    this._refreshHover();
    if (this.mode.expired()) this.resetMode();
  }

  _scroll(dt) {
    const k = this.input.keys;
    const speed = SCROLL_SPEED * this.settings.get('scrollSpeed') * dt;
    let dx = 0, dy = 0;
    if (k.has('ArrowLeft')) dx -= 1;
    if (k.has('ArrowRight')) dx += 1;
    if (k.has('ArrowUp')) dy -= 1;
    if (k.has('ArrowDown')) dy += 1;
    this._edgeDir = null;
    const p = this.input.pointer;
    if (this.settings.get('edgeScroll') && p.inside && p.type === 'mouse' && !this.drag) {
      let ex = 0, ey = 0;
      if (p.x < EDGE_SCROLL_MARGIN) ex = -1; else if (p.x >= SCREEN_W - EDGE_SCROLL_MARGIN) ex = 1;
      if (p.y < EDGE_SCROLL_MARGIN) ey = -1; else if (p.y >= SCREEN_H - EDGE_SCROLL_MARGIN) ey = 1;
      if (ex || ey) {
        this._edgeDir = (ey < 0 ? 'n' : ey > 0 ? 's' : '') + (ex < 0 ? 'w' : ex > 0 ? 'e' : '');
        dx += ex; dy += ey;
      }
    }
    if (dx || dy) this.camera.scrollBy(dx * speed, dy * speed);
  }

  _refreshHover() {
    const p = this.input.pointer;
    const tile = this.camera.screenToTile(p.x, p.y);
    this.hover = { tile, target: this._visibleTarget(tile), shift: this.input.keys.has('ShiftLeft') || this.input.keys.has('ShiftRight') };
  }

  /** Entity under the cursor that the player is allowed to see. */
  _visibleTarget(tile) {
    const e = this.world.pick(tile.x, tile.y);
    if (!e || e.owner === this.player) return e;
    if (isBuilding(e)) return this.world.isExplored(this.player, e.tx + (e.w >> 1), e.ty + (e.h >> 1)) ? e : null;
    return this.world.isVisible(this.player, Math.floor(e.x), Math.floor(e.y)) ? e : null;
  }

  /** Placement overlay for the renderer (null outside placement mode or off-map). */
  placementOverlay() {
    const p = this.input.pointer;
    if (!this.camera.containsScreen(p.x, p.y)) return null;
    return this.mode.placement(this.hover);
  }

  get hoverId() { return this.hover.target ? this.hover.target.id : null; }

  cursor() {
    const p = this.input.pointer;
    if (this._edgeDir) return 'scroll-' + this._edgeDir;
    if (!this.camera.containsScreen(p.x, p.y)) return 'default';
    if (this.drag && this.drag.active) return 'select';
    return this.mode.cursor(this.hover);
  }

  // ---------------------------------------------------------------- input

  /** Handle viewport pointer + hotkey events. Returns true when consumed. */
  handle(ev) {
    switch (ev.kind) {
      case 'pointerdown': return this._pointerDown(ev);
      case 'pointermove': return this._pointerMove(ev);
      case 'pointerup': return this._pointerUp(ev);
      case 'dblclick': return this._doubleClick(ev);
      case 'cancel': this.drag = null; return true;
      case 'pan': this.camera.scrollBy(-ev.dx, -ev.dy); return true;
      case 'keydown': return this._key(ev);
      default: return false;
    }
  }

  _pointerDown(ev) {
    if (!this.camera.containsScreen(ev.x, ev.y)) return false;
    if (ev.button === 2) {
      if (this.mode.name !== 'normal') this.resetMode();
      else this.selection.clear();
      return true;
    }
    if (ev.button === 0) this.drag = { x0: ev.x, y0: ev.y, x1: ev.x, y1: ev.y, active: false };
    return true;
  }

  _pointerMove(ev) {
    if (!this.drag) return false;
    this.drag.x1 = Math.max(0, Math.min(VIEW_W - 1, ev.x));
    this.drag.y1 = Math.max(0, Math.min(VIEW_H - 1, ev.y));
    if (!this.drag.active && this.mode.name === 'normal' && Math.hypot(this.drag.x1 - this.drag.x0, this.drag.y1 - this.drag.y0) > DRAG_THRESHOLD) this.drag.active = true;
    return true;
  }

  _pointerUp(ev) {
    if (ev.button !== 0 || !this.drag) return false;
    const d = this.drag;
    this.drag = null;
    if (d.active) {
      const a = this.camera.screenToTile(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1));
      const b = this.camera.screenToTile(Math.max(d.x0, d.x1), Math.max(d.y0, d.y1));
      const units = this.world.unitsInRect(a.x, a.y, b.x, b.y, this.player).filter((u) => !UNITS[u.type]?.scripted);
      const combat = units.filter((u) => UNITS[u.type]?.special !== 'harvest');
      this.select(combat.length ? combat : units);
      return true;
    }
    this._refreshHover();
    this.mode.click(this.hover);
    return true;
  }

  _doubleClick(ev) {
    if (!this.camera.containsScreen(ev.x, ev.y) || this.mode.name !== 'normal') return false;
    const t = this._visibleTarget(this.camera.screenToTile(ev.x, ev.y));
    if (!t || t.owner !== this.player || isBuilding(t)) return false;
    const a = this.camera.screenToTile(0, 0), b = this.camera.screenToTile(VIEW_W, VIEW_H);
    this.select(this.world.unitsInRect(a.x, a.y, b.x, b.y, this.player).filter((u) => u.type === t.type));
    return true;
  }

  _key(ev) {
    const digit = /^Digit([0-9])$/.exec(ev.code);
    if (digit) {
      const n = Number(digit[1]);
      if (ev.ctrl || ev.shift) {
        if (this.selection.assignGroup(n)) this.audio.uiConfirm();
      } else this._recall(n);
      return true;
    }
    switch (ev.code) {
      case 'Escape':
        if (this.mode.name !== 'normal') { this.resetMode(); return true; }
        return false;
      case 'KeyS': {
        const ids = this.selection.ownUnits().map((u) => u.id);
        if (ids.length) { this.modeContext.issue({ type: COMMAND.STOP, ids }); this.audio.uiAckMove(); }
        return true;
      }
      case 'KeyA':
        if (this.selection.ownUnits().length) this.mode = new AttackMoveMode(this.modeContext);
        return true;
      case 'KeyD': {
        const mcv = this.selection.ownUnits().find((u) => UNITS[u.type]?.special === 'deploy');
        if (mcv) {
          if (this.world.canDeploy(mcv.id)) { this.modeContext.issue({ type: COMMAND.DEPLOY, id: mcv.id }); this.audio.uiAckMove(); }
          else this.audio.uiError();
        }
        return true;
      }
      case 'KeyH':
      case 'Home':
        this.centerOnBase();
        return true;
      case 'Space':
        if (this.lastAlert) this.camera.centerOnTile(this.lastAlert.x, this.lastAlert.y);
        return true;
      default:
        return false;
    }
  }

  _recall(n) {
    const units = this.selection.recallGroup(n);
    if (!units.length) return;
    const doubleTap = this._lastRecall.n === n && this._time - this._lastRecall.t < GROUP_DOUBLE_TAP;
    this._lastRecall = { n, t: this._time };
    if (doubleTap) {
      const cx = units.reduce((s, u) => s + u.x, 0) / units.length;
      const cy = units.reduce((s, u) => s + u.y, 0) / units.length;
      this.camera.centerOnTile(cx, cy);
    } else this.audio.uiSelect();
  }

  centerOnBase() {
    const c = this.world.baseCenter(this.player);
    if (c) this.camera.centerOnTile(c.x, c.y);
  }

  /** Remember the position of the latest alert (Space jumps there). */
  noteAlert(x, y) {
    this.lastAlert = { x, y };
  }

  /** Box-selection rectangle while dragging. */
  drawOverlay(ctx, palette) {
    const d = this.drag;
    if (!d || !d.active) return;
    const x = Math.round(Math.min(d.x0, d.x1)), y = Math.round(Math.min(d.y0, d.y1));
    const w = Math.round(Math.abs(d.x1 - d.x0)), h = Math.round(Math.abs(d.y1 - d.y0));
    ctx.fillStyle = 'rgba(110,226,106,0.08)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = palette.green;
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h, w + 1, 1);
    ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w, y, 1, h);
  }
}
