import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/sim/core/rng.js';
import { createNoise } from '../src/sim/core/noise.js';

test('rng is deterministic per seed', () => {
  const a = new Rng(1234);
  const b = new Rng(1234);
  const c = new Rng(4321);
  const sa = Array.from({ length: 50 }, () => a.next());
  const sb = Array.from({ length: 50 }, () => b.next());
  const sc = Array.from({ length: 50 }, () => c.next());
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
});

test('rng ranges are respected', () => {
  const r = new Rng(7);
  for (let i = 0; i < 2000; i++) {
    const f = r.next();
    assert.ok(f >= 0 && f < 1);
    const n = r.int(3, 6);
    assert.ok(n >= 3 && n <= 6 && Number.isInteger(n));
  }
  assert.equal(r.weighted([['a', 0], ['b', 1]]), 'b');
  assert.equal(r.weighted([]), null);
});

test('noise is deterministic and bounded', () => {
  const n1 = createNoise(9);
  const n2 = createNoise(9);
  for (let i = 0; i < 200; i++) {
    const v = n1.fbm(i * 0.37, i * 0.11);
    assert.equal(v, n2.fbm(i * 0.37, i * 0.11));
    assert.ok(v >= 0 && v < 1);
  }
});
