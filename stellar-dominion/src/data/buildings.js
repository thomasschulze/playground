// Structure definitions. size in tiles [w, h]. power: + produces, - consumes.
// storage: credit capacity added. produces: production category this structure serves.
// exit/dock: tile offset relative to the top-left of the footprint (outside the footprint).
// prereq: structure types the owner must possess (complete). buildable=false → not on the sidebar.
// hq: headquarters – counts as the base centre like a construction yard.

export const BUILDINGS = Object.freeze({
  cyard: {
    name: 'Bauhof', size: [3, 3], cost: 2500, buildTime: 0, hp: 1600, power: 20, sight: 5,
    storage: 1000, produces: 'structure', prereq: [], buildable: false,
    desc: 'Herzstück der Basis. Errichtet alle Gebäude.',
  },
  power: {
    name: 'Fusionskraftwerk', size: [2, 2], cost: 300, buildTime: 10, hp: 500, power: 100, sight: 3,
    prereq: [], buildable: true, desc: 'Versorgt die Basis mit Energie.',
  },
  refinery: {
    name: 'Raffinerie', size: [3, 2], cost: 1600, buildTime: 20, hp: 900, power: -30, sight: 4,
    storage: 2000, dock: [1, 2], freeUnit: 'harvester', prereq: ['power'], buildable: true,
    desc: 'Verarbeitet Xenit zu Credits. Liefert ein Erntefahrzeug mit.',
  },
  barracks: {
    name: 'Kaserne', size: [2, 2], cost: 400, buildTime: 12, hp: 600, power: -20, sight: 4,
    produces: 'infantry', exit: [0, 2], prereq: ['power'], buildable: true,
    desc: 'Bildet Infanterie aus.',
  },
  factory: {
    name: 'Fahrzeugwerk', size: [3, 2], cost: 1400, buildTime: 22, hp: 1000, power: -40, sight: 4,
    produces: 'vehicle', exit: [1, 2], prereq: ['refinery'], buildable: true,
    desc: 'Produziert Bodenfahrzeuge.',
  },
  radar: {
    name: 'Radarstation', size: [2, 2], cost: 800, buildTime: 15, hp: 600, power: -40, sight: 8,
    special: 'radar', prereq: ['power'], buildable: true,
    desc: 'Aktiviert die Übersichtskarte. Benötigt Energie.',
  },
  silo: {
    name: 'Kristallsilo', size: [1, 1], cost: 150, buildTime: 5, hp: 300, power: -5, sight: 2,
    storage: 1500, prereq: ['refinery'], buildable: true,
    desc: 'Lagert zusätzliche Credits.',
  },
  turret: {
    name: 'Geschützturm', size: [1, 1], cost: 500, buildTime: 10, hp: 700, power: -15, sight: 6,
    weapon: 'turretCannon', turret: true, prereq: ['barracks'], buildable: true,
    desc: 'Verteidigungsturm mit Schnellfeuerkanone gegen Bodenziele.',
  },
  rturret: {
    name: 'Raketenturm', size: [1, 1], cost: 900, buildTime: 14, hp: 600, power: -25, sight: 7,
    weapon: 'turretRocket', turret: true, prereq: ['radar'], buildable: true,
    desc: 'Raketenstellung gegen Boden- und Luftziele.',
  },
  wall: {
    name: 'Panzermauer', size: [1, 1], cost: 40, buildTime: 2, hp: 500, power: 0, sight: 1,
    wall: true, prereq: ['barracks'], buildable: true,
    desc: 'Blockiert feindliche Bodentruppen.',
  },
  techcenter: {
    name: 'Forschungszentrum', size: [2, 2], cost: 1500, buildTime: 25, hp: 700, power: -60, sight: 4,
    prereq: ['factory', 'radar'], buildable: true,
    desc: 'Schaltet Titan-Panzer und fortschrittliche Technik frei.',
  },
  hangar: {
    name: 'Flugfeld', size: [2, 2], cost: 1100, buildTime: 18, hp: 700, power: -40, sight: 4,
    produces: 'air', exit: [0, 0], prereq: ['radar'], buildable: true,
    desc: 'Startplattform für Libelle-Kampfgleiter.',
  },
  repairpad: {
    name: 'Reparaturplattform', size: [2, 2], cost: 700, buildTime: 12, hp: 600, power: -20, sight: 3,
    walkable: true, special: 'repair', prereq: ['factory'], buildable: true,
    desc: 'Repariert Fahrzeuge auf der Plattform gegen Credits.',
  },

  // ---- mission-only ----
  citadel: {
    name: 'Kommandozitadelle', size: [3, 3], cost: 5000, buildTime: 0, hp: 4000, power: 50, sight: 8,
    weapon: 'citadelPlasma', turret: true, storage: 3000, hq: true, prereq: [], buildable: false,
    desc: 'Hauptquartier des Vorg-Imperiums.',
  },
});

/** Production categories → which structure type produces them. */
export const PRODUCTION_CATEGORIES = Object.freeze({
  structure: 'cyard',
  infantry: 'barracks',
  vehicle: 'factory',
  air: 'hangar',
});
