import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TemplateVersion } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TimeZoneSetting } from "#/features/account/TimeZoneSetting.tsx";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { settingsIn, testZones, type TestZone } from "#/test/time-zones.ts";
import { typePlainly } from "#/test/type-plainly.ts";
import { TicketTemplateActivation } from "./TicketTemplateActivation.tsx";
import { TicketTemplateHistory } from "./TicketTemplateHistory.tsx";
import { TicketTypesManagement } from "./TicketTypesManagement.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams() }));

const pagination = { offset: { currentPage: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: { pagination } } });
const minimum = "2026-12-20T02:00:00.123456Z";

const registered = (id: string, dataType: string) => ({
  id,
  key: id,
  labels: { en: id },
  dataType,
  status: "ACTIVE",
  publishedOptions: [],
  operators: [],
  sortable: true,
  nullable: true,
});

const version = {
  id: "v1",
  version: 1,
  status: "ACTIVE",
  fields: [
    {
      fieldId: "due",
      key: "due",
      dataType: "DATETIME",
      labels: { en: "due" },
      required: false,
      constraints: { minimum },
    },
    { fieldId: "day", key: "day", dataType: "DATE", labels: { en: "day" }, required: false, constraints: {} },
  ],
} as unknown as TemplateVersion;

const account = vi.fn<() => Promise<unknown>>();
const activate = vi.fn<(input: { fields: unknown }) => Promise<unknown>>();
const create = vi.fn<(input: { fields: unknown }) => Promise<unknown>>();

beforeEach(() => {
  account.mockReset();
  activate.mockReset().mockResolvedValue(ok({ ...version, id: "v2", version: 2 }));
  create.mockReset().mockResolvedValue(ok({ id: "t1" }));
});

afterEach(cleanup);

