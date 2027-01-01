import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  UnsavedChangesContext,
  type UnsavedCheck,
} from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketFieldDetails } from "./ticket-fields/TicketFieldDetails.tsx";
import { TicketFieldsManagement } from "./ticket-fields/TicketFieldsManagement.tsx";
import { TicketTypeDetails } from "./ticket-types/TicketTypeDetails.tsx";
import { TicketTypesManagement } from "./ticket-types/TicketTypesManagement.tsx";
import { Browsers, Features } from "../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams() }));

afterEach(cleanup);

const pagination = { offset: { currentPage: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: { pagination } } });
const refused = (status: number) => ({ ok: false, status, requestId: "r-1" });

const type = {
  id: "t1",
  key: "incident",
  name: "Incident",
  status: "ACTIVE",
  color: "oklch(0.6 0.1 250)",
  icon: "BUG",
  currentTemplate: { id: "v1", version: 1, status: "ACTIVE", fields: [] },
};

const field = {
  id: "f1",
  key: "severity",
  labels: { en: "Severity" },
  dataType: "STRING",
  status: "ACTIVE",
  operators: [],
  sortable: true,
  nullable: true,
};

/** Renders a screen and returns whether leaving it would lose something. */
function open(screen: ReactNode, sdk: { ticketTypes?: object; ticketFields?: object }) {
  const checks = new Set<UnsavedCheck>();

  const register = (check: UnsavedCheck) => {
    checks.add(check);

    return () => checks.delete(check);
  };

  const services = {
    ticketTypes: { list: async () => ok([]), listTemplates: async () => ok([]), ...sdk.ticketTypes },
    ticketFields: { list: async () => ok([]), ...sdk.ticketFields },
    language: {},
  };

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={services as never}>
            <UnsavedChangesContext
              value={{ register, confirmLeave: (leave) => leave(), release: () => checks.clear() }}
            >
              <DialogScope>{screen}</DialogScope>
            </UnsavedChangesContext>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );

  return () => [...checks].some((check) => check());
}

const button = (name: string) => page.getByRole("button", { name });
const text = (name: string, options?: { exact: boolean }) => page.getByRole("textbox", { name, ...options });

async function choose(name: string, option: string) {
  await userEvent.click(page.getByRole("combobox", { name }));
  await userEvent.click(page.getByRole("option", { name: option }));
}

describe(
  "creating a Ticket Type",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-TYPE-UI-0001"] },
  },
  () => {
    test(
      "a refusal keeps the entries, and the next attempt opens the new Type",
      { meta: { testcase: ["TICKET-SCREENS-TC-0112:FromQ4nI", "WORKSPACE-TC-0073:s5-ovlep"] } },
      async () => {
        const create = vi.fn().mockResolvedValueOnce(refused(409)).mockResolvedValueOnce(ok(type));
        const unsaved = open(<TicketTypesManagement />, { ticketTypes: { create } });
        await userEvent.click(button("Create ticket type"));

        await expect.element(button("Create ticket type")).toBeDisabled();
        expect(unsaved()).toBe(false);
        await userEvent.fill(text("Key"), "incident");
        expect(unsaved()).toBe(true);
        await expect.element(button("Create ticket type")).toBeDisabled();
        await userEvent.fill(text("Name"), "  ");
        await expect.element(button("Create ticket type")).toBeDisabled();
        await userEvent.fill(text("Name"), "Incident");
        await userEvent.click(button("Create ticket type"));

        await expect
          .element(page.getByRole("alert"))
          .toMatchTextContent(/conflict with existing data.*Request ID: r-1/);

        await expect.element(text("Key")).toHaveValue("incident");
        await expect.element(text("Name")).toHaveValue("Incident");
        expect(unsaved()).toBe(true);
        await userEvent.click(button("Create ticket type"));

        await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/org/default/ticket-types/t1"));
        await expect.element(button("Creating…")).toBeDisabled();
        expect(unsaved()).toBe(false);

        expect(create.mock.calls).toEqual(
          Array.from({ length: 2 }, () => [{ key: "incident", name: "Incident", fields: [] }]),
        );
      },
    );

    test("Cancel closes the form and creates nothing", async () => {
      const create = vi.fn();
      const unsaved = open(<TicketTypesManagement />, { ticketTypes: { create } });
      await userEvent.click(button("Create ticket type"));
      await userEvent.fill(text("Key"), "incident");
      await userEvent.fill(text("Name"), "Incident");
      await userEvent.click(button("Cancel"));

      await expect.element(text("Key", { exact: false })).not.toBeInTheDocument();
      expect(unsaved()).toBe(false);
      expect(create).not.toHaveBeenCalled();
    });

    test(
      "a chosen Field that is not usable blocks creation",
      { meta: { testcase: ["TICKET-SCREENS-TC-0113:9fNGyRSd"] } },
      async () => {
        const create = vi.fn();
        open(<TicketTypesManagement />, { ticketTypes: { create }, ticketFields: { list: async () => ok([field]) } });
        await userEvent.click(button("Create ticket type"));
        await userEvent.fill(text("Key"), "incident");
        await userEvent.fill(text("Name"), "Incident");
        await userEvent.click(button("Add field"));
        await userEvent.click(page.getByRole("checkbox", { name: /Severity/ }));
        await userEvent.click(button("Add 1 field"));

        await expect.element(button("Create ticket type")).toBeEnabled();
        await userEvent.fill(page.getByRole("textbox", { name: /^Field label/ }), "");
        await expect.element(button("Create ticket type")).toBeDisabled();
      },
    );
  },
);

