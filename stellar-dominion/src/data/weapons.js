// Weapons, warheads and armour. Ranges in tiles, cooldowns in seconds,
// projectile speeds in tiles/second (0 = instant hit, drawn as a tracer).

export const Armor = Object.freeze({ INF: 'inf', LIGHT: 'light', HEAVY: 'heavy', BUILDING: 'building', AIR: 'air' });

/** Damage multiplier: WARHEAD_VS_ARMOR[warhead][armor]. 0 = cannot damage / cannot target. */
export const WARHEAD_VS_ARMOR = Object.freeze({
  bullet: { inf: 1.0,  light: 0.6, heavy: 0.25, building: 0.25, air: 0.5 },
  ap:     { inf: 0.35, light: 1.0, heavy: 0.9,  building: 0.8,  air: 0 },
  he:     { inf: 1.0,  light: 0.8, heavy: 0.6,  building: 1.0,  air: 0 },
  rocket: { inf: 0.4,  light: 1.0, heavy: 1.0,  building: 0.7,  air: 1.0 },
  plasma: { inf: 1.0,  light: 1.0, heavy: 0.8,  building: 0.6,  air: 0.8 },
});

/**
 * projectile: 'bullet' (instant tracer) | 'shell' (fast, flat) | 'rocket' (homing, smoke trail)
 *             | 'missile' (ballistic arc, artillery) | 'plasma' (glowing bolt)
 * burst: shots per volley (fired ~0.12s apart), splash: radius in tiles, inaccuracy: tiles.
 * tracer (optional, bullets): colour of the drawn tracer line.
 */
export const WEAPONS = Object.freeze({
  rifle:        { damage: 9,  range: 3.2, minRange: 0,   cooldown: 0.6, projectile: 'bullet',  speed: 0,  warhead: 'bullet', burst: 1, splash: 0,   inaccuracy: 0,   ground: true, air: true,  sound: 'rifle', tracer: '#ffe070' },
  mg:           { damage: 7,  range: 3.6, minRange: 0,   cooldown: 0.25, projectile: 'bullet', speed: 0,  warhead: 'bullet', burst: 1, splash: 0,   inaccuracy: 0,   ground: true, air: true,  sound: 'mg', tracer: '#fff0a0' },
  rocketLauncher:{ damage: 38, range: 4.6, minRange: 0,  cooldown: 2.2, projectile: 'rocket',  speed: 7,  warhead: 'rocket', burst: 1, splash: 0.3, inaccuracy: 0,   ground: true, air: true,  sound: 'rocket' },
  cannon:       { damage: 40, range: 4.2, minRange: 0,   cooldown: 1.5, projectile: 'shell',   speed: 14, warhead: 'ap',     burst: 1, splash: 0.25, inaccuracy: 0,  ground: true, air: false, sound: 'cannon' },
  heavyCannon:  { damage: 44, range: 4.6, minRange: 0,   cooldown: 1.8, projectile: 'shell',   speed: 14, warhead: 'ap',     burst: 2, splash: 0.35, inaccuracy: 0,  ground: true, air: false, sound: 'heavyCannon' },
  artillery:    { damage: 75, range: 8.5, minRange: 2.5, cooldown: 4.2, projectile: 'missile', speed: 6,  warhead: 'he',     burst: 2, splash: 1.1, inaccuracy: 0.7, ground: true, air: false, sound: 'missile' },
  turretCannon: { damage: 36, range: 5.2, minRange: 0,   cooldown: 1.3, projectile: 'shell',   speed: 15, warhead: 'ap',     burst: 1, splash: 0.25, inaccuracy: 0,  ground: true, air: false, sound: 'cannon' },
  turretRocket: { damage: 42, range: 6.5, minRange: 0,   cooldown: 2.4, projectile: 'rocket',  speed: 8,  warhead: 'rocket', burst: 2, splash: 0.3, inaccuracy: 0,   ground: true, air: true,  sound: 'rocket' },
  gunshipRocket:{ damage: 22, range: 4.2, minRange: 0,   cooldown: 1.7, projectile: 'rocket',  speed: 9,  warhead: 'rocket', burst: 2, splash: 0.3, inaccuracy: 0,   ground: true, air: false, sound: 'rocket' },
  citadelPlasma:{ damage: 85, range: 7.0, minRange: 0,   cooldown: 2.6, projectile: 'plasma',  speed: 10, warhead: 'plasma', burst: 1, splash: 0.8, inaccuracy: 0,   ground: true, air: true,  sound: 'plasma' },
});
