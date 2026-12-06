// Builds the option widgets (volumes, announcer, scrolling, game speed) into a WidgetGroup.
// Shared by the options scene and the in-game pause menu.

import { Slider, Choice } from '../widgets/widgets.js';
import { GAME_SPEEDS, SPEED_LABELS } from '../../data/options.js';

const ON_OFF = [{ label: 'An', value: true }, { label: 'Aus', value: false }];
const ROW = 20;

/**
 * @param {import('../widgets/widgets.js').WidgetGroup} group
 * @param {object} settings Settings model (get/set)
 * @param {{x:number, y:number, w:number}} area
 * @returns {number} y below the last widget
 */
export function addOptionWidgets(group, settings, { x, y, w }) {
  const specs = [
    { slider: 'master', label: 'Gesamtlautstärke' },
    { slider: 'music', label: 'Musik' },
    { slider: 'sfx', label: 'Effekte' },
    { slider: 'voice', label: 'Sprachausgabe' },
    { choice: 'voiceEnabled', label: 'Ansager', options: ON_OFF },
    { scroll: true, label: 'Scrolltempo' },
    { choice: 'edgeScroll', label: 'Rand-Scrollen', options: ON_OFF },
    { choice: 'gameSpeed', label: 'Spieltempo', options: GAME_SPEEDS.map((s) => ({ label: SPEED_LABELS[s], value: s })) },
  ];
  let row = y;
  for (const spec of specs) {
    const base = { x, y: row, w, label: spec.label };
    if (spec.slider) {
      group.add(new Slider({ ...base, get: () => settings.get(spec.slider), set: (v) => settings.set(spec.slider, Math.round(v * 20) / 20) }));
    } else if (spec.choice) {
      group.add(new Choice({ ...base, options: spec.options, get: () => settings.get(spec.choice), set: (v) => settings.set(spec.choice, v) }));
    } else {
      group.add(new Slider({
        ...base,
        get: () => (settings.get('scrollSpeed') - 0.5) / 1.5,
        set: (v) => settings.set('scrollSpeed', Math.round((0.5 + v * 1.5) * 10) / 10),
        format: () => `${settings.get('scrollSpeed').toFixed(1)}x`,
      }));
    }
    row += ROW;
  }
  return row;
}
