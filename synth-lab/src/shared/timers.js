// The one place that knows how to schedule a callback on the clock of the page. Injected wherever something is debounced,
// so tests can drive time by hand.

/**
 * @typedef {object} Timers
 * @property {(callback: () => void, ms: number) => any} schedule  runs `callback` once after `ms`; returns a handle
 * @property {(handle: any) => void} cancelTimer  forgets a handle returned by `schedule` (null and already-fired handles are fine)
 */

/** Arrow wrappers, not the bare globals: browsers throw "Illegal invocation" when setTimeout is called as a method. @type {Readonly<Timers>} */
export const defaultTimers = Object.freeze({
  schedule: (callback, ms) => setTimeout(callback, ms),
  cancelTimer: (handle) => clearTimeout(handle),
});
