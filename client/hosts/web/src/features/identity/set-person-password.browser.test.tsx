import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { SetPersonPassword } from "./SetPersonPassword.tsx";
import { Browsers, Features } from "../../../../../test/tags";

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
          <DialogScope>
            <SetPersonPassword id="person-1" name="Ada Lovelace" />
          </DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return { passwordPermission, setPassword };
}

const field = (name: string) => page.getByLabelText(name);

async function submit(password: string, confirmation: string) {
  await userEvent.fill(field("New password"), password);
  await userEvent.fill(field("Confirm new password"), confirmation);
  await userEvent.click(page.getByRole("dialog").getByRole("button", { name: "Set password" }));
}

test(
  "the action is absent when the viewer may not set this password",
  { tags: [Features.People, Browsers.Fine], meta },
  async () => {
    const { passwordPermission } = open({ permission: refused });

    await vi.waitFor(() => expect(passwordPermission).toHaveBeenCalled());
    await expect.element(page.getByRole("button", { name: "Set password", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a mismatch or a weak password is explained without sending anything",
  { tags: [Features.People, Browsers.Fine], meta: { ...meta, testcase: ["PEOPLE-TC-0025:9eY2I5tE"] } },
  async () => {
    const { setPassword } = open();
    await userEvent.click(page.getByRole("button", { name: "Set password" }));

    await submit(passphrase, "another passphrase");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Passwords do not match.");
    await submit("short", "short");
    await expect.element(page.getByRole("alert")).toMatchTextContent("At least 15 characters");

    expect(setPassword).not.toHaveBeenCalled();
  },
);

test(
  "a refused change keeps the dialog open and clears the passwords",
  {
    tags: [Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0024:g1k79zH8", "PEOPLE-TC-0028:AKwk7RAT"] },
  },
  async () => {
    open({ result: refused });
    await userEvent.click(page.getByRole("button", { name: "Set password" }));

    await userEvent.click(page.getByRole("checkbox", { name: "Temporary password" }));
    await submit(passphrase, passphrase);

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to set password.");
    await expect.element(page.getByRole("checkbox", { name: "Temporary password" })).not.toBeChecked();
    await expect.element(field("New password")).toHaveValue("");
    await expect.element(field("Confirm new password")).toHaveValue("");
  },
);

test(
  "after Cancel the dialog opens again as it was at first",
  { tags: [Features.People, Browsers.Fine], meta: { ...meta, testcase: ["PEOPLE-TC-0026:f3OuUZT1"] } },
  async () => {
    open();
    await userEvent.click(page.getByRole("button", { name: "Set password" }));
    await userEvent.click(page.getByRole("checkbox", { name: "Temporary password" }));
    await submit("short", "short");
    await expect.element(page.getByRole("alert")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Set password" }));
    await expect.element(field("New password")).toHaveValue("");
    await expect.element(field("Confirm new password")).toHaveValue("");
    await expect.element(page.getByRole("checkbox", { name: "Temporary password" })).toBeChecked();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "a temporary password is the default and success closes the dialog",
  { tags: [Features.People, Browsers.Fine], meta },
  async () => {
    const { setPassword } = open();
    await userEvent.click(page.getByRole("button", { name: "Set password" }));

    await submit(passphrase, passphrase);

    await expect.element(page.getByRole("status")).toHaveTextContent("Password set successfully.");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    expect(setPassword).toHaveBeenCalledWith({
      id: "person-1",
      password: passphrase,
      changeRequired: true,
    });

    await userEvent.click(page.getByRole("button", { name: "Set password" }));
    await expect.element(field("New password")).toHaveValue("");
    await expect.element(field("Confirm new password")).toHaveValue("");
  },
);
