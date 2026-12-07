// The pure parts of the UI layer (the DOM itself is verified in a real browser, see README).

import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeUnit } from '../src/ui/knob.js';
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
