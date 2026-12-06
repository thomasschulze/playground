// Global constants shared by every layer. Pure data – no logic, no DOM.

/** Pixel size of one map tile (rendering only – the simulation works in tile units). */
export const TILE = 24;

/** Internal (unscaled) screen resolution. Scaled up with nearest-neighbour. */
export const SCREEN_W = 640;
export const SCREEN_H = 360;

/** Fixed simulation step. The simulation always advances in steps of 1/TICKS_PER_SECOND. */
export const TICKS_PER_SECOND = 60;
export const TICK_DT = 1 / TICKS_PER_SECOND;

/** Owner id used for neutral entities (planet beasts). */
export const NEUTRAL = -1;

/** Number of discrete facings rendered for vehicles / turrets. The simulation uses radians. */
export const VEHICLE_FACINGS = 16;
/** Number of discrete facings rendered for infantry. */
export const INFANTRY_FACINGS = 8;

/** Fraction of the build cost refunded when selling a structure. */
export const SELL_REFUND = 0.5;

/** Units with altitude z are drawn (and picked) z * ALTITUDE_DRAW_FACTOR tiles higher. */
export const ALTITUDE_DRAW_FACTOR = 0.5;
