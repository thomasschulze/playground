import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PARAM_GROUPS, PARAM_DEFS, defaultParams, sanitizeParams, valueToPosition, positionToValue, randomizeParams,
} from '../src/domain/synth-params.js';
import { PRESET_NAMES, presetParams } from '../src/domain/presets.js';
import { createRng } from '../src/domain/rng.js';
import { toVoiceOptions, toEffectSettings } from '../src/audio/synth-mapping.js';

test('schema: unique keys, sane defaults inside their ranges', () => {
  const keys = PARAM_GROUPS.flatMap((g) => g.params.map((p) => p.key));
  assert.equal(new Set(keys).size, keys.length);
  for (const def of Object.values(PARAM_DEFS)) {
    if (def.kind === 'range') {
      assert.ok(def.default >= def.min && def.default <= def.max, def.key);
      assert.ok(def.step > 0, def.key);
      if (def.randomizeWindow) assert.ok(def.randomizeWindow[0] >= 0 && def.randomizeWindow[1] <= 1 && def.randomizeWindow[0] <= def.randomizeWindow[1], def.key);
      if (def.randomMax !== undefined) assert.ok(def.randomMax >= def.min && def.randomMax <= def.max, def.key);
    } else {
      assert.ok(def.options.includes(def.default), def.key);
      for (const o of def.randomOptions ?? []) assert.ok(def.options.includes(o), def.key);
    }
  }
});

test('sanitizeParams fills defaults, clamps, rejects bad selects, drops unknown keys', () => {
  const p = sanitizeParams({ cutoff: 1e9, attack: -5, oscType: 'noise', filterRolloff: -24, bogus: 1, sustain: 'abc' });
  assert.equal(p.cutoff, 18000);
  assert.equal(p.attack, 0.001);
  assert.equal(p.oscType, 'sawtooth');
  assert.equal(p.filterRolloff, -24);
  assert.equal(p.sustain, PARAM_DEFS.sustain.default);
  assert.ok(!('bogus' in p));
  assert.deepEqual(sanitizeParams(), defaultParams());
  assert.deepEqual(sanitizeParams(sanitizeParams({ cutoff: 500 })), sanitizeParams({ cutoff: 500 }));
});

test('slider position <-> value round trip, monotonic log curve, symmetric clamping', () => {
  const cutoff = PARAM_DEFS.cutoff;
  assert.equal(positionToValue(cutoff, 0), 20);
  assert.equal(positionToValue(cutoff, 1), 18000);
  assert.ok(Math.abs(valueToPosition(cutoff, positionToValue(cutoff, 0.5)) - 0.5) < 0.01);
  const volume = PARAM_DEFS.volume;
  assert.equal(positionToValue(volume, valueToPosition(volume, -8)), -8);
  let previous = -Infinity;
  for (let i = 0; i <= 10; i++) {
    const v = positionToValue(cutoff, i / 10);
    assert.ok(v >= previous); previous = v;
  }
  for (const def of [cutoff, volume]) {
    assert.equal(valueToPosition(def, def.max * 10), 1);
    assert.equal(valueToPosition(def, def.min - 10), 0);
    assert.equal(positionToValue(def, 5), def.max);
    assert.equal(positionToValue(def, -5), def.min);
  }
});

test('randomizeParams is valid, deterministic, varies, honours randomMax and randomOptions', () => {
  const a = randomizeParams(createRng(1));
  assert.deepEqual(a, randomizeParams(createRng(1)));
  assert.notDeepEqual(a, randomizeParams(createRng(2)));
  assert.deepEqual(a, sanitizeParams(a));
  let sawUnison3 = false;
  for (let seed = 1; seed < 60; seed++) {
    const p = randomizeParams(createRng(seed));
    assert.ok(p.cutoff >= 100, 'cutoff stays audible');
    assert.equal(p.filterType, 'lowpass', 'random sounds never lose their low end to a highpass');
    assert.ok(p.unison <= PARAM_DEFS.unison.randomMax, 'unison capped by randomMax');
    sawUnison3 ||= p.unison === 3;
    assert.ok(p.volume === -8 || (p.volume > -20 && p.volume < 0));
  }
  assert.ok(sawUnison3, 'the cap is reachable, not just always smaller');
});

test('presets: at least five, valid, distinct; unknown names throw', () => {
  assert.ok(PRESET_NAMES.length >= 5);
  const serialized = PRESET_NAMES.map((n) => JSON.stringify(presetParams(n)));
  assert.equal(new Set(serialized).size, PRESET_NAMES.length);
  for (const name of PRESET_NAMES) assert.deepEqual(presetParams(name), sanitizeParams(presetParams(name)));
  assert.throws(() => presetParams('Typo'), RangeError);
});

test('mapping: unison switches to fat oscillators; effects map their wet levels', () => {
  const single = toVoiceOptions(defaultParams());
  assert.deepEqual(single.oscillator, { type: 'sawtooth' });
  const fat = toVoiceOptions({ ...defaultParams(), unison: 3, spread: 30, oscType: 'square' });
  assert.deepEqual(fat.oscillator, { type: 'fatsquare', count: 3, spread: 30 });
  assert.equal(single.filterEnvelope.baseFrequency, defaultParams().cutoff);
  assert.equal(single.filter.Q, defaultParams().resonance);
  const fx = toEffectSettings({ ...defaultParams(), vibratoDepth: 0, reverbMix: 0.4, volume: -3 });
  assert.equal(fx.vibrato.wet, 0);
  assert.equal(fx.reverb.wet, 0.4);
  assert.equal(fx.master.volume, -3);
  assert.equal(toEffectSettings({ ...defaultParams(), vibratoDepth: 0.2 }).vibrato.wet, 1);
});
