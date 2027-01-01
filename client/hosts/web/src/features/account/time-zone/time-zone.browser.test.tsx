import type { Locale } from "@taskmigo/foundation/locale";
import type { AccountSettings } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { LanguageSetting } from "../LanguageSetting.tsx";
import { TimeZoneSetting } from "../TimeZoneSetting.tsx";
import { Instant, InstantDate } from "./Instant.tsx";
import { TimeZoneNotice } from "./TimeZoneNotice.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const hour = 3600;

const zones = [
  { name: "America/New_York", formerNames: ["US/Eastern"], offset: -5 * hour },
  { name: "Asia/Ho_Chi_Minh", formerNames: ["Asia/Saigon"], offset: 7 * hour },
  { name: "UTC", formerNames: ["Etc/UTC"], offset: 0 },
];

// oxlint-disable-next-line unicorn/no-null -- The API sends null until the user chooses a time zone.
const unset = null;

function settings(timeZone: string | null): AccountSettings {
  const zone = zones.find(({ name }) => name === timeZone);

  return {
    language: "en",
    themeColor: "indigo",
    commentOrder: "desc",
    discussionOrder: "desc",
    timeZone,
    timeZoneRules: { name: zone?.name ?? "UTC", initialOffset: zone?.offset ?? 0, changes: [] },
  };
}

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const failed = { ok: false, status: 503 };

function deviceIn(timeZone: string) {
  const resolvedOptions = Intl.DateTimeFormat.prototype.resolvedOptions;

  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function resolve(
    this: Intl.DateTimeFormat,
  ) {
    return { ...resolvedOptions.call(this), timeZone };
  });
}

