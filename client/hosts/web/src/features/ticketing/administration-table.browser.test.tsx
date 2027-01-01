import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketFieldsManagement } from "./ticket-fields/TicketFieldsManagement.tsx";
import { TicketTypesManagement } from "./ticket-types/TicketTypesManagement.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

const list = (data: unknown[]) => async () => ({ ok: true, value: { success: true, data, meta: {} } });

const entry = (name: string) => ({
  id: name,
  key: name.toLowerCase(),
  name,
  labels: { en: name },
  dataType: "STRING",
  status: "ACTIVE",
  color: "blue",
  icon: "ticket",
});

const data = [entry("Hardware"), entry("Software")];
const sdk = { ticketFields: { list: list(data) }, ticketTypes: { list: list(data) } } as never;

const lists = [
  ["Ticket Fields", TicketFieldsManagement],
  ["Ticket Types", TicketTypesManagement],
] as const;

test.each(lists)(
  "[#667] [#671] the %s list drops its filter and sorting when it is left, and reports no console error",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: {
      requirement: ["TICKET-TYPE-UI-0001"],
      testcase: ["TICKET-SCREENS-TC-0109:xwHgMDOH"],
    },
  },
  async (_, Management) => {
    const consoleError = vi.spyOn(console, "error");
    const client = new QueryClient();

    const screen = (open: boolean) => (
      <IntlTestProvider>
        <QueryClientProvider client={client}>
          <SDKProvider sdk={sdk}>{open && <Management />}</SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>
    );

    const { rerender } = render(screen(true));
    const hardware = page.getByRole("link", { name: "Hardware" });
    const software = page.getByRole("link", { name: "Software" });

    await expect.element(software).toBeVisible();
    await page.getByRole("button", { name: "Filter" }).click();
    await page.getByLabelText("Name").fill("hard");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect.element(software).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Sort" }).click();
    await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
    await page.getByRole("button", { name: "Apply sorting" }).click();
    await expect.element(page.getByRole("button", { name: "Sort (1)" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter (1)" })).toBeVisible();

    rerender(screen(false));
    await expect.element(hardware).not.toBeInTheDocument();
    rerender(screen(true));

    await expect.element(software).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Sort" })).toBeVisible();
    expect(consoleError).not.toHaveBeenCalled();
  },
);

const meta = { requirement: ["TICKET-TYPE-UI-0001"] };
/** The open panel hides the table from assistive technology. */
const header = () => document.querySelector("thead")?.textContent;

const atWidth = (width: number, keyShown: boolean) =>
  lists.map(([name, Management]) => ({ name, Management, width, keyShown }));

/** The case states both lists, so each row of a size declares it. */
const remembered = (testcase: string) => ({ ...meta, testcase: [testcase] });

const title = "the $name list shows the chosen columns at a width of $width, and Reset brings back those of that size";

async function expectChosenColumns({ Management, width, keyShown }: ReturnType<typeof atWidth>[number]) {
  await page.viewport(width, 844);

  render(
    <FeatureTestProvider sdk={sdk}>
      <Management />
    </FeatureTestProvider>,
  );

  await expect.element(page.getByRole("link", { name: "Hardware" })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Columns" }));
  const key = page.getByRole("checkbox", { name: "Key" });
  await expect.element(page.getByRole("checkbox", { name: /^Name/ })).toBeDisabled();
  await expect.poll(() => header()?.includes("Key")).toBe(keyShown);

  await userEvent.click(key);
  await expect.poll(() => header()?.includes("Key")).toBe(!keyShown);

  await userEvent.click(page.getByRole("button", { name: "Reset" }));
  await expect.poll(() => header()?.includes("Key")).toBe(keyShown);
}

test.each(atWidth(1440, true))(
  title,
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: remembered("TICKET-ADMINISTRATION-TC-0001:it0QS9DG"),
  },
  expectChosenColumns,
);

test.each(atWidth(390, false))(
  title,
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: remembered("TICKET-ADMINISTRATION-TC-0002:jToTkMQS"),
  },
  expectChosenColumns,
);

test.each(lists)(
  "a filter without a match in the %s list offers to clear it",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine], meta },
  async (_, Management) => {
    render(
      <FeatureTestProvider sdk={sdk}>
        <Management />
      </FeatureTestProvider>,
    );

    const hardware = page.getByRole("link", { name: "Hardware" });
    await expect.element(hardware).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Filter" }));
    await userEvent.fill(page.getByLabelText("Name"), "nothing");
    await userEvent.click(page.getByRole("button", { name: "Apply filters" }));
    await expect.element(hardware).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Clear filters" }));

    await expect.element(hardware).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter" })).toBeVisible();
  },
);

/** Opens the list at this width and shows its column choices. */
async function visitColumns(Management: ComponentType, width: number) {
  cleanup();
  await page.viewport(width, 844);

  render(
    <FeatureTestProvider sdk={sdk}>
      <Management />
    </FeatureTestProvider>,
  );

  await expect.element(page.getByRole("link", { name: "Hardware" })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Columns" }));
}

test.each(lists)(
  "the columns chosen on a compact and on a wide screen are remembered separately in the %s list",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: remembered("TICKET-ADMINISTRATION-TC-0003:kOwlppfU"),
  },
  async (_, Management) => {
    const key = page.getByRole("checkbox", { name: "Key" });
    const status = page.getByRole("checkbox", { name: "Status" });

    try {
      await visitColumns(Management, 390);
      await userEvent.click(key);
      await expect.element(key).toBeChecked();

      await visitColumns(Management, 1440);
      await expect.element(status).toBeChecked();
      await userEvent.click(status);
      await expect.element(status).not.toBeChecked();

      await visitColumns(Management, 390);
      await expect.element(key).toBeChecked();
      await expect.element(status).toBeChecked();

      await visitColumns(Management, 1440);
      await expect.element(status).not.toBeChecked();
      await expect.element(key).toBeChecked();
    } finally {
      await page.viewport(1024, 768);
    }
  },
);
