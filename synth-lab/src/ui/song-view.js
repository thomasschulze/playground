// The Song view: the song's key and chord progression (shared by every instrument that is linked), and the form: a table
// of sections, each with a number of bars and the instruments that play in it, plus the loop settings.

import { h } from './dom.js';
import { createSelect, createSwitch, createParamSlider } from './controls.js';
import { createProgressionEditor } from './progression-editor.js';
import { ROOT_NOTES, SCALE_TYPES } from '../domain/theory.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { INTENSITY_DEF, SWING_DEF } from '../domain/song.js';
import {
  standardForm, totalBars, withSectionAdded, withSectionRemoved, withSectionMoved, withSectionBars, withActive, withLoopFrom, withLoop,
  MIN_SECTION_BARS, MAX_SECTION_BARS, MAX_SECTIONS,
} from '../domain/form.js';
import { instrumentColour } from './instrument-theme.js';

/**
 * @param {{controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setSongPosition: (position: import('../domain/form.js').SongPosition|null) => void}}
 */
export function createSongView({ controller }) {
  const edit = (change) => controller.setForm(change(controller.form));

  // ---- key and chords
  const root = createSelect({ label: 'Root', compact: true, options: ROOT_NOTES.map((n) => ({ id: n, label: n })), value: controller.key.root,
    onChange: (value) => controller.setKey({ root: value }) });
  const scale = createSelect({ label: 'Scale', compact: true, options: SCALE_TYPES, value: controller.key.scaleType,
    onChange: (value) => controller.setKey({ scaleType: value }) });
  const progression = createProgressionEditor({ label: 'Song chord progression', onChange: (value) => controller.setProgression(value) });
  const keyCard = h('section', { class: 'card song-key', 'aria-label': 'Key and chords' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Key and chords' }), h('span', { class: 'hint', text: 'Instruments that are linked follow these' })),
    h('div', { class: 'card-row' }, root.element, scale.element), h('div', { class: 'card-row' }, progression.element));

  // ---- performance (the header has these too; on small screens only here)
  const intensity = createParamSlider(INTENSITY_DEF, { value: controller.intensity, format: (v) => `${Math.round(v * 100)}%`,
    onChange: (value) => controller.setIntensity(value) });
  const swing = createParamSlider(SWING_DEF, { value: controller.swing, format: (v) => `${Math.round(v * 100)}%`,
    onChange: (value) => controller.setSwing(value) });
  const performanceCard = h('section', { class: 'card song-performance', 'aria-label': 'Performance' },
    h('div', { class: 'card-row' }, intensity.element, swing.element));

  // ---- form
  const body = h('tbody');
  const table = h('table', { class: 'form-table' },
    h('thead', {}, h('tr', {}, h('th', { text: '#' }), h('th', { text: 'Bars' }),
      ...INSTRUMENT_IDS.map((id) => h('th', { text: controller.track(id).name })), h('th', { class: 'actions', text: '' }))),
    body);
  const addButton = h('button', { type: 'button', class: 'btn', text: 'Add section', onClick: () => edit(withSectionAdded) });
  const standardButton = h('button', { type: 'button', class: 'btn ghost', text: 'Standard form', title: '4 / 8 / 8 / 4 / 8 bars: the bass opens, the arp and the lead join in turn',
    onClick: () => controller.setForm(standardForm()) });
  const loop = createSwitch({ label: 'Loop', hint: 'Start over after the last section (off: stop)', value: controller.form.loop, onChange: (value) => edit((f) => withLoop(f, value)) });
  const loopFrom = createSelect({ label: 'Loop from', compact: true, options: [{ id: '0', label: 'Section 1' }], value: '0',
    onChange: (value) => edit((f) => withLoopFrom(f, Number(value))) });
  const total = h('span', { class: 'hint' });
  const formCard = h('section', { class: 'card song-form', 'aria-label': 'Form' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Form' }), total, h('span', { class: 'spacer' }), standardButton, addButton),
    h('div', { class: 'table-wrap' }, table),
    h('div', { class: 'card-row foot' }, loop.element, loopFrom.element,
      h('span', { class: 'hint', text: 'An instrument plays in a section only while it is switched on there and the intensity reaches its threshold.' })));

  function draw() {
    const form = controller.form;
    body.replaceChildren(...form.sections.map((section, index) => {
      const bars = h('div', { class: 'bars-stepper' },
        h('button', { type: 'button', class: 'icon-button', text: '−', 'aria-label': `Section ${index + 1} one bar shorter`, disabled: section.bars <= MIN_SECTION_BARS,
          onClick: () => edit((f) => withSectionBars(f, index, section.bars - 1)) }),
        h('span', { class: 'bars-value', text: String(section.bars) }),
        h('button', { type: 'button', class: 'icon-button', text: '+', 'aria-label': `Section ${index + 1} one bar longer`, disabled: section.bars >= MAX_SECTION_BARS,
          onClick: () => edit((f) => withSectionBars(f, index, section.bars + 1)) }));
      const toggles = INSTRUMENT_IDS.map((id) => {
        const on = section.active.includes(id);
        const button = h('button', { type: 'button', class: 'inst-toggle', 'aria-pressed': String(on), 'aria-label': `${controller.track(id).name} in section ${index + 1}`,
          onClick: () => edit((f) => withActive(f, index, id, !on)) }, h('span', { class: 'dot', 'aria-hidden': 'true' }));
        button.style.setProperty('--inst', instrumentColour(id));
        return h('td', {}, button);
      });
      const actions = h('td', { class: 'actions' },
        h('button', { type: 'button', class: 'icon-button', text: '↑', 'aria-label': `Move section ${index + 1} up`, disabled: index === 0, onClick: () => edit((f) => withSectionMoved(f, index, -1)) }),
        h('button', { type: 'button', class: 'icon-button', text: '↓', 'aria-label': `Move section ${index + 1} down`, disabled: index === form.sections.length - 1, onClick: () => edit((f) => withSectionMoved(f, index, 1)) }),
        h('button', { type: 'button', class: 'icon-button', text: '×', 'aria-label': `Remove section ${index + 1}`, disabled: form.sections.length === 1, onClick: () => edit((f) => withSectionRemoved(f, index)) }));
      const marker = h('span', { class: 'loop-mark', title: 'The song returns here after the last section', text: form.loop && index === form.loopFrom ? '↻' : '' });
      return h('tr', { class: 'section-row', dataset: { section: String(index) } }, h('td', { class: 'idx' }, String(index + 1), marker), h('td', {}, bars), ...toggles, actions);
    }));
    loop.set(form.loop);
    loopFrom.element.querySelector('select').replaceChildren(...form.sections.map((_, i) => h('option', { value: String(i), text: `Section ${i + 1}` })));
    loopFrom.set(String(form.loopFrom));
    loopFrom.element.classList.toggle('disabled', !form.loop);
    loopFrom.element.querySelector('select').disabled = !form.loop;
    addButton.disabled = form.sections.length >= MAX_SECTIONS;
    total.textContent = `${form.sections.length} sections · ${totalBars(form)} bars`;
  }

  const element = h('section', { class: 'song-view', 'aria-label': 'Song' },
    h('header', { class: 'view-title' }, h('h1', { text: 'Song' }), h('span', { class: 'subtitle', text: 'Key, chords and form' })),
    keyCard, performanceCard, formCard);
  let lastPosition = null;

  function setSongPosition(position) {
    lastPosition = position;
    [...body.children].forEach((row, index) => {
      const now = position !== null && position.sectionIndex === index;
      row.classList.toggle('now', now);
      row.style.setProperty('--progress', now ? String((position.barInSection + 1) / position.sectionBars) : '0');
    });
  }

  function refresh() {
    root.set(controller.key.root);
    scale.set(controller.key.scaleType);
    progression.set(controller.progression, controller.key.scaleType);
    intensity.set(controller.intensity);
    swing.set(controller.swing);
    draw();
    setSongPosition(lastPosition);
  }

  refresh();
  return { element, refresh, setSongPosition };
}
