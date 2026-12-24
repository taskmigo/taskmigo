import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { SetPersonPassword } from "./SetPersonPassword.tsx";

afterEach(cleanup);

const meta = { requirement: ["USER-UI-0006"] };
const ok = { ok: true, value: { success: true } };
const refused = { ok: false, status: 403 };
const passphrase = "a long passphrase";

function open({ permission = ok, result = ok }: { permission?: object; result?: object } = {}) {
  const passwordPermission = vi.fn(async () => permission);
  const setPassword = vi.fn(async () => result);

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={{ users: { passwordPermission, setPassword } } as never}>
          <SetPersonPassword id="person-1" name="Ada Lovelace" />
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return { passwordPermission, setPassword };
}

const field = (name: string) => page.getByLabelText(name, { exact: true });

async function submit(password: string, confirmation: string) {
  await userEvent.fill(field("Your current password"), "my own password");
  await userEvent.fill(field("New password"), password);
  await userEvent.fill(field("Confirm new password"), confirmation);
  await userEvent.click(page.getByRole("dialog").getByRole("button", { name: "Set password" }));
}

test("the action is absent when the viewer may not set this password", { meta }, async () => {
  const { passwordPermission } = open({ permission: refused });

  await vi.waitFor(() => expect(passwordPermission).toHaveBeenCalled());
  await expect.element(page.getByRole("button", { name: "Set password" })).not.toBeInTheDocument();
});

test("a mismatch or a weak password is explained without sending anything", { meta }, async () => {
  const { setPassword } = open();
  await userEvent.click(page.getByRole("button", { name: "Set password" }));

  await submit(passphrase, "another passphrase");
  await expect.element(page.getByRole("alert")).toHaveTextContent("Passwords do not match.");
  await submit("short", "short");
  await expect.element(page.getByRole("alert")).toHaveTextContent("At least 15 characters");

  expect(setPassword).not.toHaveBeenCalled();
});

test("a refused change keeps the dialog open and clears the passwords", { meta }, async () => {
  open({ result: refused });
  await userEvent.click(page.getByRole("button", { name: "Set password" }));

  await submit(passphrase, passphrase);

  await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to set password.");
  await expect.element(field("Your current password")).toHaveValue("");
  await expect.element(field("New password")).toHaveValue("");
});

test("a temporary password is the default and success closes the dialog", { meta }, async () => {
  const { setPassword } = open();
  await userEvent.click(page.getByRole("button", { name: "Set password" }));

  await submit(passphrase, passphrase);

  await expect.element(page.getByRole("status")).toHaveTextContent("Password set successfully.");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

  expect(setPassword).toHaveBeenCalledWith({
    id: "person-1",
    currentPassword: "my own password",
    password: passphrase,
    changeRequired: true,
  });
});
