// @module-tag feature/general
// @module-tag feature/ticket-fields
// @module-tag feature/tickets

import type { Locale } from "@taskmigo/foundation/locale";
import { SDKProvider } from "@taskmigo/sdk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { page, userEvent, type Locator } from "vitest/browser";
import { afterEach, describe, expect, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { settingsIn, testZones, type TestZone } from "#/test/time-zones.ts";
import { typePlainly } from "#/test/type-plainly.ts";
import { TimeZoneSetting } from "../TimeZoneSetting.tsx";
import { DateTimeInput } from "./DateTimeInput.tsx";
import { FormTimeZoneContext, useFormTimeZone } from "./use-time-zone.ts";

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const failed = { ok: false, status: 503 };

const settings = (timeZone: TestZone) => ok(settingsIn(timeZone));

const saved = vi.fn<(value: string) => void>();

function DueForm({ stored, ...limits }: { stored: string; minimum?: string; maximum?: string }) {
  const [value, setValue] = useState(stored);

  return (
    <FormTimeZoneContext value={useFormTimeZone()}>
      {/* oxlint-disable-next-line react/forbid-elements -- Shows what the browser refuses to submit. */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          saved(value);
        }}
      >
        <DateTimeInput label="Due" value={value} onChange={setValue} {...limits} />
        <button type="submit">Save</button>
        <output data-testid="value">{value}</output>
      </form>
    </FormTimeZoneContext>
  );
}

function open(
  answer: () => Promise<unknown>,
  properties: Partial<Parameters<typeof DueForm>[0]> = {},
  locale: Locale = "en",
) {
  const accountSettings = {
    get: answer,
    timeZones: async () => ok(testZones),
    change: async ({ timeZone }: { timeZone: TestZone }) => settings(timeZone),
  };

  const client = new QueryClient();

  render(
    <IntlTestProvider locale={locale}>
      <QueryClientProvider client={client}>
        <SDKProvider sdk={{ accountSettings } as never}>
          <TimeZoneSetting />
          <DueForm stored="" {...properties} />
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return client;
}

const openIn = (zone: TestZone, properties?: Partial<Parameters<typeof DueForm>[0]>, locale?: Locale) =>
  open(async () => settings(zone), properties, locale);

const due = page.getByRole("group", { name: "Due" });
const date = page.getByLabelText("Due, date");
const time = page.getByLabelText("Due, time");
const value = page.getByTestId("value");
const offset = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });

// A click could start in the middle of an input.
const type = async (input: Locator, keys: string) => {
  await expect.element(input).toBeVisible();
  (input.element() as HTMLElement).focus();
  await userEvent.keyboard(keys);
};

