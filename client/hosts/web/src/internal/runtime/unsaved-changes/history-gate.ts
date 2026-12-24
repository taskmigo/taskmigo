"use client";

import { createNavigationApiTracker } from "./navigation-api-tracker.ts";
import { createNumberedEntriesTracker } from "./numbered-entries-tracker.ts";
import type { TraversalTracker } from "./traversal-tracker.ts";

/** Returns true when the traversal must wait. `proceed` repeats it later. */
type Gate = (proceed: () => void) => boolean;

let gate: Gate | undefined;

function selectTracker(): TraversalTracker {
  return "navigation" in globalThis
    ? createNavigationApiTracker(globalThis.navigation)
    : createNumberedEntriesTracker();
}

function watchTraversals(tracker: TraversalTracker) {
  /** Entries between the browser's position and the page that is still shown. Not zero only while returning to it. */
  let away = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  globalThis.addEventListener("popstate", (event) => {
    const distance = tracker.measure();

    if (distance === undefined) {
      return;
    }
    if (away !== 0) {
      event.stopImmediatePropagation();
      away += distance;
      clearTimeout(retry);

      // #663: The user pressed Back or Forward again before the return ended. The return can still arrive or be dropped, so
      // correct the position only once the browser is quiet.
      if (away !== 0) {
        retry = setTimeout(() => history.go(-away), 100);
      }

      return;
    }

    // The router did not write an entry without state, such as one for a `#fragment`, and does not leave the page for it.
    if (distance === 0 || !event.state || !gate?.(() => history.go(distance))) {
      return;
    }
    // The address has changed but the router has not seen it: return to the entry of the page that is still shown.
    event.stopImmediatePropagation();
    away = distance;
    history.go(-distance);
  });
}

/**
 * Next.js cannot block Back and Forward. Browsers call the window's `popstate` listeners in the order they were added,
 * so this must run before the router starts. `instrumentation-client.ts` imports this module for that reason.
 */
if (typeof document !== "undefined") {
  watchTraversals(selectTracker());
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
