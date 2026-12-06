// Per-type visual rules for units and structures, in one place.
// Everything not listed falls back to defaults derived from the unit's data definition,
// so a new unit type only needs an entry here if it looks special.
import { UNITS } from '../../data/units.js';

/**
 * @typedef {object} UnitVisual
 * @property {'vehicle'|'infantry'|'beast'} drawer  which painter draws the ground sprite
 * @property {boolean} flying       always drawn in the air layer (with a ground shadow)
 * @property {number}  barrel       muzzle distance (px) from the turret pivot / hull centre
 * @property {{w:number,h:number,top:number}} box  selection-bracket box (px)
 * @property {boolean} trailDust    kicks up dust while moving
 * @property {boolean} damageSmoke  smokes when badly damaged
 * @property {boolean} cargoGauge   shows the harvester fill gauge when selected
 * @property {boolean} thrusters    engine flames + downwash dust while airborne (dropship)
 * @property {boolean} burrowDust   dust trail while moving submerged (beast)
 * @property {boolean} miningDust   dust and sparkles while harvesting
 */

const BOX_SMALL = { w: 20, h: 18, top: 12 };
const BOX_LARGE = { w: 24, h: 22, top: 14 };

/** Explicit per-type overrides on top of the data-derived defaults. */
const OVERRIDES = {
  scout: { barrel: 7 },
  tank: { barrel: 11 },
  heavytank: { barrel: 12, box: BOX_LARGE },
  artillery: { barrel: 4 },
  harvester: { box: BOX_LARGE, cargoGauge: true, miningDust: true },
  mcv: { box: BOX_LARGE },
  gunship: { barrel: 9 },
  beast: { drawer: 'beast', box: { w: 26, h: 26, top: 14 }, trailDust: false, damageSmoke: false, burrowDust: true },
  dropship: { box: { w: 44, h: 36, top: 22 }, damageSmoke: false, thrusters: true },
};

function derive(type) {
  const def = UNITS[type] || {};
  const foot = def.move === 'foot';
  const air = def.move === 'air';
  return {
    drawer: foot ? 'infantry' : 'vehicle',
    flying: air,
    barrel: 8,
    box: foot ? { w: 16, h: 14, top: 12 } : BOX_SMALL,
    trailDust: !foot && !air,
    damageSmoke: !foot,
    cargoGauge: false,
    thrusters: false,
    burrowDust: false,
    miningDust: false,
    ...(OVERRIDES[type] || {}),
  };
}

/** @type {Readonly<Record<string, UnitVisual>>} */
export const UNIT_VISUALS = Object.freeze(Object.fromEntries(Object.keys(UNITS).map((t) => [t, Object.freeze(derive(t))])));

const FALLBACK = Object.freeze(derive(''));

/** Visual rules for a unit type (defaults for unknown types). */
export function unitVisual(type) {
  return UNIT_VISUALS[type] || FALLBACK;
}

/**
 * @typedef {object} StructureVisual
 * @property {number} barrel         muzzle distance (px) from the rotating head's pivot
 * @property {string|null} glow      colour of the pulsing core light at the sprite's glow anchor
 * @property {'smoke'|'concrete'|null} chimney particle tone of the smoke anchors (null: none)
 * @property {boolean} smokeOnlyWhileProducing chimney smokes only while the structure produces
 */

const STRUCTURE_DEFAULT = Object.freeze({ barrel: 9, glow: null, chimney: 'smoke', smokeOnlyWhileProducing: false });

/** Per-structure overrides (only types that look special). */
const STRUCTURE_OVERRIDES = {
  turret: { barrel: 10 },
  rturret: { barrel: 7 },
  citadel: { barrel: 10 },
  power: { glow: '#b4f6fc', chimney: 'concrete' },
  factory: { smokeOnlyWhileProducing: true },
};

const STRUCTURE_VISUALS = new Map();

/**
 * Visual rules for a structure type (defaults for types without overrides).
 * @param {string} type key of BUILDINGS
 * @returns {StructureVisual}
 */
export function structureVisual(type) {
  let v = STRUCTURE_VISUALS.get(type);
  if (!v) STRUCTURE_VISUALS.set(type, (v = Object.freeze({ ...STRUCTURE_DEFAULT, ...(STRUCTURE_OVERRIDES[type] || {}) })));
  return v;
}
