// Schwierigkeitsgrade: Gegnerschaden, EP-Faktor, Goldverlust beim Scheitern.
export const DIFFICULTIES = {
  entspannt: { name: 'Entspannt', enemyDmg: 0.75, xp: 1.25, goldLoss: 0, desc: 'Für Geschichte und Gags. Gegner schlagen schwächer, kein Verlust beim Scheitern.' },
  normal: { name: 'Ausgewogen', enemyDmg: 1, xp: 1, goldLoss: 0.1, desc: 'Gedacht, wie es gespielt werden soll. Fair, aber nicht geschenkt.' },
  hart: { name: 'Herausfordernd', enemyDmg: 1.3, xp: 0.9, goldLoss: 0.25, desc: 'Gegner schlagen härter. Gefahrenzonen bleiben trotzdem angekündigt.' },
};
