import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import Link from "next/link";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UnsavedChangesProvider } from "./UnsavedChangesProvider.tsx";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const followed = vi.fn();
const routed = vi.fn();
const disconnect = vi.fn();
const start = location.href;

function follow(event: { preventDefault: () => void }) {
  event.preventDefault();
  followed();
}

/** Whether the browser would ask before it closes the tab. */
function asksToClose() {
  const event = new Event("beforeunload", { cancelable: true });
  globalThis.dispatchEvent(event);

  return event.defaultPrevented;
}

function Editor() {
  const [title, setTitle] = useState("");
  useWarnBeforeLeaving(() => title !== "");

  return (
    <>
      <input aria-label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
      <Link href="/team/people" onClick={follow}>
        People
      </Link>
      <Link href="/work/tickets" data-discards-changes onClick={follow}>
        Cancel
      </Link>
      <SignOutForm>
        <button type="submit">Sign out</button>
      </SignOutForm>
    </>
  );
}

const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
const edit = () => userEvent.fill(page.getByLabelText("Title"), "VPN is down");

beforeEach(() => {
  // The router's own listener, which must not see a blocked navigation.
  globalThis.addEventListener("popstate", routed);

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <UnsavedChangesProvider>
          <HostShutdownContext value={disconnect}>
            <Editor />
          </HostShutdownContext>
        </UnsavedChangesProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
});

afterEach(() => {
  cleanup();
  globalThis.removeEventListener("popstate", routed);
  history.replaceState(undefined, "", start);
  vi.clearAllMocks();
});

describe("leaving a page", { meta: { requirement: ["WORKSPACE-UI-0007"] } }, () => {
  test("follows a link at once when nothing was edited", async () => {
    await userEvent.click(page.getByRole("link", { name: "People" }));

    expect(followed).toHaveBeenCalledOnce();
    await expect.element(dialog).not.toBeInTheDocument();
  });

  test(
    "keeps the edits or follows the link, as the user decides",
    { meta: { requirement: ["WORKSPACE-AC-0001"] } },
    async () => {
      await edit();
      await userEvent.click(page.getByRole("link", { name: "People" }));
      await userEvent.click(dialog.getByRole("button", { name: "Keep editing" }));

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(page.getByLabelText("Title")).toHaveValue("VPN is down");
      expect(followed).not.toHaveBeenCalled();

      await userEvent.click(page.getByRole("link", { name: "People" }));
      await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));

      await expect.poll(() => followed.mock.calls.length).toBe(1);
      await expect.element(dialog).not.toBeInTheDocument();

      // The page can stay, for example when the user turns back before the other page appears.
      await userEvent.fill(page.getByLabelText("Title"), "VPN is slow");
      await userEvent.click(page.getByRole("link", { name: "People" }));
      await expect.element(dialog).toBeVisible();
    },
  );

  test("does not ask when the user cancels the edit", async () => {
    await edit();
    await userEvent.click(page.getByRole("link", { name: "Cancel" }));

    expect(followed).toHaveBeenCalledOnce();
    await expect.element(dialog).not.toBeInTheDocument();
  });

  test.for([
    { direction: "back", destination: "/before", distance: -1 },
    { direction: "forward", destination: "/after", distance: 1 },
    { direction: "two pages back", destination: "/first", distance: -2 },
  ])("asks before going $direction and stays on the edited page until then", async ({ destination, distance }) => {
    history.replaceState({}, "", "/first");
    history.pushState({}, "", "/before");
    history.pushState({}, "", "/editor");
    history.pushState({}, "", "/after");
    history.back();
    await expect.poll(() => location.pathname).toBe("/editor");
    await expect.poll(() => routed.mock.calls.length).toBe(1);
    await edit();

    history.go(distance);
    await expect.element(dialog).toBeVisible();
    await expect.poll(() => location.pathname).toBe("/editor");
    await userEvent.click(dialog.getByRole("button", { name: "Keep editing" }));
    expect(routed).toHaveBeenCalledOnce();

    history.go(distance);
    await expect.element(dialog).toBeVisible();
    await expect.poll(() => location.pathname).toBe("/editor");
    await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));

    await expect.poll(() => location.pathname).toBe(destination);
    expect(routed).toHaveBeenCalledTimes(2);
  });

  test("keeps the connection until the user agrees to sign out", async () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
    await edit();
    await userEvent.click(page.getByRole("button", { name: "Sign out" }));
    await expect.element(dialog).toBeVisible();
    expect(disconnect).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));

    await expect.poll(() => submit.mock.contexts).toHaveLength(1);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(submit.mock.contexts[0]).toMatchObject({ method: "post", action: new URL("/api/auth/logout", start).href });
    submit.mockRestore();
  });

  test("lets the browser ask before the tab closes, only while there are edits", async () => {
    expect(asksToClose()).toBe(false);
    await edit();
    expect(asksToClose()).toBe(true);
  });
});
