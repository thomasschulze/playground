// The pure parts of the UI layer (the DOM itself is verified in a real browser, see README).

import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeUnit, toNormalized, fromNormalized } from '../src/ui/knob.js';
import { INSTRUMENT_COLOURS, instrumentColour } from '../src/ui/instrument-theme.js';
import { INSTRUMENT_IDS } from '../src/domain/instrument-definitions.js';
import { SYNTH_PARAMS } from '../src/domain/synth-params.js';
import { meterDisplay } from '../src/ui/controls.js';

test('nudgeUnit: small and coarse steps, clamped to the knob travel', () => {
  assert.ok(Math.abs(nudgeUnit(0.5, 1) - 0.52) < 1e-12);
  assert.ok(Math.abs(nudgeUnit(0.5, -1) - 0.48) < 1e-12);
  assert.ok(Math.abs(nudgeUnit(0.5, 1, true) - 0.6) < 1e-12);
  assert.equal(nudgeUnit(0.99, 1, true), 1);
  assert.equal(nudgeUnit(0.01, -1, true), 0);
});

test('meterDisplay: silence is empty, full scale is full, quiet signals are lifted and out-of-range values are clamped', () => {
  assert.equal(meterDisplay(0), 0);
  assert.equal(meterDisplay(1), 1);
  assert.ok(meterDisplay(0.04) > 0.15, 'a quiet signal is still visible');
  assert.ok(meterDisplay(0.25) < meterDisplay(0.5), 'monotonic');
  assert.equal(meterDisplay(3), 1);
  assert.equal(meterDisplay(-1), 0);
});

test('knob mapping: toNormalized and fromNormalized are inverse, linear or logarithmic, and clamp', () => {
  const linear = { min: 0, max: 10, scale: 'linear' };
  const log = { min: 100, max: 10000, scale: 'log' };
  assert.equal(toNormalized(linear, 5), 0.5);
  assert.equal(fromNormalized(linear, 0.25), 2.5);
  assert.ok(Math.abs(toNormalized(log, 1000) - 0.5) < 1e-12, 'a log knob puts the geometric middle in the middle');
  assert.ok(Math.abs(fromNormalized(log, 0.5) - 1000) < 1e-9);
  for (const def of [linear, log]) {
    for (const u of [0, 0.1, 0.5, 0.9, 1]) assert.ok(Math.abs(toNormalized(def, fromNormalized(def, u)) - u) < 1e-12);
    assert.equal(toNormalized(def, def.max * 10), 1);
    assert.equal(fromNormalized(def, -3), def.min);
    assert.equal(fromNormalized(def, 3), def.max);
  }
  const real = SYNTH_PARAMS.find((def) => def.kind === 'range' && def.scale === 'log');
  assert.ok(real, 'the synth has a logarithmic knob');
  assert.ok(Math.abs(fromNormalized(real, toNormalized(real, real.default)) - real.default) < 1e-6);
});

test('every instrument has a colour, and an unknown one a fallback', () => {
  assert.deepEqual(Object.keys(INSTRUMENT_COLOURS).sort(), [...INSTRUMENT_IDS].sort());
  assert.ok(INSTRUMENT_IDS.every((id) => /^#[0-9a-f]{6}$/i.test(instrumentColour(id))));
  assert.match(instrumentColour('kazoo'), /^#[0-9a-f]{6}$/i);
});
