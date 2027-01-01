// @module-tag feature/general

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { SDKProvider } from "@taskmigo/sdk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { DateTime, Settings } from "luxon";
import { useCallback, useState } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { LanguageSetting } from "#/features/account/LanguageSetting.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AccountSettingsSync } from "./AccountSettingsSync.tsx";

afterEach(cleanup);

const setLanguage = vi.fn<(language: LocalePreference) => void>();

/** The layout and the Language setting share one language cookie, which the server action writes. */
function Screen({ cookie }: { cookie: LocalePreference }) {
  const [preference, setPreference] = useState(cookie);

  const write = useCallback(async (language: LocalePreference) => {
    setLanguage(language);
    setPreference(language);
  }, []);

  return (
    <>
      <AccountSettingsSync preference={preference} setLanguage={write} />
      <LanguageSetting preference={preference} />
      <output>{preference}</output>
    </>
  );
}

function open({
  account,
  cookie = account,
  firstRead,
}: {
  account: LocalePreference;
  cookie?: LocalePreference;
  firstRead?: Promise<object>;
}) {
  setLanguage.mockClear();

  let saved = {
    language: account,
    themeColor: "indigo",
    timeZoneRules: { name: "Test/Zone", initialOffset: 25_200, changes: [] },
  };

  const answer = () => ({ ok: true, value: { success: true, data: saved } });
  const get = vi.fn(async (): Promise<object> => firstRead ?? answer());

  const change = vi.fn(async (input: object): Promise<object> => {
    saved = { ...saved, ...input };

    return answer();
  });

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={{ accountSettings: { get, change } } as never}>
          <Screen cookie={cookie} />
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return { get, change };
}

const setting = page.getByRole("combobox", { name: "Language" });
const interfaceLanguage = page.getByRole("status");

test("browser Luxon default follows account rules and resets on unmount", async () => {
  open({ account: "provider" });
  await vi.waitFor(() => expect(DateTime.fromMillis(0).offset).toBe(420));
  expect(Settings.defaultZone.name).toBe("Test/Zone");
  cleanup();
  expect(Settings.defaultZone.type).toBe("system");
});

async function choose(name: string) {
  await userEvent.click(setting);
  await userEvent.click(page.getByRole("option", { name }));
}

test(
  "[#665] a chosen language stays, also when the user chooses again",
  { meta: { requirement: ["GENERAL-AC-0003"], testcase: ["GENERAL-TC-0003:VOJLoOKn"] } },
  async () => {
    const { get } = open({ account: "provider" });
    await vi.waitFor(() => expect(get).toHaveBeenCalled());

    await choose("日本語");
    await expect.element(interfaceLanguage).toHaveTextContent("ja");
    await expect.element(setting).toMatchTextContent("日本語");

    await choose("Tiếng Việt");
    await expect.element(interfaceLanguage).toHaveTextContent("vi");
    await expect.element(setting).toMatchTextContent("Tiếng Việt");

    expect(setLanguage.mock.calls).toEqual([["ja"], ["vi"]]);
  },
);

test(
  "[#665] a slow first read of the account does not undo the choice",
  { meta: { requirement: ["GENERAL-AC-0003"], testcase: ["GENERAL-TC-0003:VOJLoOKn"] } },
  async () => {
    const first = Promise.withResolvers<object>();
    open({ account: "provider", firstRead: first.promise });

    await choose("日本語");
    await expect.element(interfaceLanguage).toHaveTextContent("ja");
    first.resolve({ ok: true, value: { success: true, data: { language: "provider", themeColor: "indigo" } } });
    await choose("Tiếng Việt");
    await expect.element(interfaceLanguage).toHaveTextContent("vi");

    expect(setLanguage.mock.calls).toEqual([["ja"], ["vi"]]);
  },
);

test(
  "the language of the account applies on a device that shows another one",
  { meta: { requirement: ["GENERAL-FR-0002"], testcase: ["GENERAL-TC-0004:sG9acz_u"] } },
  async () => {
    open({ account: "ja", cookie: "provider" });

    await expect.element(interfaceLanguage).toHaveTextContent("ja");
    await expect.element(setting).toMatchTextContent("日本語");
  },
);

test(
  "a refused change is explained and keeps the language",
  { meta: { requirement: ["GENERAL-FR-0002"] } },
  async () => {
    const { change } = open({ account: "ja" });
    change.mockResolvedValueOnce({ ok: false, status: 500 });

    await choose("Tiếng Việt");

    await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to change the language. Try again.");
    await expect.element(setting).toMatchTextContent("日本語");
    expect(setLanguage).not.toHaveBeenCalled();
  },
);
