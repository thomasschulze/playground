// The page: header, sidebar, the three instrument views, the song view and the mixer. It routes controller events to the
// views that show the changed state and owns nothing else.

import { h } from './dom.js';
import { createHeader } from './header.js';
import { createSidebar } from './sidebar.js';
import { createInstrumentView } from './instrument-view.js';
import { createMixerView } from './mixer-view.js';
import { createSongView } from './song-view.js';
import { createShortcuts } from './shortcuts.js';
import { createToast } from './toast.js';
import { INSTRUMENT_IDS } from '../domain/instrument-defaults.js';
import { MIXER_VIEW, SONG_VIEW } from '../app/session-store.js';

/**
 * @param {{controller: import('../app/app-controller.js').AppController, meters: {watch: (id: string, listener: (level: number) => void) => void}}} deps
 * @returns {{element: HTMLElement, setPlayhead: (position: {step: number, bar: number}|null) => void, showError: (message: string) => void, dispose: () => void}}
 */
export function createAppShell({ controller, meters }) {
  const toast = createToast();
  const header = createHeader({ controller, meters });
  const shortcuts = createShortcuts({ controller });
  const sidebar = createSidebar({ controller, onSelectRequest: (view) => controller.selectView(view), onHelpRequest: shortcuts.toggleHelp });
  const instruments = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, createInstrumentView({ id, controller, onError: toast.show })]));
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

  /** `position` is the step within the bar and the bar counted from the start of playback; null when playback stopped. */
  function setPlayhead(position) {
    const where = position === null ? null : controller.positionAt(position.bar);
    if (position !== null && where === null) {
      // a song that does not loop has reached its end
      controller.togglePlay();
      return;
    }
    header.setPosition(where);
    song.setPosition(where);
    sidebar.setPlayhead(position);
    for (const id of INSTRUMENT_IDS) instruments[id].setPlayhead(position);
  }

  const refreshInstruments = () => INSTRUMENT_IDS.forEach((id) => instruments[id].refresh());

  const onEvent = (event) => {
    switch (event.type) {
      case 'playing':
        header.setPlaying(event.playing);
        if (!event.playing) setPlayhead(null);
        break;
      case 'bpm':
      case 'master':
        header.refresh();
        // The tempo changes the readouts of synced effects.
        refreshInstruments();
        mixer.refresh();
        break;
      case 'key':
      case 'progression':
        header.refresh();
        song.refresh();
        refreshInstruments();
        sidebar.refresh();
        break;
      case 'intensity':
      case 'swing':
        header.refresh();
        song.refresh();
        break;
      case 'form':
        song.refresh();
        break;
      case 'view':
        showView(event.view);
        break;
      case 'instrument':
        instruments[event.id].refresh();
        if (event.part === 'pattern') sidebar.refresh();
        if (event.part === 'mixer' || event.part === 'fx') mixer.refresh();
        break;
      case 'error':
        toast.show(event.message);
        break;
    }
  };
  const unsubscribe = controller.subscribe(onEvent);

  header.refresh();
  sidebar.refresh();
  showView(controller.view);

  return {
    element,
    setPlayhead,
    showError: toast.show,
    dispose() {
      unsubscribe();
      shortcuts.dispose();
    },
  };
}
