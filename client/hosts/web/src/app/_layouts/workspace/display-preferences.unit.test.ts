// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  appearancePreference,
  restoreDisplayPreferences,
  setAppearance,
  setThemeColor,
  toggleAppearance,
} from "./display-preferences";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["WORKSPACE-UI-0002", "GENERAL-FR-0003"] };
const values = new Map<string, string>();

const transitions: {
  update: () => void;
  skipTransition: ReturnType<typeof vi.fn>;
  finish: () => void;
}[] = [];

let reducedMotion = false;
let systemDark = false;

beforeEach(() => {
  values.clear();
  transitions.length = 0;
  reducedMotion = false;
  systemDark = false;

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  });

  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : systemDark,
  }));

  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: (update: () => void) => {
      const { promise: finished, resolve: finish } = Promise.withResolvers<void>();
      const { promise: ready, reject } = Promise.withResolvers<void>();
      const skipTransition = vi.fn(() => reject(new Error("Skipped")));
      transitions.push({ update, skipTransition, finish });

      return { ready, updateCallbackDone: Promise.resolve(), finished, skipTransition };
    },
  });

  restoreDisplayPreferences();
});

afterEach(async () => {
  for (const transition of transitions) {
    transition.finish();
  }
  await Promise.resolve();
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
});

test(
  "[#637] the choice is persisted before the deferred snapshot applies the root",
  { tags: [Features.General], meta },
  async () => {
    setAppearance("dark");

    expect(transitions).toHaveLength(1);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(values.get("taskmigo-appearance")).toBe("dark");
    expect(document.documentElement.dataset["themeTransition"]).toBe("");

    transitions[0]?.update();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(values.get("taskmigo-appearance")).toBe("dark");

    transitions[0]?.finish();
    await Promise.resolve();
    expect(document.documentElement.dataset["themeTransition"]).toBeUndefined();
  },
);

test("[#637] two header toggles before capture return to light", { tags: [Features.General], meta }, () => {
  setAppearance("light");
  toggleAppearance();
  toggleAppearance();

  expect(transitions).toHaveLength(1);
  expect(transitions[0]?.skipTransition).toHaveBeenCalledOnce();
  transitions[0]?.update();

  expect(document.documentElement.classList.contains("light")).toBe(true);
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  expect(values.get("taskmigo-appearance")).toBe("light");
});

test.each(["appearance-first", "color-first"] as const)(
  "[#637] changes in both preferences survive a deferred callback (%s)",
  { tags: [Features.General], meta },
  async (order) => {
    if (order === "appearance-first") {
      setAppearance("dark");
      setThemeColor("blue");
    } else {
      setThemeColor("blue");
      setAppearance("dark");
    }

    expect(transitions).toHaveLength(2);
    expect(values.get("taskmigo-appearance")).toBe("dark");
    expect(values.get("taskmigo-theme-color")).toBe("blue");
    expect(transitions[0]?.skipTransition).toHaveBeenCalledOnce();
    transitions[1]?.update();
    transitions[0]?.update();
    transitions[0]?.finish();
    await Promise.resolve();

    const root = document.documentElement;
    expect(root.dataset["themeTransition"]).toBe("");
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.dataset["themeColor"]).toBe("blue");
    expect(values.get("taskmigo-appearance")).toBe("dark");
    expect(values.get("taskmigo-theme-color")).toBe("blue");
  },
);

test(
  "[#637] repeat choices and a visually identical System choice do not start another fade",
  { tags: [Features.General], meta },
  () => {
    setAppearance("light");
    setThemeColor("indigo");
    expect(transitions).toHaveLength(0);

    setAppearance("dark");

    setAppearance("dark");
    expect(transitions).toHaveLength(1);
    transitions[0]?.update();

    systemDark = true;
    setAppearance("system");
    expect(transitions).toHaveLength(1);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(values.get("taskmigo-appearance")).toBe("system");
  },
);

