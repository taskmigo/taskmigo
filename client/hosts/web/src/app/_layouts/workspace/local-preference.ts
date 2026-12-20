/** A browser-local preference that components read without hydration mismatches. */
export function localPreference<Value extends string>(key: string, fallback: Value, allowed: readonly Value[]) {
  const listeners = new Set<() => void>();

  return {
    fallback,
    read: (): Value => {
      const stored = localStorage.getItem(key);

      return allowed.find((value) => value === stored) ?? fallback;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    store: (value: Value) => {
      localStorage.setItem(key, value);
      for (const listener of listeners) {
        listener();
      }
    },
  };
}
