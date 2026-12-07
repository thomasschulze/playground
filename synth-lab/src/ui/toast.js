// A transient error message at the bottom of the page.

import { h } from './dom.js';

const VISIBLE_MS = 5000;

/** @returns {{element: HTMLElement, show: (message: string) => void, dispose: () => void}} */
export function createToast() {
  const element = h('div', { class: 'toast hidden', role: 'alert' });
  let timer = null;
  return {
    element,
    show(message) {
      element.textContent = message;
      element.classList.remove('hidden');
      clearTimeout(timer);
      timer = setTimeout(() => element.classList.add('hidden'), VISIBLE_MS);
    },
    dispose() {
      clearTimeout(timer);
      timer = null;
    },
  };
}
