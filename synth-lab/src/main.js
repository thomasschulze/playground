// Composition root: constructs the collaborators, wires them together and appends the page. No logic lives here.

import '@fontsource-variable/inter';
import './style.css';
import * as Tone from 'tone';
import { MasterBus } from './audio/master-bus.js';
import { InstrumentChannel } from './audio/channel.js';
import { Player } from './audio/player.js';
import { createTrack } from './app/track.js';
import { SessionStore } from './app/session-store.js';
import { SongState } from './app/song-state.js';
import { AppController } from './app/app-controller.js';
import { createLocalStore } from './infra/local-store.js';
import { INSTRUMENT_IDS } from './domain/instrument-defaults.js';
import { createAppShell } from './ui/app-shell.js';
import { createMeterLoop } from './ui/meter-loop.js';

function bootstrap(root) {
  const session = new SessionStore({ storage: createLocalStore() });
  const initial = session.load();

  const song = new SongState(initial);
  const tracks = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, createTrack(id, initial.instruments[id], song)]));
  const master = new MasterBus(Tone, initial.masterDb);
  const channels = Object.fromEntries(INSTRUMENT_IDS.map((id) => {
    const { params, fx, mixer } = initial.instruments[id];
    return [id, new InstrumentChannel(Tone, master, { params, fx, mixer: { ...mixer, audible: true }, bpm: initial.bpm })];
  }));

  // The shell does not exist yet when the player is built; the callbacks reach it through this holder.
  const ui = { shell: null };
  const player = new Player(Tone, {
    onStep: (position) => ui.shell?.setPlayhead(position),
    onSourceError: (id, error) => ui.shell?.showError(`${tracks[id].instrument.name}: ${error.message}`),
    onEngineError: (id, error) => ui.shell?.showError(`${tracks[id].instrument.name}: ${error.message}`),
  });
  for (const id of INSTRUMENT_IDS) player.addTrack(id, tracks[id].source, channels[id]);

  const controller = new AppController({ player, tracks, channels, master, song, session, ensureAudio: () => Tone.start(), initial });
  const meters = createMeterLoop(() => controller.levels());
  ui.shell = createAppShell({ controller, meters });
  root.append(ui.shell.element);

  const onPageHide = (event) => {
    session.flush();
    if (event.persisted) return;
    meters.dispose();
    ui.shell.dispose();
    controller.dispose();
    player.dispose();
    INSTRUMENT_IDS.forEach((id) => channels[id].dispose());
    master.dispose();
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') session.flush(); });
}

bootstrap(document.getElementById('app'));
