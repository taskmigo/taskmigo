import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DialogScope } from "@taskmigo/ui/Dialogs";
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
import { Browsers, Features } from "../../../../../test/tags";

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
      <Link href="/instance/users" onClick={follow}>
        People
      </Link>
      <Link href="/org/default/tickets" data-discards-changes onClick={follow}>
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

/** Leaves /first and /before behind the page, and /after ahead of it. */
async function openEditorBetweenPages() {
  history.replaceState({}, "", "/first");
  history.pushState({}, "", "/before");
  history.pushState({}, "", "/editor");
  history.pushState({}, "", "/after");
  history.back();
  await expect.poll(() => location.pathname).toBe("/editor");
  await expect.poll(() => routed.mock.calls.length).toBe(1);
}

beforeEach(() => {
  // The router's own listener, which must not see a blocked navigation.
  globalThis.addEventListener("popstate", routed);

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <DialogScope>
          <UnsavedChangesProvider>
            <HostShutdownContext value={disconnect}>
              <Editor />
            </HostShutdownContext>
          </UnsavedChangesProvider>
        </DialogScope>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
});

afterEach(() => {
  cleanup();
  globalThis.removeEventListener("popstate", routed);
  history.replaceState(undefined, "", start);
});

describe(
  "leaving a page",
  { tags: [Features.General, Browsers.Fine], meta: { requirement: ["WORKSPACE-UI-0007"] } },
  () => {
    test("follows a link at once when nothing was edited", async () => {
      await userEvent.click(page.getByRole("link", { name: "People" }));

      expect(followed).toHaveBeenCalledOnce();
      await expect.element(dialog).not.toBeInTheDocument();
    });

    test(
      "keeps the edits or follows the link, as the user decides",
      { meta: { requirement: ["WORKSPACE-AC-0001"], testcase: ["WORKSPACE-TC-0069:i6QBPogQ"] } },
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
      await openEditorBetweenPages();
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

    test.for([
      { presses: "Back twice", distances: [-1, -1] },
      { presses: "Back three times", distances: [-1, -1, -1] },
      { presses: "Back, then Forward twice", distances: [-1, 1, 1] },
    ])(
      "[#663] stays on the edited page when the user quickly presses $presses",
      { meta: { testcase: ["WORKSPACE-TC-0070:sHKHjtPr"] } },
      async ({ distances }) => {
        await openEditorBetweenPages();
        await edit();

        for (const distance of distances) {
          history.go(distance);
        }
        await expect.element(dialog).toBeVisible();
        await expect.poll(() => location.pathname).toBe("/editor");
        // A late correction must not move the page again.
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(location.pathname).toBe("/editor");
        expect(routed).toHaveBeenCalledOnce();

        await userEvent.click(dialog.getByRole("button", { name: "Keep editing" }));
        await expect.element(page.getByLabelText("Title")).toHaveValue("VPN is down");

        // The next press is still guarded.
        history.back();
        await expect.element(dialog).toBeVisible();
        await expect.poll(() => location.pathname).toBe("/editor");
        await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));
        await expect.poll(() => location.pathname).toBe("/before");
      },
    );

    test("asks about the latest way out when the user presses Back while the dialog is open", async () => {
      await openEditorBetweenPages();
      await edit();
      await userEvent.click(page.getByRole("link", { name: "People" }));
      await expect.element(dialog).toBeVisible();

      history.back();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(location.pathname).toBe("/editor");
      await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));

      await expect.poll(() => location.pathname).toBe("/before");
      expect(followed).not.toHaveBeenCalled();
    });

    test("asks before going back past the entry of a fragment", async () => {
      await openEditorBetweenPages();
      await edit();
      location.hash = "details";
      await expect.poll(() => location.hash).toBe("#details");

      history.go(-2);
      await expect.element(dialog).toBeVisible();
      await expect.poll(() => location.pathname).toBe("/editor");
      await userEvent.click(dialog.getByRole("button", { name: "Keep editing" }));
      // The closing dialog would satisfy the checks below before the second traversal, which the next test would meet.
      await expect.element(dialog).not.toBeInTheDocument();

      history.go(-2);
      await expect.element(dialog).toBeVisible();
      await expect.poll(() => location.pathname).toBe("/editor");
    });

    test("dismisses the dialog with Escape and keeps the edits", async () => {
      await edit();
      await userEvent.click(page.getByRole("link", { name: "People" }));
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(page.getByLabelText("Title")).toHaveValue("VPN is down");
      expect(followed).not.toHaveBeenCalled();
    });

    test("asks when the user follows a link with the keyboard", async () => {
      await edit();
      (page.getByRole("link", { name: "People" }).element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(dialog).toBeVisible();
      expect(followed).not.toHaveBeenCalled();
    });

    test(
      "keeps the connection until the user agrees to sign out",
      { meta: { testcase: ["WORKSPACE-TC-0069:i6QBPogQ"] } },
      async () => {
        const submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
        await edit();
        await userEvent.click(page.getByRole("button", { name: "Sign out" }));
        await expect.element(dialog).toBeVisible();
        expect(disconnect).not.toHaveBeenCalled();

        await userEvent.click(dialog.getByRole("button", { name: "Discard changes" }));

        await expect.poll(() => submit.mock.contexts).toHaveLength(1);
        expect(disconnect).toHaveBeenCalledOnce();

        expect(submit.mock.contexts[0]).toMatchObject({
          method: "post",
          action: new URL("/api/auth/logout", start).href,
        });

        submit.mockRestore();
      },
    );

    test("lets the browser ask before the tab closes, only while there are edits", async () => {
      expect(asksToClose()).toBe(false);
      await edit();
      expect(asksToClose()).toBe(true);
    });
  },
);
