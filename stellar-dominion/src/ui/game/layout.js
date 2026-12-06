// Screen layout of the in-game HUD (C&C1 style: map viewport left, sidebar right).
import { SCREEN_H } from '../../data/constants.js';

export const VIEW_W = 496;
export const VIEW_H = SCREEN_H;
export const SIDEBAR_X = 496;
export const SIDEBAR_W = 144;

export const SIDEBAR = Object.freeze({
  header: { x: SIDEBAR_X, y: 0, w: SIDEBAR_W, h: 18 },
  radar: { x: SIDEBAR_X + 4, y: 21, w: 136, h: 112 },
  buttons: { y: 137, h: 14 },
  power: { x: SIDEBAR_X + 3, y: 156, w: 6, h: 186 },
  grid: { x: SIDEBAR_X + 11, y: 156, colW: 64, gap: 2, rowH: 41, rows: 4 },
  scroll: { y: 322, h: 14 },
  footer: { y: 340, h: 20 },
});

/** Pixels from the viewport edge that trigger edge scrolling. */
export const EDGE_SCROLL_MARGIN = 4;
