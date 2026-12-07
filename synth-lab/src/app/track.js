// Builds the application side of one instrument: its model, generator, evolve policy and note sources, wired together.
// What the Player plays is `track.source`; the sound engine (a Channel) is supplied by the caller because it needs Tone.
//
// The chain of sources (outermost first): form and intensity gate -> Steps | Strudel switch -> evolve -> per-cycle variation -> step pattern.

import { Instrument } from './instrument.js';
import { PatternGenerator } from './pattern-generator.js';
import { EvolvePolicy } from './evolve-policy.js';
import { StepPatternSource } from '../sources/step-source.js';
import { StrudelSource } from '../sources/strudel-source.js';
import { EvolvingSource } from '../sources/evolving-source.js';
import { CycleSource } from '../sources/cycle-source.js';
import { GatedSource } from '../sources/gated-source.js';
import { SwitchingSource } from '../sources/switching-source.js';

/**
 * @typedef {object} Track
 * @property {Instrument} instrument
 * @property {PatternGenerator} generator
 * @property {EvolvePolicy} policy
 * @property {EvolvingSource} evolving   the step source, wrapped so the pattern can change by itself
 * @property {StrudelSource} strudel
 * @property {import('../domain/note-event.js').NoteSource} source  what the player queries: steps or Strudel, as selected, gated by form and intensity
 */

/**
 * @param {string} id
 * @param {import('../domain/instrument-defaults.js').InstrumentState} state
 * @param {import('./song-state.js').SongState} song
 * @returns {Track}
 */
export function createTrack(id, state, song) {
  const instrument = new Instrument(id, state);
  const generator = new PatternGenerator({ instrument, song });
  const policy = new EvolvePolicy({ instrument, song });
  const steps = new StepPatternSource(instrument.patternStore, () => instrument.state.generator);
  const cycles = new CycleSource(steps, { bars: () => instrument.patternStore.get().bars, onCycle: (cycle) => generator.onCycle(cycle) });
  const evolving = new EvolvingSource(cycles, { evolve: () => policy.evolve(), everyBars: state.evolve.everyBars, enabled: state.evolve.enabled });
  const strudel = new StrudelSource();
  const switching = new SwitchingSource({ steps: evolving, strudel }, () => instrument.state.source);
  const source = new GatedSource(switching, (bar) => song.isSounding(id, instrument.state.minIntensity, bar));
  return { instrument, generator, policy, evolving, strudel, source };
}
