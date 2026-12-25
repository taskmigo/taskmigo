import { SDKProvider } from "@taskmigo/sdk-react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { DisplayPreferences } from "#/app/_layouts/workspace/DisplayPreferences.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AccountSettingsSync } from "./AccountSettingsSync.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const issue = ["taskmigo/taskmigo#681"];
const setLanguage = async () => {};
const refused = { ok: false, status: 503 };

const settings = (themeColor: string) => ({
  ok: true,
  value: { success: true, data: { language: "provider", themeColor } },
});

function open({ firstRead, account = "indigo" }: { firstRead?: Promise<object>; account?: string } = {}) {
  let saved = account;
  const get = vi.fn(async (): Promise<object> => firstRead ?? settings(saved));

  const change = vi.fn(async ({ themeColor }: { themeColor: string }): Promise<object> => {
    saved = themeColor;

    return settings(saved);
  });

  const client = new QueryClient();

  const screen = ({ ready = true, menu = true } = {}) => (
    <IntlTestProvider>
      <QueryClientProvider client={client}>
        <SDKProvider sdk={{ accountSettings: { get, change } } as never}>
          {ready && <AccountSettingsSync preference="provider" setLanguage={setLanguage} />}
          {menu && <DisplayPreferences />}
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>
  );

  const { rerender } = render(screen());

  return { client, change, show: (state: { ready?: boolean; menu?: boolean }) => rerender(screen(state)) };
}

const indigo = page.getByRole("button", { name: "Indigo" });
const blue = page.getByRole("button", { name: "Blue" });
const failure = page.getByRole("alert");

test(
  "a chosen color stays after the connection restarts",
  { meta: { requirement: ["GENERAL-AC-0005"], issue } },
  async () => {
    const { client, show } = open();
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));

    await userEvent.click(blue);
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));
    show({ ready: false });
    show({ ready: true });

    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
  },
);

test(
  "a slow first read of the account does not undo the color",
  { meta: { requirement: ["GENERAL-AC-0005"], issue } },
  async () => {
    const first = Promise.withResolvers<object>();
    const { client, change, show } = open({ firstRead: first.promise });

    await userEvent.click(blue);
    await vi.waitFor(() => expect(change).toHaveBeenCalled());
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));
    first.resolve(settings("indigo"));
    // Restart only after the late answer was handled, so that it had its chance to undo the choice.
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    show({ ready: false });
    show({ ready: true });

    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
  },
);

test("the color of the account applies on another device", { meta: { requirement: ["GENERAL-AC-0005"] } }, async () => {
  open({ account: "blue" });

  await expect.element(blue).toHaveAttribute("aria-pressed", "true");
});

test(
  "a color that could not be saved is explained and not kept",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { change } = open();
    change.mockResolvedValueOnce(refused);

    await userEvent.click(blue);
    await expect.element(failure).toHaveTextContent("Unable to change the theme color. Try again.");
    await expect.element(indigo).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(blue);
    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
    await expect.element(failure).not.toBeInTheDocument();
  },
);

test(
  "a color that is refused after the menu closed is not kept, and explained when the menu opens again",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { client, change, show } = open();
    const answer = Promise.withResolvers<object>();
    change.mockReturnValueOnce(answer.promise);

    await userEvent.click(blue);
    show({ menu: false });
    answer.resolve(refused);
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));
    show({ menu: true });

    await expect.element(indigo).toHaveAttribute("aria-pressed", "true");
    await expect.element(failure).toBeVisible();
  },
);

test(
  "a refused color shows the color of the account, not the one that the browser showed before",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const first = Promise.withResolvers<object>();
    const { client, change } = open({ account: "blue", firstRead: first.promise });
    const answer = Promise.withResolvers<object>();
    change.mockReturnValueOnce(answer.promise);

    await userEvent.click(blue);
    first.resolve(settings("blue"));
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    answer.resolve(refused);
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));

    // The account already has the chosen color, so there is nothing to explain.
    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
    await expect.element(failure).not.toBeInTheDocument();
  },
);

test(
  "two refused choices in a row show the color of the account",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { change } = open();
    change.mockResolvedValue(refused);

    await userEvent.click(blue);
    await userEvent.click(blue);

    await expect.element(failure).toBeVisible();
    await expect.element(indigo).toHaveAttribute("aria-pressed", "true");
  },
);

test(
  "a color that the account stored stays when the answer is lost",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { client, change } = open();
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    const store = change.getMockImplementation();

    change.mockImplementationOnce(async (input) => {
      await store?.(input);

      return { ok: false, status: 504 };
    });

    await userEvent.click(blue);
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));

    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
    await expect.element(failure).not.toBeInTheDocument();
  },
);

test(
  "the last of two choices stays and nothing flashes back while they are saved",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { client, change } = open();
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    const shown: (string | null)[] = [];
    const observer = new MutationObserver(() => shown.push(indigo.element().getAttribute("aria-pressed")));
    observer.observe(indigo.element(), { attributeFilter: ["aria-pressed"] });

    const answer = Promise.withResolvers<object>();
    change.mockReturnValueOnce(answer.promise);
    await userEvent.click(blue);
    await userEvent.click(indigo);
    answer.resolve(settings("blue"));

    await vi.waitFor(() => expect(change.mock.calls).toEqual([[{ themeColor: "blue" }], [{ themeColor: "indigo" }]]));
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));
    await expect.element(indigo).toHaveAttribute("aria-pressed", "true");
    observer.disconnect();
    expect(shown).toEqual(["false", "true"]);
  },
);

test(
  "choosing a color with the keyboard keeps the focus",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { client, change } = open();
    const answer = Promise.withResolvers<object>();
    change.mockReturnValueOnce(answer.promise);

    blue.element().focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(change).toHaveBeenCalled());
    await expect.element(blue).toHaveFocus();
    answer.resolve(settings("blue"));
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));

    await expect.element(blue).toHaveFocus();
    await expect.element(blue).toHaveAttribute("aria-pressed", "true");
  },
);

test(
  "a color that is chosen without a connection is refused at once",
  { meta: { requirement: ["GENERAL-FR-0003"], issue } },
  async () => {
    const { change } = open();
    change.mockResolvedValueOnce({ ok: false, status: 0 });
    onlineManager.setOnline(false);
    onTestFinished(() => onlineManager.setOnline(true));

    await userEvent.click(blue);

    await expect.element(failure).toBeVisible();
    await expect.element(indigo).toHaveAttribute("aria-pressed", "true");
  },
);
