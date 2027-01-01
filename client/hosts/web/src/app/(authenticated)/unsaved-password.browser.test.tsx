import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogOutlet, DialogProvider } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { SetPersonPassword } from "#/features/identity/SetPersonPassword.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UnsavedChangesProvider } from "./UnsavedChangesProvider.tsx";
import { Browsers, Features } from "../../../../../test/tags";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const meta = { requirement: ["USER-UI-0006", "WORKSPACE-UI-0007"] };
const start = location.href;
const passphrase = "a long passphrase";
const succeed = async () => ({ ok: true, value: { success: true } });
const password = page.getByLabelText("New password");
const openDialog = () => userEvent.click(page.getByRole("button", { name: "Set password" }));
const warning = page.getByRole("alertdialog", { name: "Leave without saving?" });

/** Whether the browser would ask before it closes the tab. */
function asksToClose() {
  const event = new Event("beforeunload", { cancelable: true });
  globalThis.dispatchEvent(event);

  return event.defaultPrevented;
}

beforeEach(() => {
  history.replaceState({}, "", "/before");
  history.pushState({}, "", "/person");

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={{ users: { passwordPermission: succeed, setPassword: succeed } } as never}>
          <DialogProvider>
            <UnsavedChangesProvider>
              <SetPersonPassword id="person-1" name="Ada Lovelace" />
              <DialogOutlet />
            </UnsavedChangesProvider>
          </DialogProvider>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
});

afterEach(() => {
  cleanup();
  history.replaceState(undefined, "", start);
});

test(
  "leaving the page asks first and keeps the password dialog with its entry",
  {
    tags: [Features.General, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0072:8xWCFtyW"] },
  },
  async () => {
    await openDialog();
    expect(asksToClose()).toBe(false);

    await userEvent.fill(password, passphrase);
    expect(asksToClose()).toBe(true);
    history.back();
    await userEvent.click(warning.getByRole("button", { name: "Keep editing" }));

    await expect.element(warning).not.toBeInTheDocument();
    expect(location.pathname).toBe("/person");
    await expect.element(password).toHaveValue(passphrase);

    // Escape answers the question and leaves the dialog behind it open.
    history.back();
    await expect.element(warning.getByRole("button", { name: "Keep editing" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(warning).not.toBeInTheDocument();
    await expect.element(password).toHaveValue(passphrase);

    history.back();
    await userEvent.click(warning.getByRole("button", { name: "Discard changes" }));
    await expect.poll(() => location.pathname).toBe("/before");
  },
);

test(
  "nothing is asked after the dialog is cancelled or the password is set",
  { tags: [Features.General, Features.People, Browsers.Fine], meta },
  async () => {
    await openDialog();
    await userEvent.click(page.getByRole("checkbox", { name: "Temporary password" }));
    expect(asksToClose()).toBe(true);
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(asksToClose()).toBe(false);

    await openDialog();
    await userEvent.fill(password, passphrase);
    await userEvent.fill(page.getByLabelText("Confirm new password"), passphrase);
    await userEvent.click(page.getByRole("dialog").getByRole("button", { name: "Set password" }));
    await expect.element(page.getByRole("status")).toHaveTextContent("Password set successfully.");
    expect(asksToClose()).toBe(false);
  },
);
