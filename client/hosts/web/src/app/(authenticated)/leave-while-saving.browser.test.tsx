import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogOutlet, DialogProvider } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { EditAccessResource } from "#/features/identity/access-resource/EditAccessResource.tsx";
import { EditPerson } from "#/features/identity/EditPerson.tsx";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UnsavedChangesProvider } from "./UnsavedChangesProvider.tsx";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

const start = location.href;
const ok = (data: unknown) => ({ ok: true, value: { success: true, data } });
const access = { groups: { assigned: [], inherited: [] }, roles: { assigned: [], inherited: [] } };
const ada = { id: "p1", username: "ada", firstName: "Ada", lastName: "Lovelace", displayName: "Ada Lovelace" };
const support = { id: "g1", code: "SUPPORT", displayName: "Support", description: "Answers", managed: false };

/** Whether the browser would ask before it closes the tab. */
function asksToClose() {
  const event = new Event("beforeunload", { cancelable: true });
  globalThis.dispatchEvent(event);

  return event.defaultPrevented;
}

function OtherPage() {
  const [title, setTitle] = useState("");
  useWarnBeforeLeaving(() => title !== "");

  return <input aria-label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />;
}

/** Shows the other page once the user went back, as the router does. */
function Pages({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(location.pathname);

  useEffect(() => {
    const follow = () => setPath(location.pathname);
    globalThis.addEventListener("popstate", follow);

    return () => globalThis.removeEventListener("popstate", follow);
  }, []);

  return path === "/before" ? <OtherPage /> : children;
}

beforeEach(() => {
  push.mockClear();
  history.replaceState({}, "", "/before");
  history.pushState({}, "", "/edit");
});

afterEach(() => {
  cleanup();
  history.replaceState(undefined, "", start);
});

const confirmation = page.getByRole("dialog");
/** Outlasts the closing animation and whatever follows the answer. */
const settle = async () => new Promise((resolve) => setTimeout(resolve, 300));

/** Changes and confirms the shown form, and returns the function that answers the save. */
async function save(screen: ReactNode, field: string | RegExp) {
  const answer = Promise.withResolvers<unknown>();
  const update = vi.fn(async () => answer.promise);

  const sdk = {
    users: { get: async () => ok({ ...ada, emails: [], status: "ACTIVE", ...access }), update },
    groups: { get: async () => ok({ ...support, ...access }), update },
  };

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={sdk as never}>
          <DialogProvider>
            <UnsavedChangesProvider>
              <Pages>{screen}</Pages>
              <DialogOutlet />
            </UnsavedChangesProvider>
          </DialogProvider>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  await userEvent.fill(page.getByRole("textbox", { name: field }), "Augusta");
  await userEvent.click(page.getByRole("button", { name: "Save changes" }));
  await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));
  await expect.poll(() => update.mock.calls.length).toBe(1);

  return () => answer.resolve(ok({}));
}

describe.for([
  { name: "person", screen: <EditPerson id="p1" />, field: "First name" },
  { name: "Group", screen: <EditAccessResource kind="groups" id="g1" />, field: /^Name/ },
])(
  "saving a $name",
  { meta: { requirement: ["USER-UI-0005", "GROUP-UI-0002", "WORKSPACE-UI-0007"] } },
  ({ screen, field }) => {
    test("keeps the confirmation until the answer is there", async () => {
      const answer = await save(screen, field);
      await userEvent.keyboard("{Escape}");
      await settle();
      await expect.element(confirmation).toBeVisible();

      answer();
      await expect.element(confirmation).not.toBeInTheDocument();
      expect(push).toHaveBeenCalledOnce();
    });

    test("does not disturb the page the user left for", async () => {
      const answer = await save(screen, field);
      history.back();
      await userEvent.click(page.getByRole("button", { name: "Discard changes" }));
      await expect.element(confirmation).not.toBeInTheDocument();
      await userEvent.fill(page.getByRole("textbox", { name: "Title" }), "VPN is down");

      answer();
      await settle();
      expect(push).not.toHaveBeenCalled();
      expect(asksToClose()).toBe(true);
    });
  },
);
