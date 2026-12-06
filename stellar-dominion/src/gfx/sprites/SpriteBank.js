// Lazily generated, cached sprites keyed by (kind, type, colour, facing, frame…).

import { TILE } from '../../data/constants.js';
import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { renderVoxel, indexAngle } from './voxel.js';
import { RAMPS } from '../palette.js';
import { vehicleMaterials } from './materials.js';
import { VEHICLE_MODELS, HEAD_MODELS } from './vehicleModels.js';
import { soldierModel } from './infantryModels.js';
import { buildingMaterials, paintBuilding, paintWall } from './buildingPainters.js';
import {
  crystalSprite, springSprite, projectileSprite, explosionFrames, smokeSprite, scorchSprite,
  beastHeadSprite, beastSegmentSprite, beastMoundSprite,
} from './fxSprites.js';

export const VEHICLE_FACINGS = 16;
export const INFANTRY_FACINGS = 8;

export class SpriteBank {
  constructor() {
    this._cache = new Map();
    this._ramps = new Map();
  }

  /** Register a named colour ramp usable by smoke(): e.g. biome dust. */
  registerRamp(name, ramp) {
    this._ramps.set(name, ramp);
  }

  _get(key, make) {
    let s = this._cache.get(key);
    if (!s) {
      s = make();
      this._cache.set(key, s);
    }
    return s;
  }

  /** Vehicle hull. variant: harvester cargo level 0..3; frame: track/engine animation 0..1. */
  vehicle(type, team, facing, frame = 0, variant = 0, crystal = 'cyan') {
    return this._get(`v|${type}|${team}|${facing}|${frame}|${variant}|${crystal}`, () => {
      const def = VEHICLE_MODELS[type] || VEHICLE_MODELS.tank;
      const model = def.hull(variant);
      const mats = vehicleMaterials(team, crystal, { glowLevel: frame ? 5 : 3 });
      const air = UNITS[type]?.move === 'air';
      return renderVoxel(model, indexAngle(facing, VEHICLE_FACINGS), mats, { k: 0.6, frame, shadow: !air });
    });
  }

  /** Ground shadow for an aircraft (drawn separately, offset by altitude). */
  airShadow(type, facing) {
    return this._get(`as|${type}|${facing}`, () => {
      const def = VEHICLE_MODELS[type] || VEHICLE_MODELS.gunship;
      return renderVoxel(def.hull(0), indexAngle(facing, VEHICLE_FACINGS), vehicleMaterials('blue'), { k: 0.6, shadowOnly: true });
    });
  }

  hasTurret(type) {
    return !!(VEHICLE_MODELS[type] && VEHICLE_MODELS[type].turret);
  }

  /** Pixel height of the turret pivot above the ground (screen offset). */
  turretLift(type) {
    const def = VEHICLE_MODELS[type];
    return def && def.hullHeight ? Math.round(def.hullHeight * 0.6) : 0;
  }

  turret(type, team, facing) {
    return this._get(`t|${type}|${team}|${facing}`, () => {
      const def = VEHICLE_MODELS[type];
      return renderVoxel(def.turret(), indexAngle(facing, VEHICLE_FACINGS), vehicleMaterials(team), { k: 0.6, shadow: true, shadowOffset: 1 });
    });
  }

  /** Infantry soldier. frame 0..3 walk, 4 fire, 5 idle. */
  infantry(type, team, dir, frame) {
    return this._get(`i|${type}|${team}|${dir}|${frame}`, () => {
      const model = soldierModel(type, frame);
      return renderVoxel(model, indexAngle(dir, INFANTRY_FACINGS), vehicleMaterials(team), { k: 1, shadow: true, shadowOffset: 1 });
    });
  }

  /** Structure sprite. Anchor = footprint top-left. meta: { lights, anchors }. */
  building(type, team, { damaged = false, powered = true, crystal = 'cyan' } = {}) {
    return this._get(`b|${type}|${team}|${damaged ? 1 : 0}|${powered ? 1 : 0}|${crystal}`, () => {
      const def = BUILDINGS[type] || BUILDINGS.power;
      const r = paintBuilding(type, def.size[0], def.size[1], TILE);
      if (!r) return null;
      return r.finalize(buildingMaterials(team, crystal), { damage: damaged, unpowered: !powered, seed: type.length * 13 });
    });
  }

  /** Rotating building parts: 'turret' | 'rturret' | 'radar' | 'citadel'. */
  head(type, team, facing) {
    return this._get(`h|${type}|${team}|${facing}`, () => {
      const make = HEAD_MODELS[type];
      return renderVoxel(make(), indexAngle(facing, VEHICLE_FACINGS), vehicleMaterials(team), { k: 1, shadow: true, shadowOffset: 2 });
    });
  }

  /** Wall segment; mask bits: 1=N, 2=E, 4=S, 8=W. */
  wall(team, mask, damaged = false) {
    return this._get(`w|${team}|${mask}|${damaged ? 1 : 0}`, () => paintWall(mask, TILE).finalize(buildingMaterials(team), { damage: damaged, seed: 5 }));
  }

  crystal(key, level, variant) {
    return this._get(`c|${key}|${level}|${variant}`, () => crystalSprite(key, level, variant));
  }

  spring(key) {
    return this._get(`s|${key}`, () => springSprite(key));
  }

  projectile(type, facing) {
    return this._get(`p|${type}|${facing}`, () => projectileSprite(type, facing));
  }

  explosion(size) {
    return this._get(`e|${size}`, () => explosionFrames(size));
  }

  smoke(radius, tone = 'smoke') {
    return this._get(`sm|${radius}|${tone}`, () => smokeSprite(radius, this._ramps.get(tone) || RAMPS[tone] || RAMPS.smoke));
  }

  scorch(radius, seed = 0) {
    return this._get(`sc|${radius}|${seed % 4}`, () => scorchSprite(radius, seed % 4));
  }

  beastHead(frame) {
    return this._get(`bh|${frame}`, () => beastHeadSprite(frame));
  }

  beastSegment(radius) {
    return this._get(`bs|${radius}`, () => beastSegmentSprite(radius));
  }

  beastMound(frame) {
    return this._get(`bm|${frame}`, () => beastMoundSprite(frame));
  }
}
