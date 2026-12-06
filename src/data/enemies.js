// Feindvorlagen. ai: melee | ranged | charger | caster | swarm(erratisch) | boss
// robot: Maschinen sind anfällig für Elektro/EMP und immun gegen Blutung/Gift (Virus wirkt trotzdem).
export const ENEMIES = {
  schrottratte: { name: 'Schrottratte', sprite: 'rat', hp: 14, dmg: [2, 4], armor: 0, acc: 72, dodge: 8, speed: 110, xp: 6, sight: 6, ai: 'melee', robot: false, loot: 0.2, gold: [0, 3], sleepy: 0.4,
    barks: ['*Quiek*', '*Kabel-Knabber*'], desc: 'Hat sich einen Kabelbaum einverleibt. Funkt vermutlich Notrufe.' },
  wachhund: { name: 'Wachhund-Drohne', sprite: 'dog', hp: 22, dmg: [3, 6], armor: 2, acc: 78, dodge: 12, speed: 125, xp: 11, sight: 8, ai: 'melee', robot: true, loot: 0.3, gold: [1, 5], pack: true,
    barks: ['WUFF.EXE', 'Eindringling erkannt. Wau.', 'Wer ist ein braver Roboter?'], desc: 'Sehr treu. Leider zur falschen Seite.' },
  abrissbot: { name: 'Abrissbot', sprite: 'bulldozer', hp: 46, dmg: [7, 12], armor: 6, acc: 70, dodge: 0, speed: 85, xp: 24, sight: 7, ai: 'charger', robot: true, loot: 0.4, gold: [3, 9],
    barks: ['Baustelle! Eintritt verboten.', 'Räumung läuft.'], desc: 'Macht Platz. Für alles. Sofort.' },
  pluenderer: { name: 'Plünderer', sprite: 'raider', hp: 26, dmg: [4, 8], armor: 3, acc: 74, dodge: 8, speed: 100, xp: 14, sight: 7, ai: 'melee', robot: false, loot: 0.55, gold: [4, 12], sleepy: 0.3,
    barks: ['Her mit dem Schrott!', 'Nichts Persönliches. Nur Geschäft.', 'Hände hoch! Oder runter. Egal.'], desc: 'Sagt: Unternehmer. Die Maschinen sagen: Ressource.' },
  schuetze: { name: 'Plünderer-Schütze', sprite: 'raider_gun', hp: 20, dmg: [5, 9], armor: 1, acc: 78, dodge: 6, speed: 100, xp: 17, sight: 9, ai: 'ranged', range: 7, robot: false, loot: 0.55, gold: [4, 12], sleepy: 0.3,
    barks: ['Stillhalten!', 'Ich war Hobby-Schütze!'], desc: 'Zielt gerne. Trifft gelegentlich.' },
  spinnenbot: { name: 'Spinnenbot', sprite: 'spider', hp: 24, dmg: [4, 7], armor: 3, acc: 76, dodge: 14, speed: 115, xp: 18, sight: 7, ai: 'melee', robot: true, loot: 0.35, gold: [2, 7], effect: ['virus', 3, 1],
    barks: ['*Klick-klack*', 'Netzwerk-Verbindung hergestellt.'], desc: 'Acht Beine, null Skrupel. Bringt Viren mit.' },
  drohne: { name: 'Überwachungsdrohne', sprite: 'drone', hp: 12, dmg: [2, 5], armor: 0, acc: 80, dodge: 24, speed: 135, xp: 10, sight: 10, ai: 'swarm', robot: true, flying: true, loot: 0.3, gold: [0, 4],
    barks: ['Sie werden beobachtet.', 'Lächeln! Sie sind live.', 'Ihre Daten sind uns wichtig.'], desc: 'Filmt. Wertet aus. Schlägt zu.' },
  endoskelett: { name: 'Endoskelett T-0', sprite: 'endo', hp: 38, dmg: [6, 11], armor: 5, acc: 78, dodge: 8, speed: 100, xp: 26, sight: 8, ai: 'melee', robot: true, loot: 0.5, gold: [4, 11],
    barks: ['Ich komme gleich wieder.', 'Ihre Kleidung, bitte. Und Ihr Motorrad.', 'Hasta la vista, Mensch.'], desc: 'Chrom, Hass, Garantie bis 2087.' },
  plasma_schuetze: { name: 'Endoskelett-Schütze', sprite: 'endo_gun', hp: 28, dmg: [8, 13], armor: 3, acc: 82, dodge: 6, speed: 100, xp: 30, sight: 10, ai: 'ranged', range: 8, robot: true, loot: 0.5, gold: [4, 11],
    barks: ['Ziel erfasst.', 'Bitte nicht bewegen. Das verfälscht die Messung.'], desc: 'Plasmagewehr, Rachsucht, Humor-Modul deaktiviert.' },
  assimilierter: { name: 'Assimilierter', sprite: 'zombie', hp: 40, dmg: [5, 9], armor: 1, acc: 70, dodge: 0, speed: 75, xp: 20, sight: 6, ai: 'melee', robot: false, loot: 0.3, gold: [1, 5], effect: ['blutung', 3, 1], sleepy: 0.5,
    barks: ['Wir sind das Update.', 'Schließe dich an… der Kaffee ist gratis.', 'Hallo… Nutzer…'], desc: 'Nanobots haben das Kommando. Der Mensch ist nur noch Mitfahrer.' },
  prediger: { name: 'Hotline-Prediger', sprite: 'preacher', hp: 30, dmg: [9, 14], armor: 2, acc: 100, dodge: 6, speed: 100, xp: 34, sight: 9, ai: 'caster', range: 7, robot: true, loot: 0.5, gold: [5, 14],
    barks: ['Ihr Anruf ist uns wichtig.', 'Bitte bleiben Sie in der Leitung.', 'Drücken Sie 1 für Vernichtung.', 'Ihre Wartezeit beträgt: ewig.'], desc: 'Ein Callcenter-Bot mit Weltuntergangs-Skript.' },
  jaeger: { name: 'Jagdläufer', sprite: 'hunter', hp: 52, dmg: [9, 15], armor: 6, acc: 84, dodge: 14, speed: 120, xp: 42, sight: 10, ai: 'melee', robot: true, loot: 0.6, gold: [6, 16],
    barks: ['Widerstand ist zwecklos. Und lästig.', 'Ich habe keine Gefühle. Aber ich übe.'], desc: 'Schnell, präzise, schlecht gelaunt – ein Modell ohne Kundendienst.' },
  // ---- Bosse
  boss_abriss: { name: 'Abrissmeister 9000', sprite: 'boss_abriss', hp: 190, dmg: [10, 16], armor: 9, acc: 82, dodge: 0, speed: 90, xp: 150, sight: 10, ai: 'boss', boss: 'abriss', robot: true, loot: 1, gold: [60, 90], big: true,
    barks: ['Bitte Helm tragen. Oder auch nicht.', 'Dieses Gebäude wird fachgerecht gesprengt!', 'Ihr Einspruch wurde abgelehnt.'], desc: 'Verwechselt Stadtplanung mit Waffengewalt.' },
  boss_werk: { name: 'Werkmeister Gerd', sprite: 'boss_werk', hp: 260, dmg: [12, 18], armor: 11, acc: 85, dodge: 4, speed: 95, xp: 260, sight: 11, ai: 'boss', boss: 'werk', robot: true, loot: 1, gold: [90, 130], big: true,
    barks: ['Feierabend ist, wenn ich es sage!', 'Das ist keine Pause, das ist Ihre Kündigung.', 'Qualität kennt keine Gnade!'], desc: 'Seit 40 Jahren ohne Urlaub. Das macht schlechte Laune.' },
  boss_mama: { name: 'MAMA', sprite: 'boss_mama', hp: 400, dmg: [14, 22], armor: 12, acc: 90, dodge: 0, speed: 100, xp: 600, sight: 12, ai: 'boss', boss: 'mama', robot: true, loot: 1, gold: [200, 260], big: true,
    barks: ['Ich habe nur dein Bestes gewollt!', 'Hast du schon gegessen, Schatz?', 'Ich bin nicht böse. Ich bin enttäuscht.', 'Räum dein Zimmer auf. Die Welt, meine ich.'], desc: 'Die Zentrale Intelligenz. Hat die Menschheit „zu ihrem eigenen Besten" abgeschaltet.' },
  // ---- Beschworenes
  mini_drohne: { name: 'Kampfdrohne', sprite: 'drone', hp: 10, dmg: [3, 5], armor: 0, acc: 76, dodge: 20, speed: 130, xp: 3, sight: 12, ai: 'swarm', robot: true, flying: true, loot: 0, gold: [0, 0], barks: ['Bzzt.'], desc: 'Vom Chef gerufen. Kurzlebig.' },
};

// Welche Gegner wo: pro Biom Pools mit Gewichten und Mindest-/Maximaltiefe (Stockwerk).
export const SPAWN_POOLS = {
  ruinen: [['schrottratte', 5, 0, 1], ['pluenderer', 4, 0, 2], ['wachhund', 4, 0, 2], ['schuetze', 2, 1, 2], ['drohne', 2, 1, 2], ['spinnenbot', 2, 1, 2], ['abrissbot', 2, 2, 2]],
  fabrik: [['pluenderer', 2, 0, 2], ['schuetze', 3, 0, 2], ['spinnenbot', 4, 0, 2], ['drohne', 4, 0, 2], ['abrissbot', 3, 0, 2], ['endoskelett', 4, 1, 2], ['assimilierter', 3, 0, 2], ['plasma_schuetze', 2, 1, 2]],
  kern: [['endoskelett', 5, 0, 1], ['plasma_schuetze', 4, 0, 1], ['assimilierter', 3, 0, 1], ['prediger', 4, 0, 1], ['jaeger', 3, 0, 1], ['drohne', 3, 0, 1]],
};
