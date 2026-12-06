// Viewport camera over the world. Works in world pixels (tile * TILE) and converts
// between screen, world-pixel and tile coordinates.

import { TILE } from '../../data/constants.js';

export class Camera {
  /**
   * @param {number} mapW tiles
   * @param {number} mapH tiles
   * @param {number} viewW viewport width in screen pixels
   * @param {number} viewH viewport height in screen pixels
   */
  constructor(mapW, mapH, viewW, viewH) {
    this.worldW = mapW * TILE;
    this.worldH = mapH * TILE;
    this.w = viewW;
    this.h = viewH;
    this.x = 0;
    this.y = 0;
  }

  /**
   * Camera rectangle in world PIXELS (as expected by the world renderer and minimap).
   * @returns {import('../../data/readModel.js').ScreenRect}
   */
  get viewPixels() {
    return { x: Math.round(this.x), y: Math.round(this.y), w: this.w, h: this.h };
  }

  /**
   * Same rectangle in TILE units (for the sound director and sim queries).
   * @returns {import('../../data/readModel.js').TileRect}
   */
  get viewTiles() {
    return { x: this.x / TILE, y: this.y / TILE, w: this.w / TILE, h: this.h / TILE };
  }

  scrollBy(dx, dy) {
    this.x += dx;
    this.y += dy;
    this._clamp();
  }

  /** Centre on a point in (float) tile coordinates. */
  centerOnTile(x, y) {
    this.x = x * TILE - this.w / 2;
    this.y = y * TILE - this.h / 2;
    this._clamp();
  }

  /** Screen point inside the viewport → tile coordinates (float). */
  screenToTile(sx, sy) {
    return { x: (sx + Math.round(this.x)) / TILE, y: (sy + Math.round(this.y)) / TILE };
  }

  /** (Float) tile coordinates → screen point. */
  tileToScreen(x, y) {
    return { x: x * TILE - Math.round(this.x), y: y * TILE - Math.round(this.y) };
  }

  /** Whether a screen point lies inside the viewport. */
  containsScreen(sx, sy) {
    return sx >= 0 && sy >= 0 && sx < this.w && sy < this.h;
  }

  _clamp() {
    this.x = Math.max(0, Math.min(this.worldW - this.w, this.x));
    this.y = Math.max(0, Math.min(this.worldH - this.h, this.y));
  }
}
