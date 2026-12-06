/**
 * AI tuning per difficulty, scaled by mission aggression (0..1).
 * Times in seconds.
 */
const BASE = {
  easy:   { firstWave: 480, waveInterval: 280, waveSize: 3, waveGrowth: 1, maxWave: 8,  reserve: 450, harvestersPerRefinery: 1, maxHarvesters: 3, turrets: 2, maxArmy: 16, income: 0.8 },
  normal: { firstWave: 360, waveInterval: 200, waveSize: 4, waveGrowth: 2, maxWave: 12, reserve: 300, harvestersPerRefinery: 1.5, maxHarvesters: 4, turrets: 3, maxArmy: 24, income: 1.0 },
  hard:   { firstWave: 210, waveInterval: 140, waveSize: 6, waveGrowth: 3, maxWave: 20, reserve: 150, harvestersPerRefinery: 2, maxHarvesters: 5, turrets: 4, maxArmy: 34, income: 1.3 },
};

/**
 * @param {'easy'|'normal'|'hard'} difficulty
 * @param {number} aggression 0..1
 */
export function aiProfile(difficulty, aggression = 0.5) {
  const b = BASE[difficulty] || BASE.normal;
  const a = Math.max(0, Math.min(1, aggression));
  return {
    ...b,
    firstWave: b.firstWave * Math.max(0.75, 1.5 - a),
    waveInterval: b.waveInterval * (1.4 - 0.6 * a),
    waveSize: Math.max(2, Math.round(b.waveSize * (0.7 + 0.6 * a))),
    maxArmy: Math.round(b.maxArmy * (0.4 + 0.8 * a)),
  };
}

/** Desired structure counts, in build order. */
export const STRUCTURE_ORDER = [
  ['power', 1], ['refinery', 1], ['barracks', 1], ['power', 2], ['factory', 1], ['turret', 1],
  ['radar', 1], ['refinery', 2], ['power', 3], ['turret', 2], ['techcenter', 1], ['power', 4],
  ['rturret', 1], ['hangar', 1], ['repairpad', 1], ['turret', 3], ['power', 5], ['rturret', 2],
  ['turret', 4], ['power', 6], ['wall', 4], ['wall', 8],
];

/** Weighted unit mix for armies. */
export const UNIT_WEIGHTS = {
  infantry: 3, rocketeer: 2.2, scout: 1, tank: 4, artillery: 1.4, heavytank: 2.6, gunship: 1.4,
};
