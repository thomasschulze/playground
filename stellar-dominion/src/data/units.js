// Unit definitions. speed in tiles/second, buildTime in seconds, sight in tiles.
// prereq: structure types the owner must possess (complete) to build this unit.
// producedBy: structure type that produces it (null = cannot be produced).
// Missions additionally restrict what is buildable through their tech list.
// scripted: driven by its own system (beast, dropship) – never selectable or commandable.
// untargetable: weapons can never engage it.

export const UNITS = Object.freeze({
  infantry: {
    name: 'Infanterietrupp', short: 'Infanterie', cost: 120, buildTime: 6, hp: 150, speed: 0.9,
    armor: 'inf', sight: 4, weapon: 'rifle', move: 'foot', squad: 3, turret: false,
    producedBy: 'barracks', prereq: ['barracks'],
    desc: 'Drei Soldaten mit Impulsgewehren. Billig, stark gegen Infanterie.',
  },
  rocketeer: {
    name: 'Raketentrupp', short: 'Raketen', cost: 300, buildTime: 9, hp: 120, speed: 0.8,
    armor: 'inf', sight: 4, weapon: 'rocketLauncher', move: 'foot', squad: 2, turret: false,
    producedBy: 'barracks', prereq: ['barracks'],
    desc: 'Zwei Soldaten mit Lenkraketen. Effektiv gegen Fahrzeuge und Flieger.',
  },
  engineer: {
    name: 'Techniker', short: 'Techniker', cost: 500, buildTime: 10, hp: 60, speed: 0.85,
    armor: 'inf', sight: 3, weapon: null, move: 'foot', squad: 1, turret: false,
    producedBy: 'barracks', prereq: ['barracks'], special: 'capture',
    desc: 'Erobert beschädigte feindliche Gebäude. Unbeschädigte Gebäude werden sabotiert.',
  },
  scout: {
    name: 'Späher-Buggy', short: 'Späher', cost: 350, buildTime: 7, hp: 160, speed: 2.6,
    armor: 'light', sight: 6, weapon: 'mg', move: 'wheel', squad: 1, turret: false,
    producedBy: 'factory', prereq: ['factory'],
    desc: 'Schnelles Aufklärungsfahrzeug mit Maschinengewehr.',
  },
  tank: {
    name: 'Kampfpanzer', short: 'Panzer', cost: 800, buildTime: 14, hp: 420, speed: 1.4,
    armor: 'heavy', sight: 5, weapon: 'cannon', move: 'track', squad: 1, turret: true,
    producedBy: 'factory', prereq: ['factory'],
    desc: 'Standard-Kampfpanzer mit drehbarem Geschützturm.',
  },
  artillery: {
    name: 'Raketenwerfer', short: 'Werfer', cost: 1000, buildTime: 16, hp: 220, speed: 1.1,
    armor: 'light', sight: 6, weapon: 'artillery', move: 'track', squad: 1, turret: false,
    producedBy: 'factory', prereq: ['factory', 'radar'],
    desc: 'Weitreichende Artillerie. Wehrlos auf kurze Distanz.',
  },
  heavytank: {
    name: 'Titan-Panzer', short: 'Titan', cost: 1600, buildTime: 22, hp: 900, speed: 0.9,
    armor: 'heavy', sight: 5, weapon: 'heavyCannon', move: 'track', squad: 1, turret: true,
    producedBy: 'factory', prereq: ['factory', 'techcenter'],
    desc: 'Schwerer Doppelrohr-Panzer. Langsam, aber nahezu unaufhaltsam.',
  },
  harvester: {
    name: 'Erntefahrzeug', short: 'Ernter', cost: 1100, buildTime: 16, hp: 600, speed: 1.1,
    armor: 'heavy', sight: 3, weapon: null, move: 'track', squad: 1, turret: false,
    producedBy: 'factory', prereq: ['factory', 'refinery'], special: 'harvest',
    capacity: 700, harvestRate: 28, unloadRate: 140,
    desc: 'Sammelt Xenit-Kristalle und liefert sie an die Raffinerie.',
  },
  mcv: {
    name: 'Mobile Basis', short: 'MBF', cost: 2500, buildTime: 25, hp: 800, speed: 0.8,
    armor: 'heavy', sight: 4, weapon: null, move: 'track', squad: 1, turret: false,
    producedBy: 'factory', prereq: ['factory', 'radar'], special: 'deploy', deploysTo: 'cyard',
    desc: 'Entfaltet sich zu einem Bauhof.',
  },
  gunship: {
    name: 'Libelle', short: 'Libelle', cost: 1200, buildTime: 18, hp: 260, speed: 2.4,
    armor: 'air', sight: 6, weapon: 'gunshipRocket', move: 'air', squad: 1, turret: false,
    producedBy: 'hangar', prereq: ['hangar'],
    desc: 'Kampfgleiter mit Raketen. Nur von Raketen und Flak zu treffen.',
  },

  // ---- not producible ----
  beast: {
    name: 'Tiefenwurm', short: 'Wurm', cost: 0, buildTime: 0, hp: 2500, speed: 1.6,
    armor: 'heavy', sight: 6, weapon: null, move: 'beast', squad: 1, turret: false,
    producedBy: null, prereq: [], special: 'beast', scripted: true,
    desc: 'Riesige Kreatur, die unter der Oberfläche jagt und Bodeneinheiten verschlingt.',
  },
  dropship: {
    name: 'Landungsschiff', short: 'Lander', cost: 0, buildTime: 0, hp: 9999, speed: 3.0,
    armor: 'air', sight: 5, weapon: null, move: 'air', squad: 1, turret: false,
    producedBy: null, prereq: [], special: 'dropship', scripted: true, untargetable: true,
    desc: 'Bringt Truppen aus dem Orbit auf die Oberfläche.',
  },
});
