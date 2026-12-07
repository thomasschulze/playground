// Tiny DOM helpers shared by the panels.
//
// Panel conventions (every file in ui/ follows them):
//  - `createXPanel(deps)` returns `{ element, ...methods }`; `element` is appended by main.js.
//  - Callbacks are named `onXChange` (a value the user changed), `onXRequest` (an action the user asked for) or
//    `onXToggle`. They fire ONLY for user input.
//  - Programmatic methods (`setPlaying`, `setPlayhead`, `loadCode`, ...) never fire those callbacks,
//    so state can be pushed into a panel without feedback loops.
//  - Panels with window-level listeners return `dispose()`.

/**
 * Creates an element. `props` may hold attributes, `class`, `dataset`, `on*` handlers and `text`.
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {...(Node|string|null|undefined|false)} children
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in el && key !== 'list') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** A labelled section card. */
export function panel(title, ...content) {
  return h('section', { class: 'panel' }, h('h2', { text: title }), ...content);
}

/** Labelled <select> from [value,label] pairs. `onChange` gets the chosen value as a string. Returns the <label>. */
export function labelledSelect(label, options, value, onChange) {
  const select = h('select', { onChange: () => onChange(select.value) },
    options.map(([v, text]) => h('option', { value: v, text, selected: String(v) === String(value) })));
  return h('label', { class: 'field' }, h('span', { text: label }), select);
}

/** Labelled range slider with a value readout. `onInput` gets the number while dragging. Returns the <label>. */
export function labelledSlider(label, { min, max, step, value }, format, onInput) {
  const output = h('output', { text: format(value) });
  const input = h('input', { type: 'range', min, max, step, value });
  input.addEventListener('input', () => {
    const v = Number(input.value);
    output.textContent = format(v);
    onInput(v);
  });
  return h('label', { class: 'field inline' }, h('span', { text: label }), input, output);
}
