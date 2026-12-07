import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickJsonFile } from '../src/ui/file-io.js';

/** A just-enough `document` for pickJsonFile: an <input> that records listeners and lets the test fire them. */
function fakeFilePicker() {
  const listeners = {};
  const input = {
    files: [],
    addEventListener: (type, fn) => { listeners[type] = fn; },
    click() {},
  };
  const previous = globalThis.document;
  globalThis.document = { createElement: () => input };
  return { input, fire: (type) => listeners[type](), restore: () => { globalThis.document = previous; } };
}

test('pickJsonFile: cancelling the dialog resolves null instead of failing', async () => {
  const picker = fakeFilePicker();
  try {
    const result = pickJsonFile();
    picker.fire('cancel');
    assert.equal(await result, null);
  } finally {
    picker.restore();
  }
});

test('pickJsonFile: no file chosen resolves null, a JSON file is parsed, other text rejects', async () => {
  const picker = fakeFilePicker();
  try {
    let result = pickJsonFile();
    picker.fire('change');
    assert.equal(await result, null);

    result = pickJsonFile();
    picker.input.files = [{ text: async () => '{"format":"synth-lab-patch"}' }];
    picker.fire('change');
    assert.deepEqual(await result, { format: 'synth-lab-patch' });

    result = pickJsonFile();
    picker.input.files = [{ text: async () => 'not json' }];
    picker.fire('change');
    await assert.rejects(result, /not valid JSON/);
  } finally {
    picker.restore();
  }
});