/** The icon and color of every badge on the page. */
const previews = () =>
  [...document.querySelectorAll<HTMLElement>("[data-ticket-type-badge]")].map((badge) => [
    badge.dataset["ticketTypeIcon"],
    badge.style.getPropertyValue("--x-appearance-color"),
  ]);

describe(
  "editing a Ticket Type",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-TYPE-UI-0001"] },
  },
  () => {
    const update = vi.fn();
    const get = vi.fn();
    let unsaved: () => boolean;

    beforeEach(async () => {
      update.mockReset();
      get.mockReset().mockResolvedValue(ok(type));
      unsaved = open(<TicketTypeDetails id="t1" />, { ticketTypes: { get, update } });
      await expect.element(text("Name")).toHaveValue("Incident");
    });

    test(
      "saves only what changed and compares later edits with the saved values",
      { meta: { testcase: ["TICKET-SCREENS-TC-0114:9-hQo6zV", "WORKSPACE-TC-0073:s5-ovlep"] } },
      async () => {
        update.mockResolvedValue(ok({ ...type, name: "Outage" }));
        await expect.element(button("Save changes")).toBeDisabled();
        await userEvent.fill(text("Name"), "");
        await expect.element(button("Save changes")).toBeDisabled();
        await userEvent.fill(text("Name"), "Outage");
        expect(unsaved()).toBe(true);
        get.mockResolvedValue(ok({ ...type, name: "Outage" }));
        await userEvent.click(button("Save changes"));

        await expect.element(page.getByText("Ticket type saved.")).toBeVisible();
        expect(update).toHaveBeenCalledExactlyOnceWith({ id: "t1", patch: { name: "Outage" } });
        expect(unsaved()).toBe(false);
        await expect.element(text("Name")).toHaveValue("Outage");
        await expect.element(button("Save changes")).toBeDisabled();

        await userEvent.fill(text("Name"), "Incident");
        await expect.element(page.getByText("Ticket type saved.", { exact: false })).not.toBeInTheDocument();
        expect(unsaved()).toBe(true);
        await userEvent.click(button("Cancel"));
        await expect.element(text("Name")).toHaveValue("Outage");
        expect(unsaved()).toBe(false);
      },
    );

    test(
      "a refused change keeps the entry, and an edit clears the message",
      { meta: { testcase: ["TICKET-SCREENS-TC-0119:0VTo9KHc"] } },
      async () => {
        update.mockResolvedValue(refused(403));
        await userEvent.fill(text("Name"), "Outage");
        await userEvent.click(button("Save changes"));

        await expect
          .element(page.getByRole("alert"))
          .toMatchTextContent("You do not have permission to make this change.");

        await expect.element(text("Name")).toHaveValue("Outage");
        await expect.element(button("Save changes")).toBeEnabled();
        await userEvent.fill(text("Name"), "Outages");
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      },
    );

    test(
      "retirement is sent only after it is confirmed",
      {
        meta: {
          testcase: [
            "TICKET-SCREENS-TC-0110:Ey3JSkFU",
            "TICKET-SCREENS-TC-0115:uELwJfEd",
            "TICKET-SCREENS-TC-0177:bJjBvXxz",
          ],
        },
      },
      async () => {
        update.mockResolvedValue(ok({ ...type, status: "RETIRED" }));
        await choose("Status", "Retired");
        await userEvent.click(button("Save changes"));
        await userEvent.click(button("Keep editing"));
        await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
        await userEvent.click(button("Cancel"));
        await expect.element(page.getByRole("combobox", { name: "Status" })).toMatchTextContent("Active");
        await expect.element(button("Save changes")).toBeDisabled();
        expect(update).not.toHaveBeenCalled();

        await choose("Status", "Retired");
        await userEvent.click(button("Save changes"));
        await userEvent.dblClick(button("Confirm retirement"));

        await expect.element(page.getByText("Ticket type saved.")).toBeVisible();
        await expect.element(page.getByText("New Tickets cannot use a retired Type.")).toBeVisible();
        expect(update).toHaveBeenCalledExactlyOnceWith({ id: "t1", patch: { status: "RETIRED" } });

        update.mockResolvedValue(ok(type));
        await choose("Status", "Active");
        await userEvent.click(button("Save changes"));

        await expect
          .element(page.getByText("New Tickets cannot use a retired Type.", { exact: false }))
          .not.toBeInTheDocument();

        expect(update).toHaveBeenLastCalledWith({ id: "t1", patch: { status: "ACTIVE" } });
      },
    );

    test(
      "a refused retirement keeps the choice and asks again",
      { meta: { testcase: ["TICKET-SCREENS-TC-0120:v2N1Hzoj"] } },
      async () => {
        update.mockResolvedValue(refused(403));
        await choose("Status", "Retired");
        await userEvent.click(button("Save changes"));
        await userEvent.click(button("Confirm retirement"));

        await expect
          .element(page.getByRole("alert"))
          .toMatchTextContent("You do not have permission to make this change.");

        await expect.element(page.getByRole("combobox", { name: "Status" })).toMatchTextContent("Retired");
        await userEvent.click(button("Save changes"));
        await expect.element(button("Confirm retirement")).toBeVisible();
        expect(update).toHaveBeenCalledOnce();
      },
    );

    test("an expired session leads to sign-in and shows no error", async () => {
      update.mockResolvedValue(refused(401));
      await userEvent.fill(text("Name"), "Outage");
      await userEvent.click(button("Save changes"));

      await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
      await expect.element(button("Save changes")).toBeEnabled();
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    });

    test(
      "appearance is saved on its own, and a refusal keeps the choice",
      {
        meta: {
          testcase: [
            "TICKET-SCREENS-TC-0117:OCHVL9sk",
            "TICKET-SCREENS-TC-0118:s3hiezSd",
            "TICKET-SCREENS-TC-0119:0VTo9KHc",
            "WORKSPACE-TC-0073:s5-ovlep",
          ],
        },
      },
      async () => {
        update.mockResolvedValueOnce(refused(400)).mockResolvedValueOnce(ok({ ...type, icon: "BOOK_OPEN" }));
        await expect.element(button("Save appearance")).toBeDisabled();
        await choose("Icon", "Book");
        expect(unsaved()).toBe(true);
        await userEvent.click(button("Save appearance"));

        await expect.element(page.getByRole("alert")).toMatchTextContent(/^Unable to save appearance.*Request ID: r-1/);
        await expect.element(page.getByRole("combobox", { name: "Icon" })).toMatchTextContent("Book");
        await userEvent.click(button("Save appearance"));

        await expect.element(page.getByText("Appearance saved.")).toBeVisible();

        expect(update.mock.calls).toEqual(
          Array.from({ length: 2 }, () => [{ id: "t1", patch: { icon: "BOOK_OPEN" } }]),
        );

        expect(unsaved()).toBe(false);
        await expect.element(button("Save appearance")).toBeDisabled();
        await expect.element(page.getByRole("combobox", { name: "Icon" })).toMatchTextContent("Book");

        await userEvent.click(button("Reset appearance"));
        await expect.element(page.getByText("Appearance saved.", { exact: false })).not.toBeInTheDocument();
      },
    );

    test(
      "another icon leaves a wide-gamut color alone",
      { meta: { testcase: ["TICKET-SCREENS-TC-0111:7Xxk9CiW"] } },
      async () => {
        cleanup();
        const wide = { ...type, color: "oklch(0.7 0.4 30)" };
        get.mockResolvedValue(ok(wide));
        update.mockResolvedValue(ok({ ...wide, icon: "BOOK_OPEN" }));
        open(<TicketTypeDetails id="t1" />, { ticketTypes: { get, update } });
        await choose("Icon", "Book");
        await userEvent.click(button("Save appearance"));

        await expect.element(page.getByText("Appearance saved.")).toBeVisible();
        expect(update).toHaveBeenCalledExactlyOnceWith({ id: "t1", patch: { icon: "BOOK_OPEN" } });
        await expect.element(button("Color")).toHaveTextContent("No HEX equivalent");
      },
    );

    test(
      "the previews show the chosen icon and color before they are saved",
      { meta: { testcase: ["TICKET-SCREENS-TC-0176:-o1J89iA"] } },
      async () => {
        await choose("Icon", "Book");
        await userEvent.click(button("Color"));
        await userEvent.click(page.getByRole("button", { name: "Green" }));
        const color = () => (button("Color").element() as HTMLElement).dataset["colorValue"];

        // One preview in the form, and one for each theme in the color picker.
        await expect.poll(color).not.toBe(type.color);
        await expect.poll(previews).toEqual(Array.from({ length: 3 }, () => ["BOOK_OPEN", color()]));

        await userEvent.keyboard("{Escape}");
        await userEvent.click(button("Reset appearance"));
        await expect.poll(previews).toEqual([["TICKET", color()]]);
        expect(update).not.toHaveBeenCalled();
      },
    );

    test("an unfinished color cannot be saved", async () => {
      await userEvent.click(button("Color"));
      await userEvent.fill(page.getByLabelText("HEX"), "#123");

      await expect.element(page.getByText("Choose a valid HEX color.")).toBeVisible();
      await expect.element(button("Save appearance")).toBeDisabled();
    });

    test(
      "resetting the appearance chooses the defaults without saving them",
      { meta: { testcase: ["TICKET-SCREENS-TC-0116:ymL0qxT8"] } },
      async () => {
        await userEvent.click(button("Reset appearance"));

        await expect.element(page.getByRole("combobox", { name: "Icon" })).toMatchTextContent("Ticket");
        await expect.element(button("Reset appearance")).toBeDisabled();
        await expect.element(button("Save appearance")).toBeEnabled();
        expect(unsaved()).toBe(true);
        expect(update).not.toHaveBeenCalled();
      },
    );
  },
);

