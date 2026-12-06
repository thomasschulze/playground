// Debriefing rating (1–3 stars) and summary numbers from the simulation statistics.

/**
 * @param {{unitsBuilt:number, unitsLost:number, unitsKilled:number, buildingsLost:number, buildingsKilled:number, harvested:number}} stats
 * @param {boolean} won
 * @returns {number} 0 (defeat) … 3
 */
export function rateMission(stats, won) {
  if (!won) return 0;
  let stars = 1;
  const kills = stats.unitsKilled + stats.buildingsKilled;
  const losses = stats.unitsLost + stats.buildingsLost;
  if (losses <= Math.max(3, stats.unitsBuilt * 0.5)) stars++;
  if (kills >= Math.max(4, losses * 2)) stars++;
  return stars;
}

/** Rank title for a rating. */
export function rankTitle(stars) {
  return ['Gescheitert', 'Bestanden', 'Ausgezeichnet', 'Legendär'][stars] || '';
}