function open(zone?: TestZone, screen: "version" | "type" = "version") {
  account.mockResolvedValue(zone ? ok(settingsIn(zone)) : { ok: false, status: 503 });

  const sdk = {
    ticketTypes: { list: async () => ok([]), createTemplate: activate, create },
    ticketFields: { list: async () => ok([registered("due", "DATETIME"), registered("day", "DATE")]) },
    accountSettings: {
      get: account,
      timeZones: async () => ok(testZones),
      change: async ({ timeZone }: { timeZone: TestZone }) => ok(settingsIn(timeZone)),
    },
  };

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <DialogScope>
              <TimeZoneSetting />
              {screen === "version" ? (
                <TicketTemplateActivation
                  ticketTypeId="t1"
                  initial={version}
                  onCancel={() => {}}
                  onActivated={() => {}}
                />
              ) : (
                <TicketTypesManagement />
              )}
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

const button = (name: string) => page.getByRole("button", { name });
const input = (name: string, options?: { exact: boolean }) => page.getByLabelText(name, options);
const limit = (name: string) => page.getByRole("group", { name });

async function enter(name: string, date: string, time: string) {
  await userEvent.fill(input(`${name}, date`), date);
  await userEvent.fill(input(`${name}, time`), time);
}

async function closeSheet() {
  if (button("Done").query()) {
    await userEvent.click(button("Done"));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  }
}

async function edit(name: string) {
  await closeSheet();
  await userEvent.click(button(`Edit ${name}`));
}

async function review() {
  await closeSheet();
  await userEvent.click(button("Review changes"));

  return page.getByRole("dialog");
}

const constraints = () => activate.mock.calls.map(([{ fields }]) => fields);

/** The ways to close the sheet of a Field on a compact screen. */
const sheetClosers = [
  { control: "Done", close: () => userEvent.click(button("Done")) },
  { control: "Close", close: () => userEvent.click(page.getByRole("button", { name: "Close", exact: true })) },
  {
    control: "the page outside it",
    close: () =>
      userEvent.click(document.querySelector('[data-slot="sheet-overlay"]')!, { position: { x: 10, y: 10 } }),
  },
];

test.each(sheetClosers)(
  "on a compact screen, the sheet of a Field closed by $control keeps its draft",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: { requirement: ["TICKET-FIELD-UI-0001"], testcase: ["TICKET-ADMINISTRATION-TC-0006:acCPBCer"] },
  },
  async ({ close }) => {
    const { innerWidth, innerHeight } = globalThis;
    const label = page.getByRole("textbox", { name: /^Field label/ });
    const required = page.getByRole("switch", { name: "Required" });
    await page.viewport(390, 844);

    try {
      open("Asia/Ho_Chi_Minh");
      await userEvent.click(button("Edit due"));
      await userEvent.fill(label, "Deadline");
      await userEvent.click(required);

      await close();

      await expect.element(label).not.toBeInTheDocument();
      await expect.element(page.getByText("0 added · 1 modified · 0 removed")).toBeVisible();

      await expect.element(button("Edit Deadline")).toMatchTextContent("Modified");
      await userEvent.click(button("Edit Deadline"));

      await expect.element(label).toHaveValue("Deadline");
      await expect.element(required).toBeChecked();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

/** Opens the Template and leaves a maximum of which only a part is typed, with `key` as the last key. */
async function typeHalfMaximum(key: string) {
  const typed = await typePlainly("date", "", "12/31");
  open("America/New_York");
  await edit("due");
  await userEvent.click(page.getByRole("switch", { name: "Required" }));
  await expect.element(input("Maximum, date")).toBeVisible();
  (input("Maximum, date").element() as HTMLElement).focus();
  await userEvent.keyboard("12/31" + key);

  return typed;
}

const expectReview = async (blocked: boolean) => {
  const review = button("Review changes");
  await (blocked ? expect.element(review).toBeDisabled() : expect.element(review).toBeEnabled());
};

describe(
  "date and time limits of a Template",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes],
    meta: { requirement: ["TICKET-FIELD-UI-0001", "GENERAL-FR-0005"] },
  },
  () => {
    test(
      "are entered, reviewed and stored in the time zone of the account",
      {
        tags: [Browsers.Fine],
        meta: { testcase: ["TICKET-SCREENS-TC-0139:M0_dUJTJ", "TICKET-SCREENS-TC-0141:q8qRqZjZ"] },
      },
      async () => {
        open("Asia/Ho_Chi_Minh");
        await edit("due");
        await expect.element(limit("Minimum")).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(input("Minimum, time")).toHaveValue("09:00:00.123");
        await enter("Maximum", "2026-12-31", "18:30");
        await edit("day");
        await userEvent.fill(input("Maximum"), "2026-12-31");
        const dialog = await review();
        await expect.element(dialog).toMatchTextContent("Dec 31, 2026, 18:30 (UTC+07:00)");
        await userEvent.click(button("Activate version 2"));

        await expect
          .poll(constraints)
          .toMatchObject([
            [
              { constraints: { minimum, maximum: "2026-12-31T11:30:00.000Z" } },
              { constraints: { maximum: "2026-12-31" } },
            ],
          ]);
      },
    );

    test(
      "keep a stored limit exactly when the same moment is entered again",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0141:q8qRqZjZ"] } },
      async () => {
        open("Asia/Ho_Chi_Minh");
        await edit("due");
        await userEvent.fill(input("Minimum, time"), "10:00");
        await userEvent.fill(input("Minimum, time"), "09:00:00.123");
        await closeSheet();
        await expect.element(button("Review changes")).toBeDisabled();
        await edit("due");
        await userEvent.click(page.getByRole("switch", { name: "Required" }));
        await review();
        await userEvent.click(button("Activate version 2"));

        await expect.poll(constraints).toMatchObject([[{ required: true, constraints: { minimum } }, {}]]);
      },
    );

    test("keep what was entered when the review is left for more editing", { tags: [Browsers.Fine] }, async () => {
      open("Asia/Ho_Chi_Minh");
      await edit("due");
      await enter("Maximum", "2026-12-31", "18:30");
      const dialog = await review();
      await userEvent.click(dialog.getByRole("button", { name: "Keep editing" }));

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(page.getByText("0 added · 1 modified · 0 removed")).toBeVisible();
      await edit("due");
      await expect.element(input("Maximum, date")).toHaveValue("2026-12-31");
      expect(activate).not.toHaveBeenCalled();
    });

    test(
      "keep one time zone when the account changes, also in the review",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0142:4BILpgxI"] } },
      async () => {
        open("Asia/Ho_Chi_Minh");
        await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
        await userEvent.click(page.getByRole("option", { name: "Asia/Tokyo (UTC+09:00)" }));
        await expect.element(page.getByText("Time zone saved.")).toBeVisible();
        await edit("due");
        await expect.element(limit("Minimum")).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await enter("Maximum", "2026-12-31", "18:30");

        await expect.element(await review()).toMatchTextContent("Dec 31, 2026, 18:30 (UTC+07:00)");
      },
    );

    test(
      "block the review while one is unfinished, and keep it while another Field is edited",
      {
        tags: [Browsers.Fine],
        meta: {
          testcase: [
            "TICKET-SCREENS-TC-0144:oBzX-oSX",
            "TICKET-SCREENS-TC-0147:PNTWZ54A",
            "TICKET-SCREENS-TC-0151:DpysX07I",
          ],
        },
      },
      async () => {
        open("America/New_York");
        await edit("due");
        for (const [date, time, reason] of [
          ["2026-12-31", "", "Enter both a date and a time."],
          ["2026-03-08", "02:30", "This time does not exist"],
          ["2026-11-01", "01:30", "this time occurs twice"],
          ["9999-12-31", "23:59", "This is after the last accepted time."],
        ] as const) {
          await enter("Maximum", date, time);
          await edit("day");
          await closeSheet();
          await expect.element(button("Edit due")).toMatchTextContent("Enter valid bounds for this field type.");
          await expect.element(button("Review changes")).toBeDisabled();
          await edit("due");
          await expect.element(input("Maximum, date")).toHaveValue(date);
          await expect.element(limit("Maximum")).toMatchTextContent(reason);
        }
      },
    );

    test(
      "block the review while only a part of one is typed, and another Field is opened",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0145:RRCR6F6p"] } },
      async () => {
        const { halfTyped } = await typeHalfMaximum("{Tab}");
        await edit("day");
        await closeSheet();

        await expectReview(halfTyped);
      },
    );

    test(
      "block the review while only a part of one is typed, and Escape closes the sheet",
      { tags: [Browsers.Touch], meta: { testcase: ["TICKET-SCREENS-TC-0146:fB6Ov4o3"] } },
      async () => {
        const { innerWidth, innerHeight } = globalThis;
        await page.viewport(390, 844);

        try {
          const { halfTyped } = await typeHalfMaximum("{Escape}");
          await expect.element(input("Maximum, date")).not.toBeInTheDocument();

          await expectReview(halfTyped);
        } finally {
          await page.viewport(innerWidth, innerHeight);
        }
      },
    );

    // Close is left out: leaving a partly typed date shows its problem, the sheet grows and Close moves from under the tap.
    test.each(sheetClosers.filter(({ control }) => control !== "Close"))(
      "block the review while only a part of one is typed, and $control closes the sheet",
      { tags: [Browsers.Touch] },
      async ({ close }) => {
        const { innerWidth, innerHeight } = globalThis;
        await page.viewport(390, 844);

        try {
          const { halfTyped } = await typeHalfMaximum("{Tab}");
          await close();
          await expect.element(input("Maximum, date")).not.toBeInTheDocument();

          await expectReview(halfTyped);
        } finally {
          await page.viewport(innerWidth, innerHeight);
        }
      },
    );

    test(
      "refuse a minimum after the maximum, but not the same moment",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0149:Fqp2xLtw"] } },
      async () => {
        open("America/New_York");
        await edit("due");
        await enter("Minimum", "2026-11-01", "01:30");
        await userEvent.click(limit("Minimum").getByRole("button", { name: "UTC-05:00" }));
        await enter("Maximum", "2026-11-01", "01:30");
        await userEvent.click(limit("Maximum").getByRole("button", { name: "UTC-04:00" }));
        await expect.element(page.getByRole("alert")).toHaveTextContent("Minimum cannot exceed maximum.");
        await userEvent.click(limit("Maximum").getByRole("button", { name: "UTC-05:00" }));
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      },
    );

    test(
      "stay as they are while the time zone cannot be read",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0148:9MowzBCR"] } },
      async () => {
        open();
        await edit("due");
        await expect.element(limit("Minimum")).toMatchTextContent("Dec 20, 2026, 02:00 (UTC+00:00)");
        await expect.element(input("Minimum, date", { exact: false })).not.toBeInTheDocument();
        await userEvent.click(page.getByRole("switch", { name: "Required" }));
        await review();
        await userEvent.click(button("Activate version 2"));

        await expect.poll(constraints).toMatchObject([[{ required: true, constraints: { minimum } }, {}]]);
      },
    );

    test(
      "work the same in the first Template of a new Type, and an emptied one is removed",
      {
        tags: [Browsers.Fine],
        meta: { testcase: ["TICKET-SCREENS-TC-0140:CuBk4pYo", "TICKET-SCREENS-TC-0151:DpysX07I"] },
      },
      async () => {
        open("Asia/Ho_Chi_Minh", "type");
        await userEvent.click(button("Create ticket type"));
        await userEvent.fill(input("Key"), "release");
        await userEvent.fill(input("Name"), "Release");
        await userEvent.click(button("Add field"));
        await userEvent.click(page.getByRole("checkbox", { name: /due/ }));
        await userEvent.click(button("Add 1 field"));
        await edit("due");
        await enter("Minimum", "2026-12-20", "09:00");
        await enter("Maximum", "2026-12-31", "18:30");
        await enter("Minimum", "", "");
        await closeSheet();
        await userEvent.click(button("Create ticket type"));

        await expect.poll(() => create.mock.calls.length).toBe(1);

        expect(create.mock.calls[0]?.[0].fields).toMatchObject([
          { fieldId: "due", constraints: { maximum: "2026-12-31T11:30:00.000Z" } },
        ]);

        expect(create.mock.calls[0]?.[0].fields).not.toMatchObject([{ constraints: { minimum: expect.anything() } }]);
      },
    );
  },
);

describe(
  "labels of a new Template version",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-FR-0007", "GENERAL-FR-0006"] },
  },
  () => {
    const label = page.getByRole("textbox", { name: /^Field label/ });

    async function activateWith(text: string) {
      await edit("due");
      await userEvent.fill(label, text);
      await review();
      await userEvent.click(button("Activate version 2"));
    }

    test("a refused label stays with its reason", { meta: { testcase: ["TICKETS-TC-0108:7qnh4ygl"] } }, async () => {
      activate.mockResolvedValueOnce({ ok: false, status: 400, requestId: "r-1" });
      open("Asia/Ho_Chi_Minh");
      await activateWith("d\u200Bue");

      await expect.element(page.getByRole("alert")).toBeVisible();
      await userEvent.click(button("Edit d\u200Bue"));
      await expect.element(label).toHaveValue("d\u200Bue");
    });

    test("a label is measured as it will be stored", { meta: { testcase: ["TICKETS-TC-0103:FBOq_NUn"] } }, async () => {
      const long = `${"a".repeat(100)}  ${"b".repeat(99)} `;
      open("Asia/Ho_Chi_Minh");
      await activateWith(long);

      await expect.poll(constraints).toMatchObject([[{ labels: { en: long } }, {}]]);
    });
  },
);