describe(
  "Ticket Fields",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-UI-0001"] },
  },
  () => {
    test(
      "a Field needs a key, a label and a data type, and a refusal keeps them",
      { meta: { testcase: ["TICKET-SCREENS-TC-0125:isquVvQN", "WORKSPACE-TC-0073:s5-ovlep"] } },
      async () => {
        const create = vi.fn().mockResolvedValueOnce(refused(409)).mockResolvedValueOnce({ ok: true, value: field });
        const unsaved = open(<TicketFieldsManagement />, { ticketFields: { create } });
        await userEvent.click(button("Create ticket field"));

        expect(unsaved()).toBe(false);
        await expect.element(button("Create ticket field")).toBeDisabled();
        await userEvent.fill(text("Key"), "severity");
        expect(unsaved()).toBe(true);
        await userEvent.fill(page.getByRole("textbox", { name: /^Field label/ }), "Severity");
        await expect.element(button("Create ticket field")).toBeDisabled();
        await userEvent.click(page.getByRole("combobox", { name: "Data type" }));
        await userEvent.click(page.getByRole("option").first());
        await userEvent.click(button("Create ticket field"));

        await expect
          .element(page.getByRole("alert"))
          .toMatchTextContent("The changes conflict with an existing field.");

        await expect.element(text("Key")).toHaveValue("severity");
        await userEvent.fill(text("Key"), "impact");
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
        await userEvent.fill(text("Key"), "severity");
        await userEvent.click(button("Create ticket field"));

        await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/org/default/ticket-fields/f1"));

        expect(create).toHaveBeenLastCalledWith(
          expect.objectContaining({ key: "severity", labels: { en: "Severity" } }),
        );

        expect(unsaved()).toBe(false);
      },
    );

    test("Cancel registers nothing", async () => {
      const create = vi.fn();
      open(<TicketFieldsManagement />, { ticketFields: { create } });
      await userEvent.click(button("Create ticket field"));
      await userEvent.fill(text("Key"), "severity");
      await userEvent.fill(page.getByRole("textbox", { name: /^Field label/ }), "Severity");
      await userEvent.click(page.getByRole("combobox", { name: "Data type" }));
      await expect.poll(() => page.getByRole("option").elements()).toHaveLength(7);
      await userEvent.click(page.getByRole("option", { name: "NUMBER" }));
      await userEvent.click(button("Cancel"));

      await expect.element(text("Key", { exact: false })).not.toBeInTheDocument();
      expect(create).not.toHaveBeenCalled();
    });

    test(
      "renaming sends the changed label and starts again from the saved one",
      {
        meta: {
          testcase: [
            "TICKET-SCREENS-TC-0126:0j_x4Jli",
            "TICKET-SCREENS-TC-0127:rRb2OCBu",
            "WORKSPACE-TC-0073:s5-ovlep",
          ],
        },
      },
      async () => {
        const renamed = { ...field, labels: { en: "Impact" } };

        const updateLabels = vi
          .fn()
          .mockResolvedValueOnce(refused(403))
          .mockResolvedValueOnce({ ok: true, value: renamed });

        const unsaved = open(<TicketFieldDetails id="f1" />, {
          ticketFields: { get: async () => ({ ok: true, value: field }), updateLabels },
        });

        const label = page.getByRole("textbox", { name: /^Field label/ });

        await expect.element(label).toHaveValue("Severity");
        await expect.element(button("Save changes")).toBeDisabled();
        await userEvent.fill(label, "");
        await expect.element(button("Save changes")).toBeDisabled();
        await userEvent.fill(label, "Impact");
        expect(unsaved()).toBe(true);
        await userEvent.click(button("Save changes"));

        await expect
          .element(page.getByRole("alert"))
          .toMatchTextContent("You do not have permission to make this change.");

        await expect.element(label).toHaveValue("Impact");
        await userEvent.click(button("Save changes"));

        await expect.element(page.getByText("Ticket field saved.")).toBeVisible();
        expect(updateLabels).toHaveBeenLastCalledWith({ id: "f1", labels: { en: "Impact" } });
        expect(unsaved()).toBe(false);
        await expect.element(label).toHaveValue("Impact");

        await userEvent.fill(label, "Priority");
        await userEvent.click(button("Cancel"));
        await expect.element(label).toHaveValue("Impact");
        await expect.element(button("Save changes")).toBeDisabled();
      },
    );
  },
);

