// The page: header, sidebar, the instrument views, the song view and the mixer. It routes controller events to the views that
// show the changed state and owns nothing else.
//
// Refreshes are COALESCED: an event only marks what is out of date and a single animation frame redraws it. Some events come
// from the audio clock (a variation or evolve replaces a pattern at the start of a bar, the playhead moves every step), and the
// clock must never wait for the DOM; the frame also merges a burst (dragging a knob) into one redraw.

import { h } from './dom.js';
import { createHeader } from './header.js';
import { createSidebar } from './sidebar.js';
import { createInstrumentView } from './instrument-view.js';
import { createMixerView } from './mixer-view.js';
import { createSongView } from './song-view.js';
import { createShortcuts } from './shortcuts.js';
import { createToast } from './toast.js';
import { INSTRUMENT_IDS } from '../domain/instrument-definitions.js';
import { MIXER_VIEW, SONG_VIEW } from '../app/views.js';

/** Schedules `callback` for the next frame (or later); `cancel` takes back the handle. Injectable so tests can run frames by hand. */
const defaultFrames = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * @param {{controller: import('../app/app-controller.js').AppController, meters: import('./meter-loop.js').Meters,
 *   frames?: {request: (callback: () => void) => any, cancel: (handle: any) => void}}} deps
 * @returns {{element: HTMLElement, flush: () => void, dispose: () => void}}  `flush` redraws whatever is pending right now
 */
export function createAppShell({ controller, meters, frames = defaultFrames }) {
  const toast = createToast();
  const header = createHeader({ controller, meters });
  const shortcuts = createShortcuts({ controller });
  const sidebar = createSidebar({ controller, onSelectRequest: (view) => controller.ui.setView(view), onHelpRequest: shortcuts.toggleHelp });
  const instruments = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, createInstrumentView({ id, controller })]));
  const song = createSongView({ controller });
  const mixer = createMixerView({ controller, meters });

  const main = h('main', { class: 'main' }, ...INSTRUMENT_IDS.map((id) => instruments[id].element), song.element, mixer.element);
  const element = h('div', { class: 'shell' }, header.element, sidebar.element, main, shortcuts.element, toast.element);

  function showView(view) {
    for (const id of INSTRUMENT_IDS) instruments[id].element.classList.toggle('hidden', id !== view);
    song.element.classList.toggle('hidden', view !== SONG_VIEW);
    mixer.element.classList.toggle('hidden', view !== MIXER_VIEW);
    sidebar.setActive(view);
  }

  // ---- what is out of date, redrawn in one frame
  const dirty = { header: false, song: false, sidebar: false, mixer: false, instruments: new Set(), playhead: false };
  let latestPlayhead = null;
  let frame = null;

  function flush() {
    if (frame !== null) frames.cancel(frame);
    frame = null;
    if (dirty.header) header.refresh();
    if (dirty.song) song.refresh();
    for (const id of dirty.instruments) instruments[id].refresh();
    if (dirty.sidebar) sidebar.refresh();
    if (dirty.mixer) mixer.refresh();
    if (dirty.playhead) applyPlayhead(latestPlayhead);
    Object.assign(dirty, { header: false, song: false, sidebar: false, mixer: false, playhead: false });
    dirty.instruments.clear();
  }

  function markDirty(...parts) {
    for (const part of parts) {
      if (part === 'all-instruments') INSTRUMENT_IDS.forEach((id) => dirty.instruments.add(id));
      else dirty[part] = true;
    }
    if (frame === null) frame = frames.request(flush);
  }

  /** `playhead` is the step within the bar, the bar counted from the start of playback and the place in the form; null when playback stopped. */
  function applyPlayhead(playhead) {
    header.setSongPosition(playhead?.song ?? null);
    song.setSongPosition(playhead?.song ?? null);
    sidebar.setPlayhead(playhead);
    for (const id of INSTRUMENT_IDS) instruments[id].setPlayhead(playhead);
  }

  const onEvent = (event) => {
    switch (event.type) {
      case 'playing':
        header.setPlaying(event.playing);
        break;
      case 'playhead':
        latestPlayhead = event.playhead;
        markDirty('playhead');
        break;
      case 'bpm':
        // The tempo changes the readouts of synced effects.
        markDirty('header', 'all-instruments');
        break;
      case 'master':
        markDirty('header', 'mixer');
        break;
      case 'key':
      case 'progression':
        markDirty('header', 'song', 'all-instruments', 'sidebar');
        break;
      case 'intensity':
      case 'swing':
        markDirty('header', 'song');
        break;
      case 'form':
        markDirty('song');
        break;
      case 'view':
        showView(event.view);
        break;
      case 'face':
      case 'advanced':
        dirty.instruments.add(event.id);
        markDirty();
        break;
      case 'instrument':
        dirty.instruments.add(event.id);
        markDirty(...(event.part === 'pattern' ? ['sidebar'] : []), ...(event.part === 'mixer' || event.part === 'fx' ? ['mixer'] : []));
        break;
      case 'error':
        toast.show(event.message);
        break;
    }
  };
  const unsubscribe = controller.subscribe(onEvent);

  header.refresh();
  sidebar.refresh();
  showView(controller.ui.view);

  return {
    element,
    flush,
    dispose() {
      unsubscribe();
      if (frame !== null) frames.cancel(frame);
      frame = null;
      shortcuts.dispose();
      header.dispose();
      mixer.dispose();
      toast.dispose();
    },
  };
}
