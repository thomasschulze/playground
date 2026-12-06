// Im Browser: Sidebar-Icons, Cursor, Pixel-Font, Sternenfelder und Planeten-Referenzbilder aus dem echten gfx-Code.
import { createGraphics } from '/stellar-dominion-js/src/gfx/index.js';
import { renderPlanet } from '/stellar-dominion-js/src/gfx/planet.js';
import { UNITS } from '/stellar-dominion-js/src/data/units.js';
import { BUILDINGS } from '/stellar-dominion-js/src/data/buildings.js';
import { TEAM_RAMPS } from '/stellar-dominion-js/src/gfx/palette.js';
import { BIOME_PALETTES } from '/stellar-dominion-js/src/gfx/palette.js';
import { Sprite } from '/stellar-dominion-js/src/gfx/core/canvas.js';
import { packAtlas } from './atlas.js';

const TEAMS = Object.keys(TEAM_RAMPS);

export function bakeIcons() {
  const gfx = createGraphics();
  const out = [];
  const items = [...Object.keys(UNITS), ...Object.keys(BUILDINGS)];
  for (const item of items) for (const team of TEAMS) {
    let c;
    try { c = gfx.icon(item, team); } catch (e) { continue; }
    if (c) out.push({ key: `${item}/${team}`, sprite: new Sprite(c.canvas || c, 0, 0) });
  }
  return packAtlas(out);
}

const CURSORS = ['default', 'select', 'move', 'attack', 'enter', 'deploy', 'harvest', 'sell', 'repair', 'nope', 'place',
  'scroll-n', 'scroll-ne', 'scroll-e', 'scroll-se', 'scroll-s', 'scroll-sw', 'scroll-w', 'scroll-nw'];

export function bakeCursors() {
  const gfx = createGraphics();
  const out = [];
  for (const kind of CURSORS) for (const pulse of [0, 1]) {
    const c = document.createElement('canvas');
    c.width = 40; c.height = 40;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    gfx.ui.cursor(g, kind, 20, 20, pulse ? 0.2 : 0);
    out.push({ key: `${kind}/${pulse}`, sprite: new Sprite(c, 20, 20) });
  }
  return packAtlas(out);
}

export function bakeFont() {
  const gfx = createGraphics();
  const f = gfx.font;
  const atlas = f._atlas('#ffffff');
  const glyphs = {};
  for (const [ch, gl] of f.glyphs) glyphs[ch] = [gl.x, gl.w];
  return { png: atlas.toDataURL('image/png'), glyphs, cellH: atlas.height, lineHeight: f.lineHeight, spaceAdvance: f.measure(' ') + 1 };
}

const STARFIELDS = [[3, '#2a1a4e'], [5, '#22203e'], [11, '#173a5a'], [17, '#1a2a4a'], [21, '#20304a'], [31, '#1a2a40'], [41, '#1c3a5a'], [43, '#4a1418'], [51, '#183a6a']];

export function bakeStarfields() {
  const gfx = createGraphics();
  const out = {};
  for (const [seed, tint] of STARFIELDS) out[`${seed}`] = { tint, png: gfx.starfield(640, 360, seed, tint).toDataURL('image/png') };
  return out;
}

/** Referenzbilder für den Planeten-Shader-Test: je Biom, Größe 64, Rotation 0.7, Seed 13. */
export function bakePlanetRefs() {
  const out = {};
  for (const biome of Object.keys(BIOME_PALETTES)) out[biome] = renderPlanet(biome, 64, 0.7, { seed: 13 }).toDataURL('image/png');
  return out;
}