describe(
  "labels with hidden characters",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-FR-0007", "GENERAL-FR-0006"] },
  },
  () => {
    const hidden = "Se\u200Bverity";
    const long = `${"a".repeat(100)}  ${"b".repeat(99)} `;

    test(
      "the create form keeps a refused label with its reason",
      { meta: { testcase: ["TICKETS-TC-0108:7qnh4ygl"] } },
      async () => {
        const create = vi.fn().mockResolvedValueOnce(refused(400)).mockResolvedValueOnce({ ok: true, value: field });
        open(<TicketFieldsManagement />, { ticketFields: { create } });
        await userEvent.click(button("Create ticket field"));
        await userEvent.fill(text("Key"), "severity");
        const label = page.getByRole("textbox", { name: /^Field label/ });
        await userEvent.fill(label, hidden);
        await userEvent.click(page.getByRole("combobox", { name: "Data type" }));
        await userEvent.click(page.getByRole("option").first());
        await userEvent.click(button("Create ticket field"));

        await expect.element(page.getByRole("alert")).toBeVisible();
        await expect.element(label).toHaveValue(hidden);
        await userEvent.fill(label, "Severity");
        await userEvent.click(button("Create ticket field"));

        await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/org/default/ticket-fields/f1"));
      },
    );

    test(
      "the label editor keeps a refused label, and shows a saved one as the server stored it",
      { meta: { testcase: ["TICKETS-TC-0108:7qnh4ygl"] } },
      async () => {
        const updateLabels = vi
          .fn()
          .mockResolvedValueOnce(refused(400))
          .mockResolvedValueOnce({ ok: true, value: { ...field, labels: { en: "Impact level" } } });

        open(<TicketFieldDetails id="f1" />, {
          ticketFields: { get: async () => ({ ok: true, value: field }), updateLabels },
        });

        const label = page.getByRole("textbox", { name: /^Field label/ });
        await userEvent.fill(label, hidden);
        await userEvent.click(button("Save changes"));

        await expect.element(page.getByRole("alert")).toBeVisible();
        await expect.element(label).toHaveValue(hidden);
        await userEvent.fill(label, "Impact  level");
        await userEvent.click(button("Save changes"));

        await expect.element(label).toHaveValue("Impact level");
      },
    );

    test("a label is measured as it will be stored", { meta: { testcase: ["TICKETS-TC-0103:FBOq_NUn"] } }, async () => {
      const stored = `${"a".repeat(100)} ${"b".repeat(99)}`;

      const updateLabels = vi.fn().mockResolvedValue({ ok: true, value: { ...field, labels: { en: stored } } });

      open(<TicketFieldDetails id="f1" />, {
        ticketFields: { get: async () => ({ ok: true, value: field }), updateLabels },
      });

      const label = page.getByRole("textbox", { name: /^Field label/ });
      await userEvent.fill(label, long);
      await userEvent.click(button("Save changes"));

      expect(updateLabels).toHaveBeenCalledWith({ id: "f1", labels: { en: long } });
      await expect.element(label).toHaveValue(stored);
    });
  },
);
