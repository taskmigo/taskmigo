import type { TraversalTracker } from "./traversal-tracker.ts";

/** Reads the position in the history from the browser. */
export function createNavigationApiTracker(navigation: Navigation): TraversalTracker {
  const read = () => navigation.currentEntry?.index;
  let position = read() ?? 0;

  navigation.addEventListener("currententrychange", ({ navigationType }) => {
    // `measure` accounts for traversals.
    if (navigationType !== "traverse") {
      position = read() ?? position;
    }
  });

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
