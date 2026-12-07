// A minimal publish/subscribe helper shared by the stores and the controller.

/** @returns {{subscribe: (listener: Function) => (() => void), emit: (...args: any[]) => void}} */
export function createEmitter() {
  const listeners = new Set();
  return {
    /** @returns {() => void} unsubscribe */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Calls every listener, even when one throws; the first error is rethrown afterwards so it is not lost. */
    emit(...args) {
      const errors = [];
      for (const listener of [...listeners]) {
        try {
          listener(...args);
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length > 0) throw errors[0];
    },
  };
}
