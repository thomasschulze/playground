// Factions and team colours. The graphics layer maps colour keys to palette ramps.

export const TEAM_COLORS = Object.freeze(['blue', 'red', 'orange', 'purple', 'green', 'yellow']);

export const FACTIONS = Object.freeze({
  alliance: { name: 'Terranische Allianz', short: 'Allianz', color: 'blue' },
  vorg:     { name: 'Vorg-Imperium',       short: 'Vorg',    color: 'red' },
  raiders:  { name: 'Kael-Plünderer',      short: 'Kael',    color: 'orange' },
  swarm:    { name: 'Xyr-Kollektiv',       short: 'Xyr',     color: 'purple' },
});
