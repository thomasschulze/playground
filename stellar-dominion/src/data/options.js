// Selectable option values shared by the settings model (app) and the menus (ui).

export const GAME_SPEEDS = Object.freeze([0.5, 0.75, 1, 1.5, 2]);

/** Display label per game speed. */
export const SPEED_LABELS = Object.freeze({ 0.5: 'Sehr langsam', 0.75: 'Langsam', 1: 'Normal', 1.5: 'Schnell', 2: 'Sehr schnell' });

export const DIFFICULTIES = Object.freeze([
  { key: 'easy', label: 'Leicht' },
  { key: 'normal', label: 'Normal' },
  { key: 'hard', label: 'Schwer' },
]);
