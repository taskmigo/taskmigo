import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createNavigationApiTracker } from "./navigation-api-tracker.ts";
import { createNumberedEntriesTracker } from "./numbered-entries-tracker.ts";
import type { TraversalTracker } from "./traversal-tracker.ts";
import { Browsers, Features } from "../../../../../../test/tags";

const start = location.href;
const native = "navigation" in globalThis;

const strategies = [
  { name: "Navigation API", supported: native, create: () => createNavigationApiTracker(globalThis.navigation) },
  { name: "numbered entries", supported: true, create: createNumberedEntriesTracker },
];

/** Moves in the history and returns the distance that the tracker reports for it. */
function traverse(tracker: TraversalTracker, distance: number) {
  return new Promise<number | undefined>((resolve) => {
    globalThis.addEventListener("popstate", () => resolve(tracker.measure()), { once: true });
    history.go(distance);
  });
}

function restoreHistory() {
  Reflect.deleteProperty(history, "pushState");
  Reflect.deleteProperty(history, "replaceState");
}

beforeEach(restoreHistory);

afterEach(() => {
  restoreHistory();
  history.replaceState(undefined, "", start);
});

// Every browser runs the numbered entries too, so the fallback is also proved where it is not used.
describe.for(strategies.filter(({ supported }) => supported))(
  "distance from $name",
  { tags: [Features.General, Browsers.Fine], meta: { requirement: ["WORKSPACE-UI-0007"] } },
  ({ create }) => {
    function openPages() {
      const tracker = create();
      history.replaceState({ page: "first" }, "", "/first");
      history.pushState({ page: "second" }, "", "/second");
      history.pushState({ page: "third" }, "", "/third");

      return tracker;
    }

    test("tells the direction and the number of entries", async () => {
      const tracker = openPages();

      expect(await traverse(tracker, -2)).toBe(-2);
      expect(await traverse(tracker, 1)).toBe(1);
      expect(await traverse(tracker, -1)).toBe(-1);
      expect(await traverse(tracker, 2)).toBe(2);
    });

    test("starts again from an entry in the middle when a page opens there", async () => {
      const tracker = openPages();
      await traverse(tracker, -1);
      history.pushState({ page: "other" }, "", "/other");

      expect(await traverse(tracker, -2)).toBe(-2);
      expect(await traverse(tracker, 2)).toBe(2);
      expect(location.pathname).toBe("/other");
    });

    test("does not count a replaced address", async () => {
      const tracker = openPages();
      history.replaceState({ page: "third" }, "", "/third?sort=title");

      expect(await traverse(tracker, -1)).toBe(-1);
    });

    test("continues after the page is reloaded", async () => {
      openPages();
      restoreHistory();
      // A reloaded document creates its own tracker in the history that is already there.
      const reloaded = create();

      expect(await traverse(reloaded, -1)).toBe(-1);
      expect(await traverse(reloaded, 1)).toBe(1);
    });

    test("keeps what the router stored in the entries", async () => {
      const tracker = openPages();
      expect(history.state).toMatchObject({ page: "third" });
      await traverse(tracker, -1);

      expect(history.state).toMatchObject({ page: "second" });
    });
  },
);
