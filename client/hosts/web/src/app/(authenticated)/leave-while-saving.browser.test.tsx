import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogOutlet, DialogProvider } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { EditAccessResource } from "#/features/identity/access-resource/EditAccessResource.tsx";
import { CreatePerson } from "#/features/identity/CreatePerson.tsx";
import { EditPerson } from "#/features/identity/EditPerson.tsx";
import { TicketFieldCreateForm } from "#/features/ticketing/ticket-fields/TicketFieldCreateForm.tsx";
import { CreateTicket } from "#/features/ticketing/tickets/CreateTicket.tsx";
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
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

const start = location.href;
const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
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

function show(screen: ReactNode, sdk: unknown) {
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
}

/** Goes back without saving and starts to write on the other page. */
async function leave() {
  history.back();
  await userEvent.click(page.getByRole("button", { name: "Discard changes" }));
  await expect.element(confirmation).not.toBeInTheDocument();
  await userEvent.fill(page.getByRole("textbox", { name: "Title" }), "VPN is down");
}

/** Changes and confirms the shown form, and returns the function that answers the save. */
async function save(screen: ReactNode, field: string | RegExp) {
  const answer = Promise.withResolvers<unknown>();
  const update = vi.fn(async () => answer.promise);

  show(screen, {
    users: { get: async () => ok({ ...ada, emails: [], status: "ACTIVE", ...access }), update },
    groups: { get: async () => ok({ ...support, ...access }), update },
  });

  await userEvent.fill(page.getByRole("textbox", { name: field }), "Augusta");
  await userEvent.click(page.getByRole("button", { name: "Save changes" }));
  await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));
  await expect.poll(() => update.mock.calls.length).toBe(1);

  return () => answer.resolve(ok({}));
}

describe.for([
  { name: "person", screen: <EditPerson id="p1" />, field: "First name *" },
  { name: "Group", screen: <EditAccessResource kind="groups" id="g1" />, field: /^Name/ },
])(
  "saving a $name",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["USER-UI-0005", "GROUP-UI-0002", "WORKSPACE-UI-0007"] },
  },
  ({ screen, field }) => {
    test(
      "keeps the confirmation until the answer is there",
      { meta: { testcase: ["PEOPLE-TC-0018:N60zZebg"] } },
      async () => {
        const answer = await save(screen, field);
        await userEvent.keyboard("{Escape}");
        await settle();
        await expect.element(confirmation).toBeVisible();

        answer();
        await expect.element(confirmation).not.toBeInTheDocument();
        expect(push).toHaveBeenCalledOnce();
        // The next page is still opening.
        await expect.element(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
      },
    );

    test(
      "does not disturb the page the user left for",
      { meta: { testcase: ["WORKSPACE-TC-0074:SlrQ55q5"] } },
      async () => {
        const answer = await save(screen, field);
        await leave();

        answer();
        await settle();
        expect(push).not.toHaveBeenCalled();
        expect(asksToClose()).toBe(true);
      },
    );
  },
);

const type = {
  id: "incident",
  key: "incident",
  name: "Incident",
  status: "ACTIVE",
  currentTemplate: { id: "v1", version: 1, status: "ACTIVE", fields: [] },
};

const fill = async (name: string | RegExp, text: string) => userEvent.fill(page.getByRole("textbox", { name }), text);

async function choose(name: string, option: string) {
  await userEvent.click(page.getByRole("combobox", { name }));
  await userEvent.click(page.getByRole("option", { name: option }));
}

async function assignRole() {
  await userEvent.click(page.getByRole("button", { name: "Add roles" }));
  await userEvent.click(page.getByRole("checkbox", { name: /Support/ }));
  await userEvent.click(page.getByRole("button", { name: "Done" }));
  await expect.element(page.getByRole("button", { name: "Remove Support" })).toBeVisible();
}

describe.for([
  {
    name: "person",
    screen: <CreatePerson />,
    submit: "Add user",
    locked: ["Remove Support", "Add roles"],
    enter: async () => {
      await fill(/^First name/, "Ada");
      await fill(/^Last name/, "Lovelace");
      await fill(/^Username/, "ada");
      await assignRole();
    },
  },
  {
    name: "Group",
    screen: <CreateAccessResource kind="groups" />,
    submit: "Add group",
    locked: ["Remove Support", "Add roles"],
    enter: async () => {
      await fill(/^Name/, "Support");
      await fill(/^Code/, "SUPPORT");
      await assignRole();
    },
  },
  {
    name: "Ticket Field",
    screen: <TicketFieldCreateForm onCancel={() => {}} />,
    submit: "Create ticket field",
    locked: [],
    enter: async () => {
      await fill("Key", "effort");
      await fill(/English/, "Effort");
      await choose("Data type", "NUMBER");
    },
  },
  {
    name: "Ticket",
    screen: <CreateTicket />,
    submit: "Create ticket",
    locked: [],
    enter: async () => {
      await fill("Title", "Printer jam");
      await fill("Status", "Open");
      await choose("Ticket type", "Incident");
    },
  },
])(
  "creating a $name",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0007"] },
  },
  ({ screen, submit, locked, enter }) => {
    /** Enters and submits the form, and returns the request and the function that answers it. */
    async function send() {
      const answer = Promise.withResolvers<unknown>();
      const create = vi.fn(async () => answer.promise);

      show(screen, {
        users: { create },
        groups: { create },
        roles: { list: async () => ok([support]) },
        ticketFields: { create },
        language: {},
        tickets: { create },
        ticketTypes: { list: async () => ok([type]) },
      });

      await enter();
      const button = page.getByRole("button", { name: submit }).element() as HTMLElement;
      // Both clicks arrive before the page renders again, like a double click on a busy page.
      button.click();
      button.click();
      await expect.poll(() => create.mock.calls.length).toBe(1);

      return { button, create, answer: () => answer.resolve({ ok: true, value: { id: "created" } }) };
    }

    /** What is already on its way can no longer be changed. */
    async function expectLocked() {
      for (const name of locked) {
        await expect.element(page.getByRole("button", { name })).toBeDisabled();
      }
    }

    test(
      "sends it once, also while the next page is still opening",
      {
        meta: {
          testcase: [
            "PEOPLE-TC-0008:77aAHyXk",
            "PEOPLE-TC-0009:0O5rOkL4",
            "PEOPLE-TC-0049:7Jj7N80f",
            "PEOPLE-TC-0050:XTErVGzN",
            "TICKET-SCREENS-TC-0019:2zx-vkeM",
            "TICKET-SCREENS-TC-0128:5SvVYUWz",
          ],
        },
      },
      async () => {
        const { button, create, answer } = await send();
        await expectLocked();

        answer();
        await expect.poll(() => push.mock.calls.length).toBe(1);
        await settle();
        await expectLocked();
        expect(button).toHaveProperty("disabled", true);
        button.click();
        await settle();
        expect(create).toHaveBeenCalledOnce();
      },
    );

    test(
      "does not disturb the page the user left for",
      { meta: { testcase: ["WORKSPACE-TC-0074:SlrQ55q5", "WORKSPACE-TC-0153:TbFV-h_N"] } },
      async () => {
        const { answer } = await send();
        await leave();

        answer();
        await settle();
        expect(push).not.toHaveBeenCalled();
        expect(asksToClose()).toBe(true);
      },
    );
  },
);
