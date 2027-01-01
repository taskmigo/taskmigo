import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { animationsEnd } from "#/test/search-server.ts";
import { SetPersonPassword } from "./SetPersonPassword.tsx";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const passphrase = "a long passphrase";
const dialog = page.getByRole("dialog");

/** Scrolls to the element and proves that all of it can then be seen. */
function expectWhole(element: Element) {
  element.scrollIntoView({ block: "nearest" });
  const { left, right, top, bottom } = element.getBoundingClientRect();
  expect(left).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(window.innerWidth);

  for (const y of [top + 2, bottom - 2]) {
    expect(element.contains(document.elementFromPoint((left + right) / 2, y))).toBe(true);
  }
}

const passwordPermission = async () => ({ ok: true, value: { success: true } });

test(
  "a password can be set, and a failure read, where the screen keyboard leaves little room",
  {
    tags: [Features.People, Browsers.Touch],
    meta: { requirement: ["USER-UI-0006"], testcase: ["PEOPLE-TC-0246:49-tJp52"] },
  },
  async () => {
    await page.viewport(390, 360);
    const setPassword = vi.fn(async () => ({ ok: false, status: 403 }));

    render(
      <FeatureTestProvider sdk={{ users: { passwordPermission, setPassword } }}>
        <SetPersonPassword id="person-1" name="Ada Lovelace" />
      </FeatureTestProvider>,
    );

    await userEvent.click(page.getByRole("button", { name: "Set password" }));
    await expect.element(dialog).toBeVisible();
    await animationsEnd();

    const password = page.getByLabelText("New password");
    const confirmation = page.getByLabelText("Confirm new password");
    await userEvent.fill(password, passphrase);
    await userEvent.fill(confirmation, passphrase);
    await userEvent.click(dialog.getByText("Temporary password"));
    await expect.element(dialog.getByRole("checkbox", { name: "Temporary password" })).not.toBeChecked();
    await userEvent.click(dialog.getByRole("button", { name: "Set password" }));

    await vi.waitFor(() =>
      expect(setPassword).toHaveBeenCalledExactlyOnceWith({
        id: "person-1",
        password: passphrase,
        changeRequired: false,
      }),
    );

    const reason = dialog.getByRole("alert");
    await expect.element(reason).toMatchTextContent("Unable to set password.");
    expectWhole(reason.element());

    for (const control of [password, confirmation]) {
      expectWhole(control.element());
      await userEvent.click(control);
      await expect.element(control).toHaveFocus();
    }

    expectWhole(dialog.getByText("Existing sessions will be revoked.").element());
    const submit = dialog.getByRole("button", { name: "Set password" });
    expectWhole(submit.element());
    await userEvent.fill(password, passphrase);
    await userEvent.fill(confirmation, passphrase);
    await userEvent.click(submit);
    await vi.waitFor(() => expect(setPassword).toHaveBeenCalledTimes(2));

    const cancel = dialog.getByRole("button", { name: "Cancel" });
    await expect.element(cancel).toBeEnabled();
    expectWhole(cancel.element());
    await userEvent.click(cancel);
    await expect.element(dialog).not.toBeInTheDocument();
  },
);
