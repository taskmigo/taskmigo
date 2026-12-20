// @vitest-environment jsdom

import { beforeEach, expect, test, vi } from "vitest";

import { localPreference } from "./local-preference";

beforeEach(() => localStorage.clear());

test(
  "reads the stored choice, falls back for unknown values and notifies subscribers",
  { meta: { requirement: ["WORKSPACE-UI-0002"], issue: [] } },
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