test(
  "[#637] restoration is immediate and System follows the device when toggled",
  { tags: [Features.General], meta },
  () => {
    values.set("taskmigo-appearance", "dark");
    values.set("taskmigo-theme-color", "blue");

    restoreDisplayPreferences();
    expect(transitions).toHaveLength(0);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset["themeColor"]).toBe("blue");

    systemDark = true;
    setAppearance("system");
    expect(transitions).toHaveLength(0);
    toggleAppearance();
    transitions[0]?.update();
    expect(document.documentElement.classList.contains("light")).toBe(true);
  },
);

test(
  "[#637] reduced motion supersedes pending work and unsupported browsers update immediately",
  { tags: [Features.General], meta },
  () => {
    setThemeColor("blue");
    reducedMotion = true;

    setAppearance("dark");

    expect(transitions[0]?.skipTransition).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset["themeTransition"]).toBeUndefined();
    expect(document.documentElement.dataset["themeColor"]).toBe("blue");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    transitions[0]?.update();

    reducedMotion = false;
    Reflect.deleteProperty(document, "startViewTransition");
    setAppearance("light");
    expect(transitions).toHaveLength(1);
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(values.get("taskmigo-appearance")).toBe("light");
  },
);

test(
  "[#637] failure to start a snapshot falls back without leaving the theme scope active",
  { tags: [Features.General], meta },
  () => {
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: () => {
        throw new Error("Transition unavailable");
      },
    });

    setAppearance("dark");

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(values.get("taskmigo-appearance")).toBe("dark");
    expect(document.documentElement.dataset["themeTransition"]).toBeUndefined();
  },
);

test(
  "[#637] the immediate fallback finishes paint transitions without finishing layout animations",
  { tags: [Features.General], meta },
  () => {
    class MockTransition {
      readonly finish = vi.fn();

      readonly transitionProperty: string;

      constructor(transitionProperty: string) {
        this.transitionProperty = transitionProperty;
      }
    }
    const color = new MockTransition("background-color");
    const shadow = new MockTransition("box-shadow");
    const layout = new MockTransition("width");
    const ongoing = new MockTransition("color");
    const getAnimations = Object.getOwnPropertyDescriptor(document, "getAnimations");
    vi.stubGlobal("CSSTransition", MockTransition);

    Object.defineProperty(document, "getAnimations", {
      configurable: true,
      value: vi.fn().mockReturnValueOnce([ongoing]).mockReturnValue([ongoing, color, shadow, layout]),
    });

    try {
      reducedMotion = true;
      setAppearance("dark");

      expect(color.finish).toHaveBeenCalledOnce();
      expect(shadow.finish).toHaveBeenCalledOnce();
      expect(layout.finish).not.toHaveBeenCalled();
      expect(ongoing.finish).not.toHaveBeenCalled();
    } finally {
      if (getAnimations) {
        Object.defineProperty(document, "getAnimations", getAnimations);
      } else {
        Reflect.deleteProperty(document, "getAnimations");
      }
    }
  },
);

test(
  "[#637] another tab changing storage does not prevent selecting its appearance in this tab",
  { tags: [Features.General], meta },
  () => {
    setAppearance("light");
    values.set("taskmigo-appearance", "dark");
    const listener = vi.fn();
    const unsubscribe = appearancePreference.subscribe(listener);

    setAppearance("dark");
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    expect(transitions).toHaveLength(1);
    transitions[0]?.update();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  },
);

test(
  "[#637] header toggle uses this tab's visible appearance when another tab changes storage",
  { tags: [Features.General], meta },
  () => {
    setAppearance("light");
    values.set("taskmigo-appearance", "dark");
    toggleAppearance();
    transitions[0]?.update();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  },
);

test(
  "[#637] reselecting the visible appearance restores it to storage after another tab changes it",
  { tags: [Features.General], meta },
  () => {
    setAppearance("light");
    values.set("taskmigo-appearance", "dark");
    setAppearance("light");
    expect(values.get("taskmigo-appearance")).toBe("light");
    expect(transitions).toHaveLength(0);
  },
);