describe("a date and time input", { meta: { requirement: ["GENERAL-FR-0005"] } }, () => {
  test(
    "reads the entry in the account's time zone and names it with the offset of that date",
    { meta: { testcase: ["TICKET-SCREENS-TC-0048:BAV6yn5Q"] } },
    async () => {
      openIn("America/New_York");
      await userEvent.fill(date, "2026-07-01");
      await userEvent.fill(time, "09:30");

      await expect.element(value).toHaveTextContent("2026-07-01T13:30:00.000Z");
      await expect.element(due).toMatchTextContent("America/New_York (UTC-04:00)");
      await userEvent.fill(date, "2026-12-20");
      await expect.element(value).toHaveTextContent("2026-12-20T14:30:00.000Z");
      await expect.element(due).toMatchTextContent("America/New_York (UTC-05:00)");
    },
  );

  test("shows a stored moment with its seconds", async () => {
    openIn("Asia/Ho_Chi_Minh", { stored: "2026-12-20T18:00:07Z" });

    await expect.element(date).toHaveValue("2026-12-21");
    await expect.element(time).toHaveValue("01:00:07");
    await expect.element(value).toHaveTextContent("2026-12-20T18:00:07Z");
  });

  test(
    "explains a time that does not exist",
    {
      meta: {
        requirement: ["GENERAL-AC-0010"],
        testcase: ["TICKET-SCREENS-TC-0050:K9SRF3f1", "TICKET-SCREENS-TC-0077:veiEKnEu"],
      },
    },
    async () => {
      openIn("America/New_York");
      await userEvent.fill(date, "2026-03-08");
      await userEvent.fill(time, "02:30");

      await expect.element(page.getByRole("alert")).toMatchTextContent("the clocks go from 02:00 to 03:00");
      await expect.element(time).toHaveAccessibleDescription(/America\/New_York.*This time does not exist/);
      await expect.element(value).toMatchTextContent(/^2026-03-08T02:30$/);
      await userEvent.fill(time, "03:30");
      await expect.element(value).toHaveTextContent("2026-03-08T07:30:00.000Z");
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    },
  );

  test(
    "asks which of two moments is meant",
    {
      meta: {
        requirement: ["GENERAL-AC-0011"],
        testcase: ["TICKET-SCREENS-TC-0051:Th3TMwGB", "TICKET-SCREENS-TC-0052:3bdSZQGY"],
      },
    },
    async () => {
      openIn("America/New_York");
      await userEvent.fill(date, "2026-11-01");
      await userEvent.fill(time, "01:30");

      await expect.element(due).toMatchTextContent("this time occurs twice");
      await expect.element(offset("UTC-04:00")).toHaveAttribute("aria-pressed", "false");
      await expect.element(offset("UTC-05:00")).toHaveAttribute("aria-pressed", "false");
      await expect.element(value).toMatchTextContent(/^2026-11-01T01:30$/);
      await userEvent.click(offset("UTC-05:00"));
      await expect.element(value).toHaveTextContent("2026-11-01T06:30:00.000Z");
      await userEvent.click(offset("UTC-04:00"));
      await expect.element(value).toHaveTextContent("2026-11-01T05:30:00.000Z");
      await expect.element(due).toMatchTextContent("America/New_York (UTC-04:00)");
      await userEvent.fill(time, "03:30");
      await expect.element(value).toHaveTextContent("2026-11-01T08:30:00.000Z");
      await expect.element(offset("UTC-04:00", { exact: false })).not.toBeInTheDocument();
    },
  );

  test("shows the offset of a stored moment that occurs twice", async () => {
    openIn("America/New_York", { stored: "2026-11-01T06:30:00Z" });

    await expect.element(offset("UTC-05:00")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(offset("UTC-04:00"));
    await expect.element(value).toHaveTextContent("2026-11-01T05:30:00.000Z");
  });

  test(
    "refuses a date without a time and allows no value at all",
    { meta: { testcase: ["TICKET-SCREENS-TC-0077:veiEKnEu"] } },
    async () => {
      saved.mockClear();
      openIn("Asia/Ho_Chi_Minh");
      await userEvent.fill(date, "2026-12-20");
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      await userEvent.click(page.getByRole("button", { name: "Save" }));

      await expect.element(page.getByRole("alert")).toHaveTextContent("Enter both a date and a time.");
      await expect.element(time).toHaveAccessibleDescription(/Enter both a date and a time/);
      expect(saved).not.toHaveBeenCalled();
      await userEvent.fill(date, "");
      await userEvent.click(page.getByRole("button", { name: "Save" }));
      await vi.waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith(""));
    },
  );

  test(
    "states its limits, each with the offset of its own date",
    { meta: { testcase: ["TICKET-SCREENS-TC-0064:QV7kKqxY", "TICKET-SCREENS-TC-0077:veiEKnEu"] } },
    async () => {
      openIn("America/New_York", { minimum: "2026-07-01T13:00:00Z", maximum: "2026-12-31T17:00:07Z" });

      await expect
        .element(date)
        .toHaveAccessibleDescription(/From Jul 1, 2026, 09:00 \(UTC-04:00\) to Dec 31, 2026, 12:00:07 \(UTC-05:00\)/);
    },
  );

  test.each([
    ["2026-12-19", "This is before the first accepted time."],
    ["2026-12-22", "This is after the last accepted time."],
  ])(
    "refuses %s outside its limits, but not the limits themselves",
    { meta: { testcase: ["TICKET-SCREENS-TC-0065:TUAHUz1y"] } },
    async (outside, reason) => {
      openIn("Asia/Tokyo", { minimum: "2026-12-20T02:00:00Z", maximum: "2026-12-21T02:00:00Z" });
      await userEvent.fill(date, outside);
      await userEvent.fill(time, "11:00");
      await expect.element(page.getByRole("alert")).toHaveTextContent(reason);
      for (const limit of ["2026-12-20", "2026-12-21"]) {
        await userEvent.fill(date, limit);
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      }
    },
  );

  test("writes its limits in the interface language", async () => {
    openIn("America/New_York", { minimum: "2026-07-01T13:00:00Z" }, "ja");

    await expect.element(due).toMatchTextContent("2026年7月1日 09:00 (UTC-04:00) or later");
  });

  test(
    "keeps every key while a date and a time are typed",
    { meta: { testcase: ["TICKET-SCREENS-TC-0070:LJFZauYw"] } },
    async () => {
      // WebKit moves on to AM and PM only when it is told to.
      const [dateKeys, timeKeys] = ["11/01/2026", "01:30{ArrowRight}AM"];
      const plainDate = await typePlainly("date", "", dateKeys);
      const plainTime = await typePlainly("time", "", timeKeys);
      openIn("America/New_York");
      await type(date, dateKeys);
      await type(time, timeKeys);

      await expect.element(date).toHaveValue(plainDate.value);
      await expect.element(time).toHaveValue(plainTime.value);
    },
  );

  test.each(["05", "00", "{ArrowUp}{ArrowUp}"])(
    "keeps the hour and minute while %s is typed as seconds",
    { meta: { testcase: ["TICKET-SCREENS-TC-0071:W67AZ105"] } },
    async (keys) => {
      const toSeconds = "{ArrowRight}{ArrowRight}" + keys;
      const plain = await typePlainly("time", "09:30:59", toSeconds);
      openIn("America/New_York", { stored: "2026-12-20T14:30:59Z" });
      await type(time, toSeconds);

      await expect.element(time).toHaveValue(plain.value);

      await expect
        .poll(() => Date.parse(value.element().textContent))
        .toBe(Date.parse(`2026-12-20T${plain.value}-05:00`));
    },
  );

  test(
    "keeps the chosen offset while another time that occurs twice is entered",
    { meta: { testcase: ["TICKET-SCREENS-TC-0053:tel2sLY3"] } },
    async () => {
      openIn("America/New_York", { stored: "2026-11-01T06:30:00Z" });
      await userEvent.fill(time, "00:30");
      await expect.element(offset("UTC-05:00", { exact: false })).not.toBeInTheDocument();
      await userEvent.fill(time, "01:45");

      await expect.element(offset("UTC-05:00")).toHaveAttribute("aria-pressed", "true");
      await expect.element(value).toHaveTextContent("2026-11-01T06:45:00.000Z");
    },
  );

  test(
    "does not take a date of which only a part is typed for no value",
    { meta: { testcase: ["TICKET-SCREENS-TC-0073:3gvUxKmJ"] } },
    async () => {
      const { halfTyped } = await typePlainly("date", "", "12/31");
      openIn("America/New_York");
      await type(date, "12/31");
      await userEvent.click(page.getByRole("button", { name: "Save" }));

      await expect.element(value).toMatchTextContent(halfTyped ? /^T$/ : /^$/);
      await expect.element(page.getByText("Enter both a date and a time.")).toHaveLength(halfTyped ? 1 : 0);
    },
  );

  test(
    "removes a stored value as soon as its last part is cleared, before the input is left",
    { meta: { testcase: ["TICKET-SCREENS-TC-0074:WAmQCPyO"] } },
    async () => {
      const keys = "{Backspace}{ArrowRight}".repeat(3);
      const plain = await typePlainly("time", "09:30", keys);
      openIn("America/New_York", { stored: "2026-12-20T14:30:00Z" });
      await type(date, keys);
      await type(time, keys);

      const removed = !plain.value && !plain.halfTyped;
      await expect.poll(() => value.element().textContent === "").toBe(removed);
    },
  );

  test(
    "lets the keyboard choose which of two moments is meant",
    { meta: { testcase: ["TICKET-SCREENS-TC-0078:qefOTPYP"] } },
    async () => {
      openIn("America/New_York");
      await userEvent.fill(date, "2026-11-01");
      await userEvent.fill(time, "01:30");
      await expect.element(page.getByRole("group", { name: /^Due The clocks go back/ })).toBeVisible();
      (offset("UTC-04:00").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}{Enter}");

      await expect.element(value).toHaveTextContent("2026-11-01T06:30:00.000Z");
    },
  );
});

