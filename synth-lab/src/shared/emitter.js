// A minimal publish/subscribe helper shared by the model, the player and the controller.
//
// A listener that throws must never break the publisher (the publisher may be the audio clock) or the other listeners: each
// listener is called inside its own try/catch and a failure goes to `onListenerError` (default: the console).

const reportToConsole = (error) => console.error('Listener failed:', error);

/**
 * @param {{onListenerError?: (error: unknown) => void}} [options]
 * @returns {{subscribe: (listener: Function) => (() => void), emit: (...args: any[]) => void}}
 */
export function createEmitter({ onListenerError = reportToConsole } = {}) {
  const listeners = new Set();
  const report = (error) => {
    try {
      onListenerError(error);
    } catch (reportError) {
      reportToConsole(reportError); // the error handler itself failed: nothing else to fall back on
    }
  };
  return {
    /** @returns {() => void} unsubscribe */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Calls every listener with `args`, in subscription order. Never throws: a failing listener is reported and skipped. */
    emit(...args) {
      for (const listener of [...listeners]) {
        try {
          listener(...args);
        } catch (error) {
          report(error);
        }
      }
    },
  };
}
