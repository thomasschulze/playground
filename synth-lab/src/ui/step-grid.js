// The step grid of an instrument: bar tabs (with the chord of each bar and a dot for bars edited by hand), a TB-303 style
// 16-step grid for the bar being viewed (per step: pitch up/down, gate, accent, slide), "Follow" (show the bar that is playing)
// and Clear. It shows the Track's pattern and changes it only through `track.editStep` / `track.clearPattern`.

import { h } from './dom.js';
import { createSwitch } from './controls.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { noteToMidi, chordLabel, shiftNote } from '../domain/theory.js';

/**
 * @param {{track: import('../app/track.js').Track, controller: import('../app/app-controller.js').AppController}} deps
 *   the controller is used to audition a note (it owns the audio)
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (playhead: {step: number, bar: number}|null) => void}}
 */
export function createStepGrid({ track, controller }) {
  const id = track.id;
  let viewBar = 0;
  let following = true;
  let playing = null;
  let playheadColumn = null;

  const tabs = h('div', { class: 'bar-tabs', role: 'tablist', 'aria-label': 'Bars' });
  const follow = createSwitch({ label: 'Follow', hint: 'Show the bar that is playing', value: following,
    onChange: (value) => { following = value; if (value && playing) showBar(playing.bar % track.pattern.bars); } });
  const columns = Array.from({ length: STEPS_PER_CYCLE }, (_, index) => createStepColumn(index));
  const grid = h('div', { class: 'steps', role: 'group', 'aria-label': 'Steps' }, columns.map((c) => c.element));
  const clear = h('button', { type: 'button', class: 'btn ghost', text: 'Clear', onClick: () => track.clearPattern() });
  const element = h('section', { class: 'card steps-card', 'aria-label': 'Step sequencer' },
    h('div', { class: 'card-row tabs-row' }, tabs, h('span', { class: 'spacer' }), follow.element, clear), grid,
    h('div', { class: 'card-row foot' }, h('span', { class: 'hint', text: 'Click a note to hear it · ▲▼ change pitch within the key · A bar you edit (●) keeps your steps until you press Generate' })));

  function globalIndex(column) { return viewBar * STEPS_PER_CYCLE + column; }

  function createStepColumn(index) {
    const edit = (patch, audition) => {
      track.editStep(globalIndex(index), patch);
      if (audition) controller.auditionNote(id, patch.note ?? track.pattern.step(globalIndex(index)).note);
    };
    const current = () => track.pattern.step(globalIndex(index));
    const shift = (direction) => edit({ note: shiftNote(track.rowNotes(), current().note, direction) }, true);
    const num = h('span', { class: `num${index % 4 === 0 ? ' beat' : ''}`, text: String(index + 1) });
    const up = h('button', { type: 'button', class: 'nudge', 'aria-label': `Step ${index + 1} pitch up`, text: '▲', onClick: () => shift(1) });
    const noteButton = h('button', { type: 'button', class: 'note', onClick: () => controller.auditionNote(id, current().note) });
    const down = h('button', { type: 'button', class: 'nudge', 'aria-label': `Step ${index + 1} pitch down`, text: '▼', onClick: () => shift(-1) });
    const gate = h('button', { type: 'button', class: 'gate', 'aria-label': `Step ${index + 1} gate`,
      onClick: () => { const step = current(); edit({ on: !step.on }, !step.on); } });
    const accent = h('button', { type: 'button', class: 'flag acc', text: 'ACC', 'aria-label': `Step ${index + 1} accent`, onClick: () => edit({ accent: !current().accent }, false) });
    const slide = h('button', { type: 'button', class: 'flag sld', text: 'SLD', 'aria-label': `Step ${index + 1} slide`, onClick: () => edit({ slide: !current().slide }, false) });
    const stepElement = h('div', { class: 'step', role: 'group', 'aria-label': `Step ${index + 1}` }, num, h('div', { class: 'pitch' }, up, noteButton, down), gate, accent, slide);
    return {
      element: stepElement,
      draw(step, held, pool) {
        const poolIndex = pool.findIndex((n) => noteToMidi(n) >= noteToMidi(step.note));
        const position = pool.length > 1 ? Math.max(0, poolIndex) / (pool.length - 1) : 0.5;
        stepElement.classList.toggle('on', step.on);
        stepElement.classList.toggle('held', held);
        stepElement.style.setProperty('--pitch', String(Math.round(position * 100) / 100));
        noteButton.textContent = step.note;
        noteButton.setAttribute('aria-label', `Step ${index + 1} note ${step.note}, click to hear`);
        gate.setAttribute('aria-pressed', String(step.on));
        accent.setAttribute('aria-pressed', String(step.accent));
        slide.setAttribute('aria-pressed', String(step.slide));
      },
    };
  }

  function showBar(bar) {
    if (bar === viewBar) return;
    viewBar = bar;
    drawBars();
    drawSteps();
  }

  function drawBars() {
    const { key, progression } = track.context();
    const edited = track.editedBars;
    viewBar = Math.min(viewBar, track.pattern.bars - 1);
    tabs.replaceChildren(...progression.map((degree, bar) => h('button', {
      type: 'button', role: 'tab', class: 'bar-tab', 'aria-selected': String(bar === viewBar), dataset: { bar: String(bar) },
      title: edited[bar] ? `Bar ${bar + 1}: edited by hand — Generate replaces it` : `Bar ${bar + 1}`,
      onClick: () => { following = false; follow.set(false); showBar(bar); },
    }, `Bar ${bar + 1}`, h('span', { class: 'tab-chord', text: chordLabel(key.scaleType, degree) }),
    h('i', { class: `edited-dot${edited[bar] ? ' on' : ''}`, 'aria-hidden': 'true' }))));
    markPlayingTab();
  }

  function markPlayingTab() {
    const playingBar = playing ? playing.bar % track.pattern.bars : null;
    [...tabs.children].forEach((tab, bar) => tab.classList.toggle('now', bar === playingBar));
  }

  function drawSteps() {
    const view = track.pattern;
    const pool = track.rowNotes();
    const heldFlags = new Array(view.length).fill(false);
    for (let i = 0; i < view.length; i++) {
      const held = view.heldSteps(i);
      for (let k = 1; k < held && i + k < view.length; k++) heldFlags[i + k] = true;
    }
    columns.forEach((column, index) => column.draw(view.step(globalIndex(index)), heldFlags[globalIndex(index)], pool));
    grid.dataset.bar = String(viewBar);
  }

  return {
    element,
    refresh() {
      drawBars();
      drawSteps();
    },
    /** Marks the step that sounds (and, while "Follow" is on, shows its bar). `null`: playback stopped. */
    setPlayhead(playhead) {
      playing = playhead;
      if (playheadColumn !== null) columns[playheadColumn].element.classList.remove('playhead');
      playheadColumn = null;
      if (playhead) {
        const bar = playhead.bar % track.pattern.bars;
        if (following) showBar(bar);
        if (bar === viewBar) {
          playheadColumn = playhead.step;
          columns[playheadColumn].element.classList.add('playhead');
        }
      }
      markPlayingTab();
    },
  };
}
