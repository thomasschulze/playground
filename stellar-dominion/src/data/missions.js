// Campaign definitions. Pure data – interpreted by src/sim/setup/MissionSetup.js.
//
// Layout entries {type, x, y}: top-left offset of a structure relative to the start-zone centre.
// Corners: 'nw','n','ne','e','se','s','sw','w','c'. galaxy: normalised position on the star map.
// Objective types: eliminate | harvest {goal} | destroy {building} | survive {seconds}.
// Hint triggers: {time} | {has: structureType} | {unit: unitType} | {event: simEventType}; `after` chains hints.

import { EVENT } from './protocol.js';

const ALL_STRUCTURES = ['power', 'refinery', 'barracks', 'factory', 'radar', 'silo', 'turret', 'rturret', 'wall', 'techcenter', 'hangar', 'repairpad'];
const ALL_UNITS = ['infantry', 'rocketeer', 'engineer', 'scout', 'tank', 'artillery', 'heavytank', 'harvester', 'mcv', 'gunship'];

const OUTPOST = [
  { type: 'power', x: -3, y: -3 },
  { type: 'barracks', x: 0, y: -3 },
  { type: 'refinery', x: 0, y: 1 },
  { type: 'turret', x: 3, y: -1 },
  { type: 'turret', x: -3, y: 1 },
];

const BASE = [
  { type: 'cyard', x: -1, y: -1 },
  { type: 'power', x: -5, y: -5 },
  { type: 'power', x: -2, y: -5 },
  { type: 'refinery', x: 2, y: -4 },
  { type: 'barracks', x: -5, y: -1 },
  { type: 'factory', x: 2, y: 1 },
  { type: 'turret', x: 5, y: -1 },
  { type: 'turret', x: -1, y: 4 },
];

const BASE_ADVANCED = [
  ...BASE,
  { type: 'radar', x: -5, y: 3 },
  { type: 'power', x: 4, y: 4 },
];

const FORTRESS = [
  { type: 'citadel', x: -1, y: -1 },
  { type: 'cyard', x: 3, y: -7 },
  { type: 'power', x: -6, y: -6 },
  { type: 'power', x: -3, y: -7 },
  { type: 'power', x: -7, y: -3 },
  { type: 'power', x: 6, y: 6 },
  { type: 'refinery', x: -1, y: -6 },
  { type: 'refinery', x: 5, y: -2 },
  { type: 'barracks', x: -7, y: 0 },
  { type: 'factory', x: -4, y: 3 },
  { type: 'radar', x: 3, y: 3 },
  { type: 'techcenter', x: 6, y: 3 },
  { type: 'hangar', x: 0, y: 5 },
  { type: 'turret', x: -3, y: -1 },
  { type: 'turret', x: 3, y: 1 },
  { type: 'turret', x: 0, y: 3 },
  { type: 'rturret', x: -2, y: -3 },
  { type: 'rturret', x: 2, y: -3 },
  { type: 'turret', x: 8, y: 0 },
  { type: 'turret', x: 0, y: 8 },
  { type: 'rturret', x: 6, y: 8 },
];

const PLAYER_SIEGE_BASE = [
  { type: 'cyard', x: -1, y: -1 },
  { type: 'power', x: -5, y: -5 },
  { type: 'power', x: -2, y: -5 },
  { type: 'power', x: 4, y: 4 },
  { type: 'refinery', x: 2, y: -4 },
  { type: 'barracks', x: -5, y: -1 },
  { type: 'factory', x: 2, y: 1 },
  { type: 'radar', x: -5, y: 3 },
  { type: 'silo', x: 6, y: -3 },
  { type: 'turret', x: -3, y: -7 },
  { type: 'turret', x: 1, y: -7 },
  { type: 'rturret', x: -1, y: -7 },
  { type: 'turret', x: 6, y: -1 },
  { type: 'turret', x: -7, y: 1 },
];

