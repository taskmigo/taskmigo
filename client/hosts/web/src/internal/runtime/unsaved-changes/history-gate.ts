"use client";

/** Returns true when the traversal must wait. `proceed` repeats it later. */
type Gate = (proceed: () => void) => boolean;

let gate: Gate | undefined;
/** The place of the shown page among the history entries. */
let position = 0;
let returning = false;

/** Follows the position with the Navigation API. Returns how to read the position that a traversal reached. */
function followNavigation({ navigation }: typeof globalThis) {
  const read = () => navigation.currentEntry?.index;
  position = read() ?? 0;

  navigation.addEventListener("currententrychange", ({ navigationType }) => {
    // A traversal is measured when the router would hear of it.
    if (navigationType !== "traverse") {
      position = read() ?? position;
    }
  });

  return read;
}

/**
 * Fallback for Safari before 26.2 and Firefox before 147, which lack the Navigation API: numbers the history entries.
 * Remove it when `client/.browserslistrc` no longer lists those versions.
 */
function numberEntries() {
  const key = "taskmigoPosition";
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  const numbered = (data: unknown) => ({ ...(data as object | undefined), [key]: position });

  const read = () => {
    const value = (history.state as Record<string, unknown> | null)?.[key];

    return typeof value === "number" ? value : undefined;
  };

  // A reloaded document keeps the entries that it had.
  position = read() ?? 0;

  history.pushState = (data, unused, url) => {
    position += 1;
    push(numbered(data), unused, url);
  };

  history.replaceState = (data, unused, url) => replace(numbered(data), unused, url);

  return read;
}

/**
 * Next.js cannot block Back and Forward. Browsers call the window's `popstate` listeners in the order they were added,
 * and the router keeps the history methods that it finds, so this must run before the router starts.
 * `instrumentation-client.ts` imports this module for that reason.
 */
if (typeof document !== "undefined") {
  const readPosition = "navigation" in globalThis ? followNavigation(globalThis) : numberEntries();

  globalThis.addEventListener("popstate", (event) => {
    const reached = readPosition();

    if (reached === undefined) {
      return;
    }
    const distance = reached - position;
    position = reached;

    // The router did not write an entry without state, such as one for a `#fragment`, and does not leave the page for it.
    if (!event.state) {
      return;
    }
    if (returning) {
      returning = false;
      event.stopImmediatePropagation();

      return;
    }
    if (distance === 0 || !gate?.(() => history.go(distance))) {
      return;
    }
    // The address has changed but the router has not seen it: return to the entry of the page that is still shown.
    event.stopImmediatePropagation();
    returning = true;
    history.go(-distance);
  });
}

/** Lets one gate hold Back and Forward until the returned function is called. */
export function holdTraversals(next: Gate) {
  gate = next;

  return () => {
    if (gate === next) {
      gate = undefined;
    }
  };
}
