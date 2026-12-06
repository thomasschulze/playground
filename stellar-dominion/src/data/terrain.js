// Terrain types (one per map tile). Resources (crystals) are NOT a terrain type:
// they are an overlay amount stored in map.resource[] on GROUND / ROUGH tiles.

export const Terrain = Object.freeze({
  GROUND: 0,   // open ground: sand / snow / moss / ash / regolith
  ROUGH: 1,    // dunes / snow drifts / scrub – slower
  ROCK: 2,     // hard rock plateau – buildable, beasts cannot travel here
  MOUNTAIN: 3, // high cliffs – only infantry can climb (slowly)
  LIQUID: 4,   // water / lava / acid / chasm – impassable for ground units
  FOREST: 5,   // jungle / fungus / ice spikes – infantry only
});

/** Movement classes. 'air' ignores terrain completely. */
export const MoveClass = Object.freeze({ FOOT: 'foot', WHEEL: 'wheel', TRACK: 'track', AIR: 'air' });

/**
 * Per terrain: speed multiplier per movement class (0 = impassable),
 * whether structures may be placed, whether resources may lie on it,
 * whether planet beasts can travel through it.
 */
export const TERRAIN_INFO = Object.freeze([
  { id: 0, key: 'ground',   buildable: true,  resource: true,  beast: true,  speed: { foot: 1.0, wheel: 1.0, track: 1.0 } },
  { id: 1, key: 'rough',    buildable: false, resource: true,  beast: true,  speed: { foot: 0.85, wheel: 0.6, track: 0.75 } },
  { id: 2, key: 'rock',     buildable: true,  resource: false, beast: false, speed: { foot: 1.0, wheel: 1.1, track: 1.0 } },
  { id: 3, key: 'mountain', buildable: false, resource: false, beast: false, speed: { foot: 0.45, wheel: 0, track: 0 } },
  { id: 4, key: 'liquid',   buildable: false, resource: false, beast: false, speed: { foot: 0, wheel: 0, track: 0 } },
  { id: 5, key: 'forest',   buildable: false, resource: false, beast: false, speed: { foot: 0.7, wheel: 0, track: 0 } },
]);

/** Maximum resource amount on one tile (credits). */
export const RESOURCE_MAX = 1000;
