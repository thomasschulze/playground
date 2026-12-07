// The navigation: the three instruments (colour dot, name, a tiny view of the bar of their pattern that plays, a shortcut chip),
// the song form and the mixer.

import { h, kbd } from './dom.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { VIEWS, MIXER_VIEW } from '../app/views.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { instrumentColour } from './instrument-theme.js';

/**
 * @param {{controller: import('../app/app-controller.js').AppController, onSelectRequest: (view: import('../app/views.js').ViewId) => void, onHelpRequest: () => void}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setActive: (view: import('../app/views.js').ViewId) => void, setPlayhead: (position: {step: number, bar: number}|null) => void}}
 */
export function createSidebar({ controller, onSelectRequest, onHelpRequest }) {
  const items = new Map();

  /** One navigation entry of the VIEWS table. */
  function createItem(entry) {
    const isInstrument = entry.kind === 'instrument';
    const ticks = isInstrument ? h('span', { class: 'ticks', 'aria-hidden': 'true' }, Array.from({ length: STEPS_PER_CYCLE }, () => h('i'))) : null;
    const button = h('button', { type: 'button', class: 'nav-item', dataset: { view: entry.id }, onClick: () => onSelectRequest(entry.id) },
      isInstrument ? h('span', { class: 'dot', 'aria-hidden': 'true' }) : h('span', { class: 'glyph', 'aria-hidden': 'true', text: entry.id === MIXER_VIEW ? '◫' : '≡' }),
      h('span', { class: 'nav-label', text: entry.label ?? controller.track(entry.id).name }), ticks, entry.shortcut ? kbd(entry.shortcut) : null);
    if (isInstrument) button.style.setProperty('--inst', instrumentColour(entry.id));
    items.set(entry.id, { button, ticks });
    return button;
  }

  const element = h('nav', { class: 'sidebar', 'aria-label': 'Views' },
    h('div', { class: 'nav-section' }, 'Instruments'),
    ...VIEWS.filter((entry) => entry.kind === 'instrument').map(createItem),
    h('div', { class: 'nav-section' }, 'Arrange'),
    ...VIEWS.filter((entry) => entry.kind !== 'instrument').map(createItem),
    h('span', { class: 'spacer' }),
    h('button', { type: 'button', class: 'nav-item subtle', onClick: onHelpRequest }, h('span', { class: 'glyph', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'nav-label', text: 'Shortcuts' }), kbd('?')));

  let playhead = null;
  /** The bar of each pattern the ticks show: the one that is playing, else the first. */
  const shownBar = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 0]));

  function drawTicks(id) {
    const pattern = controller.track(id).instrument.store.view;
    const offset = Math.min(shownBar[id], pattern.bars - 1) * STEPS_PER_CYCLE;
    [...items.get(id).ticks.children].forEach((tick, step) => tick.classList.toggle('on', pattern.step(offset + step).on));
  }

  function refresh() {
    INSTRUMENT_IDS.forEach(drawTicks);
  }

  return {
    element,
    refresh,
    setActive(view) {
      for (const [key, { button }] of items) {
        if (key === view) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
    },
    setPlayhead(position) {
      for (const id of INSTRUMENT_IDS) {
        const ticks = items.get(id).ticks.children;
        if (playhead !== null) ticks[playhead].classList.remove('now');
        const bar = position ? position.bar % controller.track(id).instrument.store.bars : 0;
        if (bar !== shownBar[id]) { shownBar[id] = bar; drawTicks(id); }
        if (position) ticks[position.step].classList.add('now');
      }
      playhead = position ? position.step : null;
    },
  };
}