const HINT_SILOS = { id: 'silos', trigger: { event: EVENT.SILOS_NEEDED }, text: 'Die Lager sind voll! Bauen Sie Kristallsilos, damit Ihre Erntefahrzeuge weiter entladen können.' };
const HINT_POWER = { id: 'lowpower', trigger: { event: EVENT.LOW_POWER }, kind: 'warning', text: 'Energie niedrig! Produktion und Verteidigung arbeiten langsamer. Bauen Sie ein weiteres Fusionskraftwerk.' };
const HINT_WORM = { id: 'worm', trigger: { event: EVENT.BEAST_SURFACED }, kind: 'warning', text: 'Achtung, Tiefenwurm! Er wird von fahrenden Einheiten angelockt. Auf Felsboden sind Ihre Truppen sicher.' };

export const MISSIONS = Object.freeze([
  {
    id: 1,
    planet: 'Korrath',
    title: 'Landung auf Korrath',
    biome: 'desert',
    mapSize: 44,
    seed: 1101,
    galaxy: { x: 0.14, y: 0.66 },
    startCredits: 3000,
    tech: ['power', 'refinery', 'barracks', 'factory', 'silo', 'turret', 'wall', 'infantry', 'rocketeer', 'scout', 'harvester'],
    playerStart: 'sw',
    startUnits: ['mcv', 'infantry', 'infantry', 'scout'],
    enemies: [
      {
        faction: 'raiders', color: 'orange', startCorner: 'ne', credits: 1200, aggression: 0.15,
        preBuilt: OUTPOST, units: ['infantry', 'infantry', 'infantry', 'scout'],
        tech: ['infantry', 'scout', 'harvester'],
      },
    ],
    beasts: 1,
    objectives: [{ type: 'eliminate', text: 'Vernichten Sie den Außenposten der Kael-Plünderer.' }],
    briefing: [
      'Kommandant, willkommen an der Front.',
      'Korrath ist eine ausgedörrte Wüstenwelt am Rand des Orion-Sektors – doch unter ihrem roten Sand schlummern reiche Xenit-Vorkommen.',
      'Kael-Plünderer haben im Nordosten einen Außenposten errichtet und überfallen unsere Prospektoren.',
      'Landen Sie mit der Mobilen Basis, errichten Sie einen Stützpunkt und vertreiben Sie die Plünderer.',
      'Und hüten Sie sich vor den Tiefenwürmern. Auf Felsboden sind Sie sicher.',
    ],
    hints: [
      { id: 'land', trigger: { time: 1 }, text: 'Das Landungsschiff setzt auf. Wählen Sie die Mobile Basis (MBF) aus und klicken Sie erneut auf sie, um den Bauhof zu entfalten.' },
      { id: 'cyard', after: 'land', trigger: { has: 'cyard' }, text: 'Bauhof errichtet! Wählen Sie in der Seitenleiste ein Fusionskraftwerk. Ist es fertig, klicken Sie darauf und platzieren Sie es neben Ihrer Basis.' },
      { id: 'power', after: 'cyard', trigger: { has: 'power' }, text: 'Energie fließt. Errichten Sie nun eine Raffinerie – sie liefert ein Erntefahrzeug, das Xenit-Kristalle sammelt.' },
      { id: 'refinery', after: 'power', trigger: { has: 'refinery' }, text: 'Das Erntefahrzeug arbeitet selbstständig. Bauen Sie eine Kaserne, um Infanterie auszubilden.' },
      { id: 'barracks', after: 'refinery', trigger: { has: 'barracks' }, text: 'Bilden Sie Truppen aus. Ziehen Sie einen Rahmen um Ihre Einheiten und klicken Sie auf einen Feind, um anzugreifen.' },
      { id: 'factory', after: 'barracks', trigger: { time: 200 }, text: 'Tipp: Ein Fahrzeugwerk baut schnelle Späher-Buggys. Geschütztürme sichern Ihre Basis gegen Überfälle.' },
      HINT_WORM, HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 2,
    planet: 'Glacion',
    title: 'Eisige Stille',
    biome: 'ice',
    mapSize: 56,
    seed: 2207,
    galaxy: { x: 0.27, y: 0.34 },
    startCredits: 3000,
    tech: ['power', 'refinery', 'barracks', 'factory', 'radar', 'silo', 'turret', 'wall', 'infantry', 'rocketeer', 'scout', 'tank', 'harvester'],
    playerStart: 'se',
    startUnits: ['mcv', 'tank', 'infantry', 'infantry'],
    enemies: [
      {
        faction: 'vorg', color: 'red', startCorner: 'nw', credits: 2500, aggression: 0.3,
        preBuilt: BASE, units: ['tank', 'infantry', 'infantry', 'rocketeer'],
        tech: ['power', 'refinery', 'barracks', 'factory', 'turret', 'radar', 'silo', 'wall', 'infantry', 'rocketeer', 'scout', 'tank', 'harvester'],
      },
    ],
    beasts: 0,
    objectives: [{ type: 'eliminate', text: 'Zerstören Sie die Vorposten-Basis des Vorg-Imperiums.' }],
    briefing: [
      'Kommandant, die Vorg sind zurück.',
      'Auf der Eiswelt Glacion hat das Imperium einen vorgeschobenen Stützpunkt errichtet, der unsere Nachschublinien bedroht.',
      'Die Temperaturen fallen nachts unter minus hundertvierzig Grad – Ihre Panzer werden die Kälte trotzdem aushalten.',
      'Die Radarstation ist nun freigegeben. Nutzen Sie sie, um den Feind im Schneesturm aufzuspüren, und vernichten Sie seine Basis.',
    ],
    hints: [
      { id: 'radar', trigger: { time: 30 }, text: 'Neu verfügbar: Radarstation und Kampfpanzer. Mit Radar sehen Sie die Übersichtskarte.' },
      { id: 'tank', trigger: { unit: 'tank' }, after: 'radar', text: 'Panzer sind stark gegen Fahrzeuge, aber schwach gegen Infanterie. Mischen Sie Ihre Truppen.' },
      HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 3,
    planet: 'Verdantis',
    title: 'Grüne Hölle',
    biome: 'jungle',
    mapSize: 60,
    seed: 3313,
    galaxy: { x: 0.42, y: 0.72 },
    startCredits: 2500,
    extraFields: 7,
    fieldRichness: 1.1,
    tech: ['power', 'refinery', 'barracks', 'factory', 'radar', 'silo', 'turret', 'rturret', 'wall', 'infantry', 'rocketeer', 'engineer', 'scout', 'tank', 'harvester'],
    playerStart: 's',
    startUnits: ['mcv', 'harvester', 'tank', 'rocketeer', 'infantry'],
    enemies: [
      {
        faction: 'raiders', color: 'orange', startCorner: 'n', credits: 2500, aggression: 0.6,
        preBuilt: BASE, units: ['scout', 'scout', 'infantry', 'infantry', 'rocketeer'],
        tech: ['power', 'refinery', 'barracks', 'factory', 'turret', 'silo', 'wall', 'infantry', 'rocketeer', 'scout', 'tank', 'harvester'],
      },
    ],
    beasts: 0,
    objectives: [{ type: 'harvest', goal: 15000, text: 'Ernten Sie 15.000 Credits an Xenit.' }],
    briefing: [
      'Kommandant, die Flotte braucht Treibstoff.',
      'Verdantis ist eine dampfende Dschungelwelt, deren Xenit-Adern so rein sind wie nirgends sonst im Sektor.',
      'Sichern Sie die Felder und ernten Sie 15.000 Credits – die Kael-Plünderer im Norden werden das nicht kampflos hinnehmen.',
      'Der dichte Dschungel ist für Fahrzeuge unpassierbar, Infanterie kann sich darin jedoch bewegen.',
      'Techniker sind nun verfügbar: Sie erobern beschädigte feindliche Gebäude.',
    ],
    hints: [
      { id: 'jungle', trigger: { time: 20 }, text: 'Nur Infanterie kann den Dschungel durchqueren. Setzen Sie Trupps für Hinterhalte ein.' },
      { id: 'harvest', trigger: { time: 60 }, text: 'Mehr Erntefahrzeuge bedeuten schnelleres Einkommen. Schützen Sie sie vor Überfällen.' },
      HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 4,
    planet: 'Selen IV',
    title: 'Staub der Ewigkeit',
    biome: 'moon',
    mapSize: 60,
    seed: 4421,
    galaxy: { x: 0.53, y: 0.24 },
    startCredits: 4000,
    tech: [...ALL_STRUCTURES.filter((s) => s !== 'hangar'), ...ALL_UNITS.filter((u) => u !== 'gunship')],
    playerStart: 'nw',
    startUnits: ['mcv', 'tank', 'tank', 'rocketeer', 'infantry'],
    enemies: [
      {
        faction: 'vorg', color: 'red', startCorner: 'se', credits: 3500, aggression: 0.5,
        preBuilt: BASE_ADVANCED, units: ['tank', 'tank', 'artillery', 'infantry', 'rocketeer'],
        tech: [...ALL_STRUCTURES.filter((s) => s !== 'hangar'), 'infantry', 'rocketeer', 'scout', 'tank', 'artillery', 'heavytank', 'harvester'],
      },
    ],
    beasts: 0,
    reinforcements: [{ at: 420, units: ['tank', 'tank', 'rocketeer'], text: 'Verstärkung aus dem Orbit ist unterwegs!' }],
    objectives: [{ type: 'eliminate', text: 'Löschen Sie die Vorg-Präsenz auf Selen IV aus.' }],
    briefing: [
      'Kommandant, Selen IV ist ein toter Mond – kein Wind, kein Wasser, nur grauer Staub und uralte Krater.',
      'Ausgerechnet hier haben die Vorg eine Artilleriebasis errichtet, die unsere Orbitalwerften unter Beschuss nimmt.',
      'Unser Forschungszentrum hat den Titan-Panzer fertiggestellt. Errichten Sie die Anlagen und brechen Sie den Widerstand.',
      'In sieben Minuten trifft Verstärkung ein.',
    ],
    hints: [
      { id: 'tech', trigger: { time: 40 }, text: 'Neu: Forschungszentrum, Titan-Panzer, Raketenwerfer und Reparaturplattform.' },
      { id: 'repair', trigger: { has: 'repairpad' }, text: 'Schicken Sie beschädigte Fahrzeuge auf die Reparaturplattform, um sie gegen Credits instand zu setzen.' },
      HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 5,
    planet: 'Pyros',
    title: 'Feuerprobe',
    biome: 'lava',
    mapSize: 64,
    seed: 5531,
    galaxy: { x: 0.66, y: 0.58 },
    startCredits: 4500,
    tech: [...ALL_STRUCTURES, ...ALL_UNITS],
    playerStart: 'sw',
    startUnits: ['mcv', 'heavytank', 'tank', 'rocketeer', 'rocketeer', 'infantry'],
    enemies: [
      {
        faction: 'vorg', color: 'red', startCorner: 'ne', credits: 4500, aggression: 0.55,
        preBuilt: [...BASE_ADVANCED, { type: 'techcenter', x: 5, y: -6 }, { type: 'rturret', x: 3, y: 5 }],
        units: ['heavytank', 'tank', 'tank', 'artillery', 'rocketeer', 'rocketeer'],
        tech: [...ALL_STRUCTURES, 'infantry', 'rocketeer', 'scout', 'tank', 'artillery', 'heavytank', 'harvester', 'gunship'],
      },
    ],
    beasts: 1,
    objectives: [{ type: 'destroy', building: 'techcenter', text: 'Zerstören Sie das Vorg-Forschungszentrum.' }],
    briefing: [
      'Kommandant, unsere Spione melden Ungeheuerliches.',
      'Auf der Vulkanwelt Pyros entwickeln die Vorg eine Plasmawaffe, die ganze Flotten vernichten könnte.',
      'Die Forschung findet in ihrem Forschungszentrum im Nordosten statt. Zerstören Sie es – um jeden Preis.',
      'Lavaströme durchziehen die Oberfläche. Das Flugfeld ist freigegeben: Libelle-Kampfgleiter überfliegen jedes Hindernis.',
    ],
    hints: [
      { id: 'air', trigger: { time: 30 }, text: 'Neu: Flugfeld und Libelle-Kampfgleiter. Nur Raketen können sie treffen.' },
      HINT_WORM, HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 6,
    planet: 'Xenoth',
    title: 'Zwei Fronten',
    biome: 'toxic',
    mapSize: 64,
    seed: 6607,
    galaxy: { x: 0.78, y: 0.30 },
    startCredits: 5000,
    tech: [...ALL_STRUCTURES, ...ALL_UNITS],
    playerStart: 'w',
    startUnits: ['mcv', 'heavytank', 'tank', 'tank', 'rocketeer', 'infantry', 'engineer'],
    enemies: [
      {
        faction: 'swarm', color: 'purple', startCorner: 'ne', team: 2, credits: 4000, aggression: 0.45,
        preBuilt: BASE_ADVANCED, units: ['tank', 'scout', 'scout', 'infantry', 'infantry', 'rocketeer'],
        tech: [...ALL_STRUCTURES.filter((s) => s !== 'hangar'), 'infantry', 'rocketeer', 'scout', 'tank', 'artillery', 'harvester'],
      },
      {
        faction: 'vorg', color: 'red', startCorner: 'se', team: 1, credits: 4000, aggression: 0.45,
        preBuilt: BASE_ADVANCED, units: ['heavytank', 'tank', 'rocketeer', 'infantry'],
        tech: [...ALL_STRUCTURES, 'infantry', 'rocketeer', 'tank', 'heavytank', 'artillery', 'harvester', 'gunship'],
      },
    ],
    beasts: 2,
    objectives: [
      { type: 'eliminate', enemy: 0, text: 'Vernichten Sie das Xyr-Kollektiv.' },
      { type: 'eliminate', enemy: 1, text: 'Vernichten Sie die Vorg-Streitkräfte.' },
    ],
    briefing: [
      'Kommandant, auf Xenoth herrscht Krieg – und wir landen mitten darin.',
      'Die Giftwelt mit ihren Säureseen und Pilzwäldern wird vom Xyr-Kollektiv beansprucht, doch auch die Vorg greifen nach ihr.',
      'Beide Mächte bekämpfen sich gegenseitig. Nutzen Sie das aus.',
      'Vernichten Sie beide Armeen und sichern Sie Xenoth für die Allianz.',
    ],
    hints: [
      { id: 'twofronts', trigger: { time: 25 }, text: 'Die Xyr (violett) und die Vorg (rot) sind auch untereinander verfeindet.' },
      HINT_WORM, HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 7,
    planet: 'Thule Prime',
    title: 'Die Belagerung',
    biome: 'ice',
    mapSize: 60,
    seed: 7717,
    galaxy: { x: 0.88, y: 0.62 },
    startCredits: 4000,
    tech: [...ALL_STRUCTURES, ...ALL_UNITS],
    playerStart: 's',
    preBuilt: PLAYER_SIEGE_BASE,
    playerUnits: ['tank', 'tank', 'tank', 'rocketeer', 'rocketeer', 'infantry', 'infantry', 'infantry', 'artillery'],
    startUnits: [],
    enemies: [
      {
        faction: 'vorg', color: 'red', startCorner: 'n', credits: 4000, aggression: 0.6,
        preBuilt: BASE_ADVANCED, units: ['heavytank', 'tank', 'tank', 'artillery', 'rocketeer', 'infantry'],
        tech: [...ALL_STRUCTURES, 'infantry', 'rocketeer', 'tank', 'heavytank', 'artillery', 'harvester', 'gunship'],
      },
    ],
    beasts: 0,
    reinforcements: [
      { at: 300, units: ['heavytank', 'tank', 'rocketeer', 'rocketeer'], text: 'Verstärkung ist eingetroffen!' },
      { at: 540, units: ['heavytank', 'heavytank', 'artillery'], text: 'Weitere Verstärkung ist gelandet. Halten Sie durch!' },
    ],
    enemyWaves: [
      { at: 100, enemy: 0, from: 'n', units: ['tank', 'infantry', 'infantry'], text: 'Feindliche Landungsschiffe im Norden!' },
      { at: 220, enemy: 0, from: 'ne', units: ['tank', 'rocketeer', 'infantry'], text: 'Feindliche Landung im Nordosten!' },
      { at: 330, enemy: 0, from: 'nw', units: ['heavytank', 'tank', 'artillery', 'infantry'], text: 'Feindliche Landung im Nordwesten!' },
      { at: 450, enemy: 0, from: 'e', units: ['heavytank', 'tank', 'tank', 'rocketeer', 'rocketeer'], text: 'Vorg-Truppen landen im Osten!' },
      { at: 570, enemy: 0, from: 'w', units: ['heavytank', 'heavytank', 'artillery', 'rocketeer'], text: 'Schwere Einheiten landen im Westen!' },
      { at: 660, enemy: 0, from: 'n', units: ['heavytank', 'heavytank', 'tank', 'tank', 'artillery', 'rocketeer'], text: 'Letzter Großangriff! Halten Sie die Stellung!' },
    ],
    objectives: [{ type: 'survive', seconds: 720, text: 'Halten Sie die Basis 12 Minuten lang, bis die Flotte eintrifft.' }],
    briefing: [
      'Kommandant, Thule Prime ist verloren – fast.',
      'Unsere letzte Basis auf dem Eisplaneten wird von der Hauptstreitmacht der Vorg eingekesselt.',
      'Die Evakuierungsflotte erreicht den Orbit in zwölf Minuten. Bis dahin muss die Basis halten.',
      'Rechnen Sie mit Angriffen aus allen Richtungen. Zwei Verstärkungswellen sind unterwegs.',
    ],
    hints: [
      { id: 'hold', trigger: { time: 5 }, text: 'Bauen Sie Ihre Verteidigung aus. Der Countdown oben zeigt die verbleibende Zeit.' },
      HINT_SILOS, HINT_POWER,
    ],
  },
  {
    id: 8,
    planet: 'Vorg Prime',
    title: 'Herz des Imperiums',
    biome: 'ashen',
    mapSize: 72,
    seed: 8803,
    galaxy: { x: 0.93, y: 0.18 },
    startCredits: 5000,
    tech: [...ALL_STRUCTURES, ...ALL_UNITS],
    playerStart: 'sw',
    startUnits: ['mcv', 'heavytank', 'heavytank', 'tank', 'tank', 'rocketeer', 'rocketeer', 'infantry', 'engineer'],
    enemies: [
      {
        faction: 'vorg', color: 'red', startCorner: 'ne', zoneRadius: 10, credits: 6000, aggression: 0.6,
        preBuilt: FORTRESS, units: ['heavytank', 'heavytank', 'tank', 'tank', 'artillery', 'artillery', 'rocketeer', 'rocketeer', 'gunship'],
        tech: [...ALL_STRUCTURES, 'infantry', 'rocketeer', 'tank', 'heavytank', 'artillery', 'harvester', 'gunship'],
      },
    ],
    beasts: 2,
    reinforcements: [{ at: 600, units: ['heavytank', 'heavytank', 'artillery', 'gunship'], text: 'Die Flotte schickt ihre letzten Reserven. Viel Glück, Kommandant!' }],
    objectives: [{ type: 'destroy', building: 'citadel', text: 'Zerstören Sie die Kommandozitadelle der Vorg.' }],
    briefing: [
      'Kommandant, dies ist der Moment, auf den wir hingearbeitet haben.',
      'Vorg Prime – eine Welt aus Asche und Glut, Thronwelt des Imperiums.',
      'Im Nordosten erhebt sich die Kommandozitadelle, geschützt von Plasmageschützen und einer ganzen Armee.',
      'Fällt die Zitadelle, fällt das Imperium. Die gesamte Allianz blickt auf Sie.',
    ],
    hints: [
      { id: 'citadel', trigger: { time: 20 }, text: 'Die Zitadelle verfügt über ein starkes Plasmageschütz. Greifen Sie mit Artillerie aus sicherer Entfernung an.' },
      HINT_WORM, HINT_SILOS, HINT_POWER,
    ],
  },
]);

/** Looks up a mission by id. */
export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || null;
}
