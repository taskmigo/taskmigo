import type { TraversalTracker } from "./traversal-tracker.ts";

const key = "taskmigoPosition";

function read() {
  const value = (history.state as Record<string, unknown> | null)?.[key];

  return typeof value === "number" ? value : undefined;
}

/**
 * Numbers the history entries as they are written. The router keeps the history methods that it finds, so create this
 * before the router starts.
 *
 * Fallback for Safari before 26.2 and Firefox before 147, which lack the Navigation API. Delete this file when
 * `client/.browserslistrc` no longer lists those versions.
 */
export function createNumberedEntriesTracker(): TraversalTracker {
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  // A reloaded document keeps the entries that it had.
  let position = read() ?? 0;
  const numbered = (data: unknown) => ({ ...(data as object | undefined), [key]: position });

  history.pushState = (data, unused, url) => {
    position += 1;
    push(numbered(data), unused, url);
  };

  history.replaceState = (data, unused, url) => replace(numbered(data), unused, url);

  return {
    measure() {
      const reached = read();

      if (reached === undefined) {
        return;
      }
      const distance = reached - position;
      position = reached;

      return distance;
    },
  };
}
