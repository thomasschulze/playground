// The top bar: title, transport, tempo, the song's key, intensity and swing, the song position while playing, and the master volume.

import { h, s, kbd } from './dom.js';
import { createSelect, createSlider, createMeter } from './controls.js';
import { ROOT_NOTES, SCALE_TYPES } from '../domain/theory.js';
import { MIN_BPM, MAX_BPM } from '../domain/timing.js';
import { MIN_VOLUME_DB, MAX_VOLUME_DB } from '../domain/instrument-defaults.js';
import { MAX_SWING } from '../domain/song.js';
import { clamp } from '../domain/math.js';

const PIXELS_PER_BPM = 4;

const logo = () => s('svg', { class: 'logo', viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' },
  s('rect', { x: 1, y: 8, width: 3, height: 7, rx: 1 }), s('rect', { x: 6.5, y: 2, width: 3, height: 13, rx: 1 }), s('rect', { x: 12, y: 5, width: 3, height: 10, rx: 1 }));

const formatDb = (db) => (db <= MIN_VOLUME_DB ? '−∞' : `${db.toFixed(0)} dB`);

/**
 * @param {{controller: import('../app/app-controller.js').AppController, meters: {watch: (id: string, listener: (level: number) => void) => void}}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlaying: (playing: boolean) => void,
 *   setPosition: (position: {section: number, sections: number, barInSection: number, sectionBars: number}|null) => void}}
 */
export function createHeader({ controller, meters }) {
  const playButton = h('button', { type: 'button', class: 'btn primary play', 'aria-pressed': 'false', onClick: () => controller.togglePlay() },
    h('span', { class: 'play-icon', 'aria-hidden': 'true' }), h('span', { class: 'play-text', text: 'Play' }), kbd('Space'));

  const bpmInput = h('input', { type: 'number', class: 'bpm-input', min: MIN_BPM, max: MAX_BPM, step: 1, 'aria-label': 'Tempo in BPM',
    onChange: () => { const bpm = Number(bpmInput.value); if (Number.isFinite(bpm)) controller.setBpm(bpm); else bpmInput.value = String(controller.bpm); } });
  const step = (delta) => controller.setBpm(controller.bpm + delta);
  const bpmLabel = h('span', { class: 'bpm-label', text: 'BPM', title: 'Drag to change the tempo' });
  let scrub = null;
  bpmLabel.addEventListener('pointerdown', (event) => { scrub = { x: event.clientX, bpm: controller.bpm }; bpmLabel.setPointerCapture(event.pointerId); });
  bpmLabel.addEventListener('pointermove', (event) => {
    if (scrub) controller.setBpm(clamp(Math.round(scrub.bpm + (event.clientX - scrub.x) / PIXELS_PER_BPM), MIN_BPM, MAX_BPM));
  });
  const endScrub = () => { scrub = null; };
  bpmLabel.addEventListener('pointerup', endScrub);
  bpmLabel.addEventListener('pointercancel', endScrub);
  const tempo = h('div', { class: 'tempo', role: 'group', 'aria-label': 'Tempo' },
    bpmLabel,
    h('button', { type: 'button', class: 'icon-button', text: '−', 'aria-label': 'Slower', onClick: () => step(-1) }),
    bpmInput,
    h('button', { type: 'button', class: 'icon-button', text: '+', 'aria-label': 'Faster', onClick: () => step(1) }));

  const root = createSelect({ label: 'Root', compact: true, options: ROOT_NOTES.map((n) => ({ id: n, label: n })), value: controller.key.root,
    onChange: (value) => controller.setKey({ root: value }) });
  const scale = createSelect({ label: 'Scale', compact: true, options: SCALE_TYPES, value: controller.key.scaleType,
    onChange: (value) => controller.setKey({ scaleType: value }) });
  const key = h('div', { class: 'key', role: 'group', 'aria-label': 'Key' }, root.element, scale.element);

  const intensity = createSlider({ label: 'Intensity', min: 0, max: 1, step: 0.01, value: controller.intensity, format: (v) => `${Math.round(v * 100)}%`,
    onChange: (value) => controller.setIntensity(value) });
  const swing = createSlider({ label: 'Swing', min: 0, max: MAX_SWING, step: 0.01, value: controller.swing, format: (v) => `${Math.round(v * 100)}%`,
    onChange: (value) => controller.setSwing(value) });
  const performance = h('div', { class: 'performance', role: 'group', 'aria-label': 'Performance' }, intensity.element, swing.element);
  const position = h('span', { class: 'position hidden', role: 'status', 'aria-label': 'Song position' });

  const master = createSlider({ label: 'Master', min: MIN_VOLUME_DB, max: MAX_VOLUME_DB, step: 1, value: controller.masterDb, format: formatDb,
    onChange: (db) => controller.setMasterVolume(db) });
  const meter = createMeter({ vertical: false, label: 'Master level' });
  meters.watch('master', meter.set);
  const masterGroup = h('div', { class: 'master-group' }, master.element, meter.element);

  const element = h('header', { class: 'topbar' },
    h('div', { class: 'brand' }, logo(), h('span', { text: 'Synth Lab' })),
    playButton, tempo, key, performance, position, h('span', { class: 'spacer' }), masterGroup);

  return {
    element,
    refresh() {
      if (document.activeElement !== bpmInput) bpmInput.value = String(controller.bpm);
      root.set(controller.key.root);
      scale.set(controller.key.scaleType);
      master.set(controller.masterDb);
      intensity.set(controller.intensity);
      swing.set(controller.swing);
    },
    setPosition(next) {
      position.classList.toggle('hidden', next === null);
      if (next) position.textContent = `Section ${next.section + 1}/${next.sections} · Bar ${next.barInSection + 1}/${next.sectionBars}`;
    },
    setPlaying(playing) {
      playButton.setAttribute('aria-pressed', String(playing));
      playButton.querySelector('.play-text').textContent = playing ? 'Stop' : 'Play';
    },
  };
}
