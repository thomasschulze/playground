// Tiny DOM helpers shared by the views.
//
// UI conventions (every file in ui/ follows them):
//  - `createXxx(deps)` returns `{ element, ...methods }`; `element` is appended by the parent view or by main.js.
//  - Callbacks are named `onXChange` (a value the user changed) or `onXRequest` (an action the user asked for) and fire ONLY
//    for user input. Programmatic methods (`set`, `refresh`, `setPlayhead`, ...) never fire them, so state can be pushed
//    into a control without feedback loops.
//  - Naming of verbs is LAYER-SCOPED. In ui/, `set*` only SHOWS a value (`createSlider(...).set(v)`, `header.setSongPosition(p)`)
//    and never fires a callback or touches the state. In app/ it is the other way round: `set*` on the models and the controller
//    (`controller.setBpm`, `track.setParams`, `ui.setView`) validates, changes the state, persists and announces an event;
//    `SessionState.set*` is the exception inside app/ - it stores silently and the controller announces. Pure functions that
//    return a changed copy (the form, the progression) are named `with*`.
//  - Error policy at this boundary: the UI hands the app values it built from the ParamDefs (so they are valid) and the app
//    setters are strict; a failure that is a bug (TypeError, RangeError) is not caught here, a failure the user caused (a bad
//    patch file, bad Strudel code) arrives as an `error` event and shows as a toast.
//  - Views read state from the AppController and redraw in `refresh()`; they never keep a second copy of it.
//  - Anything that adds window or document listeners returns `dispose()`.

const SVG_NS = 'http://www.w3.org/2000/svg';

function apply(el, props) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.setAttribute('class', value);
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (el.namespaceURI !== SVG_NS && key in el && key !== 'list' && key !== 'style') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
}

function append(el, children) {
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * Creates an element. `props` may hold attributes, `class`, `dataset`, `on*` handlers and `text`.
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {...(Node|string|null|undefined|false)} children
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  apply(el, props);
  return append(el, children);
}

/** Like `h`, for SVG elements. */
export function s(tag, props = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  apply(el, props);
  return append(el, children);
}

/** A <kbd> chip showing a shortcut. */
export const kbd = (text) => h('kbd', { text });
