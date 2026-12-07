// Strudel live-code panel: edit, evaluate, see errors. The last working pattern keeps playing when code is broken.

import { h, panel } from './dom.js';
import { STRUDEL_EXAMPLES } from '../sources/strudel-examples.js';

/**
 * @param {{
 *   source: import('../sources/strudel-source.js').StrudelSource,
 *   code: string,
 *   onCodeChange: (code: string) => void,
 * }} deps `onCodeChange` fires when the user edits the text or picks an example, not for `loadCode`
 * @returns {{element: HTMLElement, loadCode: (code: string) => Promise<{ok: true} | {ok: false, error: string}>}}
 */
export function createStrudelPanel({ source, code, onCodeChange }) {
  const editor = h('textarea', { class: 'code', spellcheck: false, rows: 6, 'aria-label': 'Strudel code', value: code });
  const status = h('p', { class: 'status', role: 'status' });

  async function evaluate() {
    status.className = 'status';
    status.textContent = 'Evaluating…';
    const result = await source.evaluate(editor.value);
    if (result.ok) {
      status.textContent = 'Pattern loaded.';
    } else {
      status.className = 'status error';
      status.textContent = `${result.error} — still playing the previous pattern.`;
    }
    return result;
  }

  editor.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      evaluate();
    }
  });
  editor.addEventListener('input', () => onCodeChange(editor.value));

  const examples = h('select', { 'aria-label': 'Examples', onChange: () => {
    if (!examples.value) return;
    editor.value = STRUDEL_EXAMPLES[examples.value];
    examples.value = '';
    onCodeChange(editor.value);
    evaluate();
  } },
  h('option', { value: '', text: 'Examples…' }),
  Object.keys(STRUDEL_EXAMPLES).map((name) => h('option', { value: name, text: name })));

  const toolbar = h('div', { class: 'toolbar' },
    h('button', { type: 'button', class: 'primary', text: 'Evaluate (Ctrl+Enter)', onClick: evaluate }),
    examples,
    h('a', { class: 'hint', href: 'https://strudel.cc/learn/', target: '_blank', rel: 'noreferrer', text: 'Strudel docs' }));

  return {
    element: panel('Strudel pattern', toolbar, editor, status),
    /** Puts code into the editor and evaluates it (programmatic: does not call `onCodeChange`). */
    loadCode(next) {
      editor.value = next;
      return evaluate();
    },
  };
}