describe("the time zone of an open form", { meta: { requirement: ["GENERAL-FR-0005"] } }, () => {
  test(
    "follows the account while preserving the entered instant",
    { meta: { requirement: ["GENERAL-AC-0012"], testcase: ["TICKET-SCREENS-TC-0058:LBPzp6QB"] } },
    async () => {
      openIn("Asia/Ho_Chi_Minh");
      await userEvent.fill(date, "2026-12-20");
      await userEvent.fill(time, "09:30");
      await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
      await userEvent.click(page.getByRole("option", { name: "Asia/Tokyo (UTC+09:00)" }));
      await expect.element(page.getByText("Time zone saved.")).toBeVisible();

      await expect.element(due).toMatchTextContent("Asia/Tokyo (UTC+09:00)");
      await expect.element(time).toHaveValue("11:30");
      await expect.element(value).toHaveTextContent("2026-12-20T02:30:00.000Z");
      await userEvent.fill(time, "12:30");
      await expect.element(value).toHaveTextContent("2026-12-20T03:30:00.000Z");
    },
  );

  test("keeps unfinished text when the account changes", async () => {
    openIn("America/New_York");
    await userEvent.fill(date, "2026-11-01");
    await userEvent.fill(time, "01:30");
    await expect.element(value).toHaveTextContent("2026-11-01T01:30");
    await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
    await userEvent.click(page.getByRole("option", { name: "Asia/Tokyo (UTC+09:00)" }));
    await expect.element(page.getByText("Time zone saved.")).toBeVisible();
    await expect.element(date).toHaveValue("2026-11-01");
    await expect.element(time).toHaveValue("01:30");
    await expect.element(value).toHaveTextContent("2026-11-01T01:30");
    await expect.element(due).toMatchTextContent("Asia/Tokyo");
    await expect.element(due).toMatchTextContent("Confirm this time in the new time zone.");
    const confirm = page.getByRole("button", { name: "Confirm time" });
    (confirm.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(value).toHaveTextContent("2026-10-31T16:30:00.000Z");
    await expect.element(time).toHaveFocus();
  });

  test(
    "requires a choice when retained text is repeated in the new zone",
    { meta: { testcase: ["TICKET-SCREENS-TC-0179:OoPNCVS3"] } },
    async () => {
      openIn("America/New_York");
      await userEvent.fill(date, "2026-11-01");
      await userEvent.fill(time, "01:30");
      await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
      await userEvent.click(page.getByRole("option", { name: "Asia/Tokyo (UTC+09:00)" }));
      await expect.element(due).toMatchTextContent("Asia/Tokyo");
      await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
      await userEvent.click(page.getByRole("option", { name: "America/New_York (UTC-05:00)" }));
      await expect.element(due).toMatchTextContent("America/New_York");
      await expect.element(date).toHaveValue("2026-11-01");
      await expect.element(time).toHaveValue("01:30");
      await expect.element(value).toHaveTextContent("2026-11-01T01:30");
      await expect.element(offset("UTC-04:00")).toBeVisible();
      await expect.element(offset("UTC-05:00")).toBeVisible();
      await userEvent.click(offset("UTC-05:00"));
      await expect.element(value).toHaveTextContent("2026-11-01T06:30:00.000Z");
    },
  );

  test(
    "locks the value until the time zone can be read",
    { meta: { testcase: ["TICKET-SCREENS-TC-0060:pbQ265zN"] } },
    async () => {
      const answer = Promise.withResolvers<unknown>();
      const get = vi.fn(async () => settings("Asia/Ho_Chi_Minh") as unknown).mockReturnValueOnce(answer.promise);
      const client = open(get, { stored: "2026-12-20T18:00:00Z" });

      await expect.element(due).toMatchTextContent("Loading your time zone…");
      await expect.element(date).not.toBeInTheDocument();
      answer.resolve(failed);
      await expect.element(due).toMatchTextContent("Dec 20, 2026, 18:00 (UTC+00:00)");
      await expect.element(due).toMatchTextContent("This cannot be changed until your time zone is loaded.");
      await expect.element(date).not.toBeInTheDocument();
      await client.refetchQueries();
      await expect.element(time).toHaveValue("01:00");
      await expect.element(due).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
    },
  );
});