describe(
  "an activated Template version",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-FR-0007", "GENERAL-FR-0006"] },
  },
  () => {
    test("shows its labels as stored", { meta: { testcase: ["TICKETS-TC-0099:WMB5J3UR"] } }, async () => {
      const first = { ...version, activatedAt: "2026-12-20T00:00:00Z" };

      const second = {
        ...first,
        id: "v2",
        version: 2,
        fields: [{ ...version.fields[0]!, labels: { en: "Due date, as stored" } }],
      };

      const stored = [first];

      const sdk = {
        ticketTypes: {
          listTemplates: async () => ok([...stored]),
          getTemplate: async ({ templateVersionId }: { templateVersionId: string }) =>
            ok(stored.find(({ id }) => id === templateVersionId)),
          createTemplate: async () => {
            stored.splice(0, 1, { ...first, status: "SUPERSEDED" }, second);

            return ok(second);
          },
        },
        ticketFields: { list: async () => ok([registered("due", "DATETIME"), registered("day", "DATE")]) },
        accountSettings: { get: async () => ok(settingsIn("Asia/Ho_Chi_Minh")), timeZones: async () => ok(testZones) },
      };

      render(
        <IntlTestProvider>
          <AllowedUi>
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
              <SDKProvider sdk={sdk as never}>
                <DialogScope>
                  <TicketTemplateHistory ticketTypeId="t1" />
                </DialogScope>
              </SDKProvider>
            </QueryClientProvider>
          </AllowedUi>
        </IntlTestProvider>,
      );

      await userEvent.click(button("Create new version"));
      await edit("due");
      await userEvent.fill(page.getByRole("textbox", { name: /^Field label/ }), "Due  date");
      await review();
      await userEvent.click(button("Activate version 2"));

      await expect.element(page.getByText("Due date, as stored").first()).toBeVisible();
    });
  },
);
