// Composition root: constructs the collaborators, wires them together and appends the page. No logic lives here.

import '@fontsource-variable/inter';
import './style.css';
import * as Tone from 'tone';
import { MasterBus } from './audio/master-bus.js';
import { InstrumentChannel } from './audio/channel.js';
import { Player } from './audio/player.js';
import { Track } from './app/track.js';
import { SessionStore, SESSION_STORAGE_KEY } from './app/session-store.js';
import { SessionState } from './app/session-state.js';
import { UiState } from './app/ui-state.js';
import { ChannelBinding } from './app/channel-binding.js';
import { AppController } from './app/app-controller.js';
import { createLocalStore } from './infra/local-store.js';
import { INSTRUMENT_IDS } from './domain/instrument-definitions.js';
import { channelMixes } from './domain/mixer-state.js';
import { createAppShell } from './ui/app-shell.js';
import { createMeterLoop } from './ui/meter-loop.js';

function bootstrap(root) {
  const store = new SessionStore({ storage: createLocalStore(SESSION_STORAGE_KEY) });
  const initial = store.load();

  const state = new SessionState(initial);
  const ui = new UiState(initial.ui);
  const tracks = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, new Track({ id, state: initial.instruments[id], song: state })]));
  const master = new MasterBus(Tone, state.masterDb);
  const mixes = channelMixes(INSTRUMENT_IDS.map((id) => initial.instruments[id].mixer));
  const channels = Object.fromEntries(INSTRUMENT_IDS.map((id, i) => {
    const { params, fx } = initial.instruments[id];
    return [id, new InstrumentChannel(Tone, master, { params, fx, mixer: mixes[i], bpm: state.bpm })];
  }));

  const player = new Player(Tone);
  for (const id of INSTRUMENT_IDS) player.addLane(id, { source: tracks[id].source, engine: channels[id], onBar: (bar) => tracks[id].onBar(bar) });

  const binding = new ChannelBinding({ tracks, channels, session: state });
  const controller = new AppController({ player, tracks, channels, master, binding, state, ui, store, ensureAudio: () => Tone.start() });
  const meters = createMeterLoop(() => controller.levels());
  const shell = createAppShell({ controller, meters });
  root.append(shell.element);
  controller.restore();

  const onPageHide = (event) => {
    store.flush();
    if (event.persisted) return;
    meters.dispose();
    shell.dispose();
    controller.dispose();
    binding.dispose();
    player.dispose();
    INSTRUMENT_IDS.forEach((id) => channels[id].dispose());
    master.dispose();
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.flush(); });
}

bootstrap(document.getElementById('app'));