function open(timeZone: string | null, overrides: object = {}, locale: Locale = "en", other?: ReactNode) {
  let saved = timeZone;

  const sdk = {
    get: vi.fn(async (): Promise<unknown> => ok(settings(saved))),
    timeZones: vi.fn(async (): Promise<unknown> => ok(zones)),
    change: vi.fn(async (input: { timeZone: string }): Promise<unknown> => {
      saved = input.timeZone;

      return ok(settings(saved));
    }),
    ...overrides,
  };

  render(
    <IntlTestProvider locale={locale}>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={{ accountSettings: sdk } as never}>
          <TimeZoneNotice />
          {other}
          <TimeZoneSetting />
          <p data-testid="time">
            <Instant at="2026-12-20T18:00:00Z" />
          </p>
          <p data-testid="date">
            <InstantDate at="2026-12-20T18:00:00Z" />
          </p>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return sdk;
}

const time = page.getByTestId("time");
const date = page.getByTestId("date");
const setting = page.getByRole("combobox", { name: "Time zone" });
const suggestion = page.getByRole("region", { name: "Time zone suggestion" });

describe(
  "times",
  { tags: [Features.General, Browsers.Fine], meta: { requirement: ["GENERAL-FR-0004", "GENERAL-AC-0006"] } },
  () => {
    test(
      "show in the account's time zone, whatever the device says",
      { meta: { testcase: ["GENERAL-TC-0027:jDfbl7qU"] } },
      async () => {
        deviceIn("Asia/Tokyo");
        open("Asia/Ho_Chi_Minh");

        await expect.element(time).toHaveTextContent("Dec 21, 2026, 01:00 (UTC+07:00)");
        await expect.element(date).toMatchTextContent(/^Dec 21, 2026$/);
        await expect.element(suggestion).not.toBeInTheDocument();
      },
    );

    test.each(["vi", "ja"] as const)(
      "follow the format of the language %s with the same time and offset",
      { meta: { testcase: ["GENERAL-TC-0048:rX9moYic"] } },
      async (locale) => {
        open("Asia/Ho_Chi_Minh", {}, locale);

        await expect.element(time).toMatchTextContent(/01:00/);
        await expect.element(time).toMatchTextContent("(UTC+07:00)");
        await expect.element(time).toMatchTextContent(/2026/);
        await expect.element(time).toMatchTextContent(/21/);
        await expect.element(time).not.toMatchTextContent(/Dec|PM|AM/);
      },
    );

    test(
      "wait for the time zone instead of showing another one",
      { meta: { testcase: ["GENERAL-TC-0036:cSQqXkxP"] } },
      async () => {
        const answer = Promise.withResolvers<unknown>();
        open("UTC", { get: () => answer.promise });

        await expect.element(setting).toBeDisabled();
        await expect.element(setting).toHaveTextContent("Loading…");
        await expect.element(page.getByText("It is now", { exact: false })).not.toBeInTheDocument();
        await expect.element(time).toHaveTextContent("");
        // The placeholder is inside a paragraph, which must not contain a div.
        expect(time.element().querySelector("div")).toBeNull();
        expect(time.element().children).toHaveLength(1);
        answer.resolve(ok(settings("America/New_York")));
        await expect.element(time).toHaveTextContent("Dec 20, 2026, 13:00 (UTC-05:00)");
      },
    );

    test(
      "show in UTC with one notice when the time zone cannot be read",
      { meta: { testcase: ["GENERAL-TC-0037:wku4jL7x"] } },
      async () => {
        const get = vi.fn(async (): Promise<unknown> => ok(settings("Asia/Ho_Chi_Minh"))).mockResolvedValueOnce(failed);
        const { change } = open("Asia/Ho_Chi_Minh", { get });

        await expect.element(time).toHaveTextContent("Dec 20, 2026, 18:00 (UTC+00:00)");
        await expect.element(page.getByRole("alert")).toMatchTextContent("times are shown in UTC");
        await userEvent.click(page.getByRole("button", { name: "Try again" }));

        await expect.element(time).toHaveTextContent("Dec 21, 2026, 01:00 (UTC+07:00)");
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
        expect(change).not.toHaveBeenCalled();
      },
    );

    test(
      "show in UTC with a warning when the chosen time zone is no longer supported",
      { meta: { testcase: ["GENERAL-TC-0039:MeXWwdBG"] } },
      async () => {
        open("Europe/Atlantis");

        await expect.element(page.getByRole("alert")).toMatchTextContent("Europe/Atlantis is no longer supported");
        await expect.element(time).toMatchTextContent("(UTC+00:00)");
      },
    );
  },
);

describe(
  "suggestion",
  { tags: [Features.General, Browsers.Fine], meta: { requirement: ["WORKSPACE-UI-0009", "GENERAL-AC-0007"] } },
  () => {
    test.each([
      ["Use Asia/Ho_Chi_Minh", "Asia/Ho_Chi_Minh", "(UTC+07:00)"],
      ["Keep UTC", "UTC", "(UTC+00:00)"],
    ])(
      "%s saves the answer and ends the question",
      { meta: { testcase: ["WORKSPACE-TC-0064:3XOf5Fgn"] } },
      async (answer, saved, offset) => {
        deviceIn("Asia/Saigon");
        const { change } = open(unset);

        await expect.element(suggestion).toMatchTextContent("Your device uses Asia/Ho_Chi_Minh.");
        await expect.element(time).toMatchTextContent("(UTC+00:00)");
        await userEvent.click(suggestion.getByRole("button", { name: answer }));

        await expect.element(suggestion).not.toBeInTheDocument();
        await expect.element(time).toMatchTextContent(offset);
        expect(change.mock.calls).toEqual([[{ timeZone: saved }]]);
      },
    );

    test.each(["UTC", "Etc/GMT-7"])(
      "a device in %s gets no question",
      { meta: { testcase: ["WORKSPACE-TC-0066:4uP-jKXL"] } },
      async (device) => {
        deviceIn(device);
        open(unset);

        await expect.element(time).toMatchTextContent("(UTC+00:00)");
        await expect.element(suggestion).not.toBeInTheDocument();
      },
    );

    test(
      "a failed save keeps the question and says so",
      { meta: { testcase: ["WORKSPACE-TC-0067:QIvjo1xe"] } },
      async () => {
        deviceIn("Asia/Ho_Chi_Minh");
        open(unset, { change: async () => failed });

        await userEvent.click(suggestion.getByRole("button", { name: "Keep UTC" }));

        await expect.element(suggestion.getByRole("alert")).toMatchTextContent("Unable to save your answer.");
      },
    );
  },
);

describe(
  "setting",
  { tags: [Features.General, Browsers.Fine], meta: { requirement: ["WORKSPACE-UI-0004", "GENERAL-AC-0008"] } },
  () => {
    test(
      "an old name finds the current one, and choosing it applies to every time at once",
      { meta: { testcase: ["WORKSPACE-TC-0052:k3MwTGdw"] } },
      async () => {
        const { timeZones } = open("UTC");
        await expect.element(setting).toHaveTextContent("UTC (UTC+00:00)");
        await userEvent.click(setting);
        await userEvent.keyboard("saigon");

        const option = page.getByRole("option", { name: "Asia/Ho_Chi_Minh (UTC+07:00)" });
        await expect.element(option).toBeVisible();
        await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
        await userEvent.click(option);

        await expect.element(page.getByText("Time zone saved.")).toBeVisible();
        await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(time).toHaveTextContent("Dec 21, 2026, 01:00 (UTC+07:00)");
        expect(timeZones).toHaveBeenCalledOnce();

        await userEvent.click(setting);
        await expect.poll(() => timeZones.mock.calls).toHaveLength(2);
      },
    );

    test(
      "UTC can be chosen while nothing is chosen, which ends the question",
      { meta: { testcase: ["WORKSPACE-TC-0065:IDPeAJ1M"] } },
      async () => {
        deviceIn("Asia/Ho_Chi_Minh");
        const { change } = open(unset);
        await expect.element(suggestion).toBeVisible();
        await userEvent.click(setting);
        await userEvent.click(page.getByRole("option", { name: "UTC (UTC+00:00)" }));

        await expect.element(suggestion).not.toBeInTheDocument();
        expect(change.mock.calls).toEqual([[{ timeZone: "UTC" }]]);
      },
    );

    test(
      "UTC can be chosen in place of a time zone that is no longer supported",
      { meta: { testcase: ["WORKSPACE-TC-0065:IDPeAJ1M"] } },
      async () => {
        open("Europe/Atlantis");
        await expect.element(page.getByRole("alert")).toBeVisible();
        await userEvent.click(setting);
        await userEvent.click(page.getByRole("option", { name: "UTC (UTC+00:00)" }));

        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      },
    );

    test(
      "a choice by keyboard keeps the focus on the field while it is saved",
      { meta: { testcase: ["WORKSPACE-TC-0056:5pJQonuC"] } },
      async () => {
        const answer = Promise.withResolvers<unknown>();
        open("UTC", { change: () => answer.promise });
        await expect.element(setting).toBeEnabled();
        (setting.element() as HTMLElement).focus();
        await userEvent.keyboard("saigon");
        await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
        await userEvent.keyboard("{Enter}");

        await expect.element(page.getByText("Saving…")).toBeVisible();
        await expect.element(setting).toHaveFocus();
        answer.resolve(ok(settings("Asia/Ho_Chi_Minh")));
        await expect.element(page.getByText("Time zone saved.")).toBeVisible();
        await expect.element(setting).toHaveFocus();
      },
    );

    test(
      "the last of two quick choices wins, however late the first answer comes",
      { meta: { testcase: ["GENERAL-TC-0042:YYbqFNdu"] } },
      async () => {
        const first = Promise.withResolvers<unknown>();

        const change = vi
          .fn(async ({ timeZone }: { timeZone: string }): Promise<unknown> => ok(settings(timeZone)))
          .mockReturnValueOnce(first.promise);

        open("UTC", { change });
        for (const name of ["America/New_York (UTC-05:00)", "Asia/Ho_Chi_Minh (UTC+07:00)"]) {
          await userEvent.click(setting);
          await userEvent.click(page.getByRole("option", { name }));
          await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
        }

        expect(change).toHaveBeenCalledOnce();
        first.resolve(ok(settings("America/New_York")));
        await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(time).toMatchTextContent("(UTC+07:00)");
      },
    );

    test(
      "a choice can be taken back while it is being saved",
      { meta: { testcase: ["GENERAL-TC-0043:9CSxoSxp"] } },
      async () => {
        const first = Promise.withResolvers<unknown>();

        const change = vi
          .fn(async ({ timeZone }: { timeZone: string }): Promise<unknown> => ok(settings(timeZone)))
          .mockReturnValueOnce(first.promise);

        open("UTC", { change });
        for (const name of ["America/New_York (UTC-05:00)", "UTC (UTC+00:00)"]) {
          await userEvent.click(setting);
          await userEvent.click(page.getByRole("option", { name }));
          await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
        }

        first.resolve(ok(settings("America/New_York")));
        await expect.poll(() => change.mock.calls).toEqual([[{ timeZone: "America/New_York" }], [{ timeZone: "UTC" }]]);
        await expect.element(page.getByText("Time zone saved.")).toBeVisible();
        await expect.element(setting).toHaveTextContent("UTC (UTC+00:00)");
      },
    );

    test(
      "a language and a time zone chosen right after each other are both kept",
      { meta: { testcase: ["GENERAL-TC-0041:j4mbnUbu"] } },
      async () => {
        const answer = Promise.withResolvers<unknown>();
        let saved = settings("UTC");

        const change = vi.fn(async (input: Partial<AccountSettings>): Promise<unknown> => {
          saved = {
            ...saved,
            ...(input.timeZone ? settings(input.timeZone) : {}),
            language: input.language ?? saved.language,
          };

          return input.language ? answer.promise : ok(saved);
        });

        open("UTC", { change }, "en", <LanguageSetting preference="en" />);
        await userEvent.click(page.getByRole("combobox", { name: "Language" }));
        await userEvent.click(page.getByRole("option", { name: "Tiếng Việt" }));
        await userEvent.click(setting);
        await userEvent.click(page.getByRole("option", { name: "Asia/Ho_Chi_Minh (UTC+07:00)" }));
        // The second waits for the first, so that the late answer to the first cannot undo it.
        expect(change.mock.calls).toEqual([[{ language: "vi" }]]);
        answer.resolve(ok({ ...settings("UTC"), language: "vi" }));

        await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(page.getByRole("combobox", { name: "Language" })).toMatchTextContent("Tiếng Việt");
      },
    );

    test(
      "the current time keeps up with the clock",
      { meta: { testcase: ["WORKSPACE-TC-0055:wZNDKHE3"] } },
      async () => {
        vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date("2026-12-20T17:59:30Z") });
        open("Asia/Ho_Chi_Minh");
        await expect.element(page.getByText(/It is now/)).toMatchTextContent("Dec 21, 2026, 00:59 (UTC+07:00)");

        act(() => {
          vi.advanceTimersByTime(60_000);
        });

        await expect.element(page.getByText(/It is now/)).toMatchTextContent("Dec 21, 2026, 01:00 (UTC+07:00)");
      },
    );

    test(
      "a list that cannot be loaded leaves the time zone alone and can be retried",
      { meta: { testcase: ["WORKSPACE-TC-0053:Iju5LdmF"] } },
      async () => {
        const timeZones = vi.fn(async (): Promise<unknown> => ok(zones)).mockResolvedValueOnce(failed);
        open("Asia/Ho_Chi_Minh", { timeZones });
        await userEvent.click(setting);

        await expect.element(page.getByRole("alert")).toMatchTextContent("Your time zone has not changed.");
        await userEvent.click(page.getByRole("button", { name: "Try again" }));

        await expect.element(page.getByRole("option", { name: "America/New_York (UTC-05:00)" })).toBeVisible();
        await expect.element(time).toMatchTextContent("(UTC+07:00)");
      },
    );

    test(
      "a change whose answer was lost shows as saved when the account has it",
      { meta: { testcase: ["GENERAL-TC-0045:PZy6tRrl"] } },
      async () => {
        let saved = "UTC";

        open("UTC", {
          get: async () => ok(settings(saved)),
          change: async (input: { timeZone: string }) => {
            saved = input.timeZone;

            return failed;
          },
        });

        await userEvent.click(setting);
        await userEvent.click(page.getByRole("option", { name: "Asia/Ho_Chi_Minh (UTC+07:00)" }));

        await expect.element(page.getByText("Time zone saved.")).toBeVisible();
        await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      },
    );

    test(
      "a failed change keeps the time zone and says so",
      { meta: { testcase: ["WORKSPACE-TC-0054:8TQDAt5v"] } },
      async () => {
        open("Asia/Ho_Chi_Minh", { change: async () => failed });
        await userEvent.click(setting);
        await userEvent.click(page.getByRole("option", { name: "UTC (UTC+00:00)" }));

        await expect.element(page.getByRole("alert")).toMatchTextContent("It has not changed.");
        await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(time).toMatchTextContent("(UTC+07:00)");
      },
    );
  },
);

test(
  "a time zone is searched for and chosen with taps on a phone, is saved once, and the closed list shows it",
  {
    tags: [Features.General, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0378:b9y1hpeD"] },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    await page.viewport(390, 844);
    const { change } = open("UTC");
    await expect.element(setting).toBeEnabled();

    await userEvent.click(setting);
    await userEvent.fill(page.getByRole("combobox", { name: "Search by city, region or offset" }), "ho chi");
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
    await userEvent.click(page.getByRole("option", { name: "Asia/Ho_Chi_Minh (UTC+07:00)" }));

    await expect.element(page.getByText("Time zone saved.")).toBeVisible();
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await expect.element(setting).toHaveTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
    expect(change.mock.calls).toEqual([[{ timeZone: "Asia/Ho_Chi_Minh" }]]);
  },
);
