// The mixer: one strip per instrument (sends, pan, meter, fader, mute, solo) plus the master strip. It shows the same state
// as the instrument views (the controller owns it), so a fader moved here moves there.

import { h } from './dom.js';
import { createKnob } from './knob.js';
import { createFader, createMeter } from './controls.js';
import { fxDef } from '../domain/fx-params.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { MIN_VOLUME_DB, MAX_VOLUME_DB, PAN_DEF } from '../domain/mixer-state.js';
import { instrumentColour } from './instrument-theme.js';

const formatDb = (db) => (db <= MIN_VOLUME_DB ? '−∞ dB' : `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db).toFixed(1)} dB`);
const formatPan = (pan) => (Math.abs(pan) < 0.005 ? 'C' : `${pan < 0 ? 'L' : 'R'}${Math.round(Math.abs(pan) * 100)}`);

/**
 * @param {{controller: import('../app/app-controller.js').AppController, meters: import('./meter-loop.js').Meters}} deps
 * @returns {{element: HTMLElement, refresh: () => void, dispose: () => void}}
 */
export function createMixerView({ controller, meters }) {
  const stopWatching = [];
  const watch = (id, listener) => stopWatching.push(meters.watch(id, listener));
  const strips = INSTRUMENT_IDS.map((id) => createStrip(id));
  const master = createMasterStrip();
  const element = h('section', { class: 'mixer-view', 'aria-label': 'Mixer' },
    h('header', { class: 'view-title' }, h('h1', { text: 'Mixer' }), h('span', { class: 'subtitle', text: 'Levels, pan and effect sends for every instrument' })),
    h('div', { class: 'strips' }, ...strips.map((s) => s.element), master.element));

  function createStrip(id) {
    const track = controller.track(id);
    const state = () => track.state;
    const initial = state();
    const name = track.name;
    const dot = h('span', { class: 'dot', 'aria-hidden': 'true' });
    const delaySend = createKnob({ def: fxDef('delaySend'), label: 'Delay', small: true, value: initial.fx.delaySend, onChange: (v) => track.instrument.setFx({ delaySend: v }) });
    const reverbSend = createKnob({ def: fxDef('reverbSend'), label: 'Reverb', small: true, value: initial.fx.reverbSend, onChange: (v) => track.instrument.setFx({ reverbSend: v }) });
    const pan = createKnob({ def: PAN_DEF, label: 'Pan', small: true, value: initial.mixer.pan, format: formatPan, onChange: (v) => track.instrument.setMixer({ pan: v }) });
    const readout = h('output', { class: 'db' });
    const fader = createFader({ label: `${name} volume`, min: MIN_VOLUME_DB, max: MAX_VOLUME_DB, value: initial.mixer.volumeDb, reset: 0, format: formatDb,
      onChange: (v) => track.instrument.setMixer({ volumeDb: v }) });
    const meter = createMeter({ label: `${name} level` });
    watch(id, meter.set);
    const mute = h('button', { type: 'button', class: 'chip-button mute', text: 'M', 'aria-label': `Mute ${name}`, onClick: () => track.instrument.setMixer({ mute: !state().mixer.mute }) });
    const solo = h('button', { type: 'button', class: 'chip-button solo', text: 'S', 'aria-label': `Solo ${name}`, onClick: () => track.instrument.setMixer({ solo: !state().mixer.solo }) });
    const element = h('div', { class: 'strip', dataset: { instrument: id } },
      h('header', { class: 'strip-head' }, dot, h('span', { text: name })),
      h('div', { class: 'strip-knobs' }, delaySend.element, reverbSend.element, pan.element),
      h('div', { class: 'strip-level' }, fader.element, meter.element),
      readout,
      h('div', { class: 'strip-buttons' }, mute, solo));
    element.style.setProperty('--inst', instrumentColour(id));
    return {
      element,
      refresh() {
        const s = state();
        delaySend.set(s.fx.delaySend);
        reverbSend.set(s.fx.reverbSend);
        pan.set(s.mixer.pan);
        fader.set(s.mixer.volumeDb);
        readout.textContent = formatDb(s.mixer.volumeDb);
        mute.setAttribute('aria-pressed', String(s.mixer.mute));
        solo.setAttribute('aria-pressed', String(s.mixer.solo));
      },
    };
  }

  function createMasterStrip() {
    const readout = h('output', { class: 'db' });
    const fader = createFader({ label: 'Master volume', min: MIN_VOLUME_DB, max: MAX_VOLUME_DB, value: controller.masterDb, reset: 0, format: formatDb,
      onChange: (v) => controller.setMasterVolume(v) });
    const meter = createMeter({ label: 'Master level' });
    watch('master', meter.set);
    const element = h('div', { class: 'strip master' },
      h('header', { class: 'strip-head' }, h('span', { text: 'Master' })),
      h('div', { class: 'strip-knobs spacer-knobs' }),
      h('div', { class: 'strip-level' }, fader.element, meter.element),
      readout);
    return { element, refresh() { fader.set(controller.masterDb); readout.textContent = formatDb(controller.masterDb); } };
  }

  function refresh() {
    strips.forEach((strip) => strip.refresh());
    master.refresh();
  }

  refresh();
  return { element, refresh, dispose: () => stopWatching.forEach((stop) => stop()) };
}
