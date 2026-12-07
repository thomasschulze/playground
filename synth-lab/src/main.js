// Composition root: constructs the collaborators, wires panels to the controller, appends the page. No logic lives here.

import * as Tone from 'tone';
import { SynthEngine } from './audio/synth-engine.js';
import { Player } from './audio/player.js';
import { StepPatternSource } from './sources/step-source.js';
import { StrudelSource } from './sources/strudel-source.js';
import { EvolvingSource } from './sources/evolving-source.js';
import { PatternStore } from './app/pattern-store.js';
import { SessionStore } from './app/session-store.js';
import { AppController } from './app/app-controller.js';
import { EvolvePolicy } from './app/evolve-policy.js';
import { createLocalStore } from './infra/local-store.js';
import { SOURCE_IDS, SOURCE_ID_LIST } from './domain/source-ids.js';
import { h } from './ui/dom.js';
import { createToast } from './ui/toast.js';
import { createTransportPanel } from './ui/transport-panel.js';
import { createSynthPanel } from './ui/synth-panel.js';
import { createSequencerPanel } from './ui/sequencer-panel.js';
import { createStrudelPanel } from './ui/strudel-panel.js';
import { createGeneratorPanel } from './ui/generator-panel.js';
import { createArrangementPanel } from './ui/arrangement-panel.js';
import { createKeyboardPanel } from './ui/keyboard-panel.js';

function bootstrap(root) {
  const session = new SessionStore({ storage: createLocalStore() });
  const initial = session.load();
  const toast = createToast();
  const ensureAudio = () => Tone.start();

  // audio and note sources
  const engine = new SynthEngine(Tone, initial.params);
  const patternStore = new PatternStore(initial.pattern);
  const evolvePolicy = new EvolvePolicy({ patternStore, key: initial.generator });
  const sequencerSource = new EvolvingSource(new StepPatternSource(patternStore), {
    evolve: () => evolvePolicy.evolve(),
    everyBars: evolvePolicy.everyBars,
    enabled: initial.evolve,
  });
  const sources = { [SOURCE_IDS.SEQUENCER]: sequencerSource, [SOURCE_IDS.STRUDEL]: new StrudelSource() };
  const player = new Player(Tone, engine, {
    onStep: ({ step }) => sequencer.setPlayhead(step),
    onSourceError: (id, error) => toast.show(`${id}: ${error.message}`),
    onEngineError: (error) => toast.show(`Sound engine: ${error.message}`),
  });
  player.setBpm(initial.bpm);
  for (const id of SOURCE_ID_LIST) player.addSource(id, sources[id], initial.enabled[id]);

  const controller = new AppController({ player, engine, patternStore, evolving: sequencerSource, evolvePolicy, session, ensureAudio, initial });

  // panels
  const transport = createTransportPanel({
    bpm: initial.bpm,
    enabled: initial.enabled,
    onPlayToggle: () => controller.togglePlay(),
    onBpmChange: (bpm) => controller.setBpm(bpm),
    onSourceEnabledChange: (id, enabled) => controller.setSourceEnabled(id, enabled),
  });
  const synth = createSynthPanel({
    params: initial.params,
    presetName: initial.presetName,
    onParamsChange: (params, presetName) => controller.setSynthParams(params, presetName),
    onError: toast.show,
  });
  const sequencer = createSequencerPanel({
    patternStore,
    getRowNotes: () => controller.rowNotes(),
    getRoot: () => controller.generatorRoot,
    onAuditionRequest: (note) => controller.auditionNote(note),
    subscribe: (listener) => controller.subscribe(listener),
  });
  const strudel = createStrudelPanel({
    source: sources[SOURCE_IDS.STRUDEL],
    code: initial.code,
    onCodeChange: (code) => controller.noteCodeEdited(code),
  });
  const generator = createGeneratorPanel({
    options: initial.generator,
    onOptionsChange: (options) => controller.setGeneratorOptions(options),
    onGenerateRequest: (request) => controller.generate(request),
  });
  const arrangement = createArrangementPanel({
    evolve: initial.evolve,
    everyBars: evolvePolicy.everyBars,
    onProgressionRequest: (request) => controller.generateProgressionCode(request),
    onEvolveChange: (enabled) => controller.setEvolve(enabled),
  });
  const keyboard = createKeyboardPanel({ engine, ensureAudio, onError: toast.show });

  // controller events -> panels (panels never notify for these, see ui/dom.js)
  controller.subscribe((event) => {
    if (event.type === 'playing') {
      transport.setPlaying(event.playing);
      if (!event.playing) sequencer.setPlayhead(null);
    } else if (event.type === 'sourceEnabled') {
      transport.setSourceEnabled(event.id, event.enabled);
    } else if (event.type === 'strudelCode') {
      strudel.loadCode(event.code);
    } else if (event.type === 'error') {
      toast.show(event.message);
    }
  });

  root.append(
    transport.element,
    h('main', { class: 'layout' },
      h('div', { class: 'col' }, synth.element),
      h('div', { class: 'col' }, sequencer.element, strudel.element, generator.element, arrangement.element, keyboard.element)),
    toast.element,
  );

  strudel.loadCode(initial.code);

  // Leaving the page: write any change still inside the save debounce. A page that may come back from the
  // back/forward cache (`persisted`) keeps working, so it is not torn down.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') session.flush(); });
  window.addEventListener('pagehide', (event) => {
    session.flush();
    if (event.persisted) return;
    keyboard.dispose();
    sequencer.dispose();
    controller.dispose();
    player.dispose();
  });
}

bootstrap(document.querySelector('#app'));
