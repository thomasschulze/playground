// Public entry of the graphics layer (CONTRACT §4).

import { PixelFont } from './font.js';
import { SpriteBank } from './sprites/SpriteBank.js';
import { TerrainRenderer } from './terrain/TerrainRenderer.js';
import { WorldRenderer } from './world/WorldRenderer.js';
import { renderIcon, ICON_W, ICON_H } from './icons.js';
import { renderPlanet, renderStarfield } from './planet.js';
import { UiPainter } from './ui.js';
import { UI_COLORS, TEAM_RAMPS, CRYSTAL_RAMPS, teamColor } from './palette.js';
import { createCanvas } from './core/canvas.js';
import { facingIndex } from './sprites/voxel.js';
import { VEHICLE_FACINGS, INFANTRY_FACINGS } from './sprites/SpriteBank.js';
import { unitVisual } from './world/unitVisuals.js';

export { ICON_W, ICON_H };
export { drawBrackets, drawHealthBar } from './world/WorldRenderer.js';

/**
 * A drawable pixel-art image: `draw(ctx, x, y)` blits it with its own anchor offset.
 * @typedef {{canvas:HTMLCanvasElement|OffscreenCanvas, ox:number, oy:number, draw(ctx:CanvasRenderingContext2D, x:number, y:number):void}} Sprite
 */

/**
 * Facade bundling font, world renderer factory, unit sprites, icons, planets and UI painter.
 * The sprite cache and terrain renderer are implementation details (private fields).
 */
export class Graphics {
  #sprites = new SpriteBank();
  #terrain = new TerrainRenderer();

  constructor() {
    this.font = new PixelFont();
    this.ui = new UiPainter(this.font);
    this.palette = { ...UI_COLORS, team: TEAM_RAMPS, crystal: CRYSTAL_RAMPS, teamColor };
    this._icons = new Map();
    this._planets = new Map();
  }

  /** Create a renderer for one world (prerenders its terrain). */
  createWorldRenderer(world) {
    return new WorldRenderer(world, { sprites: this.#sprites, terrainRenderer: this.#terrain, font: this.font });
  }

  /**
   * One unit sprite for menus and cut-scenes (in game the world renderer draws units).
   * @param {string} type    key of UNITS
   * @param {string} [color] team colour key ('blue', 'red', …)
   * @param {{facing?:number, frame?:number}} [opts]
   *        facing: heading in radians like the sim (0 = east, π/2 = south);
   *        frame: animation frame (vehicles/aircraft 0..2 engine, infantry 0..3 walk, 4 fire, 5 idle)
   * @returns {Sprite}
   */
  unitSprite(type, color = 'blue', { facing = Math.PI / 2, frame = 0 } = {}) {
    if (unitVisual(type).drawer === 'infantry') {
      return this.#sprites.infantry(type, color, facingIndex(facing, INFANTRY_FACINGS), frame);
    }
    return this.#sprites.vehicle(type, color, facingIndex(facing, VEHICLE_FACINGS), frame);
  }

  /** Explosion animation frames (size 1..4), for menu/preview effects. @returns {Sprite[]} */
  explosionFrames(size) {
    return this.#sprites.explosion(size);
  }

  /** 64×40 sidebar icon for a unit or structure type. Cached. */
  icon(item, color = 'blue') {
    const key = item + '|' + color;
    if (!this._icons.has(key)) this._icons.set(key, renderIcon(this.#sprites, item, color));
    return this._icons.get(key);
  }

  /**
   * Pixel-art planet canvas. rotation in radians. Frames are cached per (biome, size,
   * rotation step) so animating a slowly turning planet stays cheap.
   */
  planet(biome, size, rotation = 0, opts = {}) {
    const step = Math.round((rotation % (Math.PI * 2)) / (Math.PI * 2) * 96);
    const key = `${biome}|${size}|${step}|${opts.clouds}|${opts.seed}`;
    let c = this._planets.get(key);
    if (!c) {
      if (this._planets.size > 600) this._planets.clear();
      c = renderPlanet(biome, size, (step / 96) * Math.PI * 2, opts);
      this._planets.set(key, c);
    }
    return c;
  }

  starfield(w, h, seed = 1, tint) {
    return renderStarfield(w, h, seed, tint);
  }

  /** Blank pixel-art canvas (DOM canvas in the browser, OffscreenCanvas elsewhere). */
  createCanvas(w, h) {
    return createCanvas(w, h);
  }
}

export function createGraphics() {
  return new Graphics();
}
