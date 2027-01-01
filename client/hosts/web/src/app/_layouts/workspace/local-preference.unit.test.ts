// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { localPreference } from "./local-preference";
import { Features } from "../../../../../../test/tags";

/** Newer Node runtimes expose an unusable `localStorage` global, so the test supplies its own. */
beforeEach(() => {
  const values = new Map<string, string>();

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

test(
  "reads the stored choice, falls back for unknown values and notifies subscribers",
  { tags: [Features.General], meta: { requirement: ["WORKSPACE-UI-0002"] } },
  () => {
    const preference = localPreference("page-width", "container", ["container", "fluid"]);
    const listener = vi.fn();
    const unsubscribe = preference.subscribe(listener);

    expect(preference.read()).toBe("container");

    preference.store("fluid");
    expect(preference.read()).toBe("fluid");
    expect(localStorage.getItem("page-width")).toBe("fluid");
    expect(listener).toHaveBeenCalledTimes(1);

    localStorage.setItem("page-width", "unknown");
    expect(preference.read()).toBe("container");

    unsubscribe();
    preference.store("container");
    expect(listener).toHaveBeenCalledTimes(1);
  },
);
