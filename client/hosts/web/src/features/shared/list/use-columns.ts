import { useState, useSyncExternalStore } from "react";

const changeEvent = "taskmigo:list-columns";

function subscribe(notify: () => void) {
  globalThis.addEventListener("storage", notify);
  globalThis.addEventListener(changeEvent, notify);

  return () => {
    globalThis.removeEventListener("storage", notify);
    globalThis.removeEventListener(changeEvent, notify);
  };
}

function readSnapshot(key: string, fallback: string) {
  try {
    return globalThis.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Stored names follow `all` order; unknown names are dropped and corrupt values restore `defaults`. */
export function decodeColumns<C extends string>(snapshot: string, all: readonly C[], defaults: readonly C[]): C[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (Array.isArray(value)) {
      const stored = new Set<unknown>(value);

      return all.filter((column) => stored.has(column));
    }
  } catch {
    // Corrupt or obsolete preferences restore the default columns.
  }

  return [...defaults];
}

export function useColumns<C extends string>(storageKey: string, all: readonly C[], defaults: readonly C[]) {
  const defaultSnapshot = JSON.stringify(defaults);

  const snapshot = useSyncExternalStore(
    subscribe,
    () => readSnapshot(storageKey, defaultSnapshot),
    () => defaultSnapshot,
  );

  const [fallback, setFallback] = useState<string>();
  const visible = decodeColumns(fallback ?? snapshot, all, defaults);

  function update(next: readonly C[]) {
    const value = JSON.stringify(next);
    try {
      globalThis.localStorage.setItem(storageKey, value);
      setFallback(undefined);
      globalThis.dispatchEvent(new Event(changeEvent));
    } catch {
      setFallback(value);
    }
  }

  return { visible, update };
}

export type ColumnsModel<C extends string> = ReturnType<typeof useColumns<C>>;
