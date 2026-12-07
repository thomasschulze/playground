// The Strudel face of an instrument: a code editor that drives the voice instead of the step grid.
// `gain` 1 is an accented note. The last working pattern keeps playing while the code is broken.

import { h } from './dom.js';
import { createSelect } from './controls.js';
import { STRUDEL_EXAMPLES } from '../sources/strudel-examples.js';

/**
 * @param {{id: string, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createStrudelEditor({ id, controller }) {
  const editor = h('textarea', { class: 'code', spellcheck: false, rows: 7, 'aria-label': 'Strudel code' });
  const status = h('p', { class: 'status', role: 'status' });
  let evaluatedOnce = false;

  async function evaluate() {
    evaluatedOnce = true;
    status.className = 'status';
    status.textContent = 'Evaluating…';
    const result = await controller.evaluateCode(id);
    if (result.ok) {
      status.textContent = 'Pattern loaded.';
    } else {
      status.className = 'status error';
      status.textContent = `${result.error} — still playing the previous pattern.`;
    }
  }

  editor.addEventListener('input', () => controller.setCode(id, editor.value));
  editor.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      evaluate();
    }
  });

  const examples = createSelect({
    label: 'Examples', compact: true, value: '',
    options: [{ id: '', label: 'Choose…' }, ...Object.keys(STRUDEL_EXAMPLES).map((name) => ({ id: name, label: name }))],
    onChange: (name) => {
      if (!name) return;
      controller.setCode(id, STRUDEL_EXAMPLES[name]);
      examples.set('');
      evaluate();
    },
  });

  const element = h('div', { class: 'strudel' },
    h('div', { class: 'toolbar' },
      h('button', { type: 'button', class: 'btn primary', text: 'Evaluate', title: 'Ctrl+Enter', onClick: evaluate }),
      h('button', { type: 'button', class: 'btn', text: 'From steps', title: 'Write the step pattern as Strudel code',
        onClick: () => { controller.stepsToCode(id); evaluate(); } }),
      examples.element,
      h('a', { class: 'link', href: 'https://strudel.cc/learn/', target: '_blank', rel: 'noreferrer', text: 'Strudel docs' })),
    editor, status);

  return {
    element,
    /** Shows the code of the instrument; evaluates it the first time Strudel mode is showing. */
    refresh() {
      const { code, source } = controller.instrument(id);
      if (editor.value !== code && document.activeElement !== editor) editor.value = code;
      if (source === 'strudel' && !evaluatedOnce) evaluate();
    },
  };
}
