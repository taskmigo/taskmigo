import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SdkClient } from "@taskmigo/sdk";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import type { Snapshot } from "#/internal/runtime/connection/connection.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { ConnectionScreen } from "./ConnectionScreen.tsx";
import { Browsers, Features } from "../../../../../test/tags";

const connection = vi.hoisted(() => ({ snapshot: undefined as Snapshot | undefined }));

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => connection.snapshot,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const meta = { requirement: ["WORKSPACE-UI-0008"] };

const client = new QueryClient();

function holds() {
  return document
    .getAnimations()
    .filter((animation) => animation instanceof CSSAnimation && animation.animationName === "status-screen-hold");
}

/** Ends the minimum time now, so that the test does not depend on how fast the machine draws. */
function finishHold() {
  expect(holds()).toHaveLength(1);
  holds()[0]?.finish();
}

function statusLine() {
  return page.getByRole("status", { includeHidden: true }).element().textContent;
}

/** Whether the browser keeps the page behind the screen out of reach. */
function pageIsInert() {
  return page.getByRole("button", { name: "Page action" }).element().closest("[inert]") !== null;
}

function screen(snapshot: Snapshot) {
  connection.snapshot = snapshot;

  return (
    <IntlTestProvider>
      <QueryClientProvider client={client}>
        <HostShutdownContext value={() => {}}>
          <ConnectionScreen>
            <button type="button">Page action</button>
          </ConnectionScreen>
        </HostShutdownContext>
      </QueryClientProvider>
    </IntlTestProvider>
  );
}

test(
  "names a slow second stage and reveals the page when it is ready",
  { tags: [Features.Authentication, Browsers.Fine], meta: { ...meta, testcase: ["WORKSPACE-TC-0076:fxknhN0B"] } },
  async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = render(screen({ status: "connecting", stage: "worker" }));

    await expect.element(page.getByRole("status")).toHaveTextContent("Starting Taskmigo…");
    expect(pageIsInert()).toBe(true);

    view.rerender(screen({ status: "connecting", stage: "kernel" }));

    act(() => {
      vi.advanceTimersByTime(999);
    });

    expect(statusLine()).toBe("Starting Taskmigo…");

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(statusLine()).toBe("Connecting workspace…");
    vi.useRealTimers();

    view.rerender(screen({ status: "ready", sdk: {} as SdkClient }));
    expect(statusLine()).toBe("Connecting workspace…");
    // A quick connection still shows the screen for its minimum time.
    expect(pageIsInert()).toBe(true);
    finishHold();
    await expect.poll(pageIsInert).toBe(false);

    // A busy machine draws few frames, so end the fade here instead of waiting for it. The visual tests run the real one.
    const leaving = document.querySelector("[data-slot=status-screen]");

    expect(leaving?.getAttribute("aria-hidden")).toBe("true");
    if (leaving) {
      fireEvent.animationEnd(leaving);
    }
    expect(document.querySelector("[data-slot=status-screen]")).toBeNull();
  },
);

test(
  "a connection past the minimum time reveals the page at once and keeps its only line",
  { tags: [Features.Authentication, Browsers.Fine], meta },
  async () => {
    const view = render(screen({ status: "connecting", stage: "worker" }));

    finishHold();
    view.rerender(screen({ status: "connecting", stage: "kernel" }));
    view.rerender(screen({ status: "ready", sdk: {} as SdkClient }));
    await Promise.resolve();
    await expect.poll(pageIsInert, { interval: 1 }).toBe(false);
    expect(holds()).toHaveLength(0);
    expect(statusLine()).toBe("Starting Taskmigo…");
  },
);

test(
  "a failed connection offers a retry and sign-out",
  { tags: [Features.Authentication, Browsers.Fine], meta: { ...meta, testcase: ["WORKSPACE-TC-0076:fxknhN0B"] } },
  async () => {
    render(screen({ status: "failed" }));

    await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to connect to workspace");
    await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    expect(pageIsInert()).toBe(true);
  },
);
