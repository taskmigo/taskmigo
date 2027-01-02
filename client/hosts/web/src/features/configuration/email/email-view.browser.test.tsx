import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { EmailConfiguration, EmailServer, EmailTest } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogOutlet, DialogProvider } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi, DecidedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { EmailView } from "./EmailView.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const failed = (status: number) => ({ ok: false, status });
const tags = { tags: [Features.Email, Browsers.Fine] };

const saved: EmailServer = {
  version: 3,
  host: "smtp.example.com",
  port: 587,
  transport: "STARTTLS",
  senderName: "Taskmigo",
  senderEmail: "no-reply@example.com",
  username: "mailer",
  passwordSet: true,
  passwordUsable: true,
};

const empty: EmailServer = { version: 0, passwordSet: false, passwordUsable: false };

function configuration(server: EmailServer, changes: Partial<EmailConfiguration> = {}): EmailConfiguration {
  return {
    server,
    setup: { broker: true, activeKey: true, publicAddress: true },
    permissions: { change: true, remove: true, test: true },
    ...changes,
  };
}

type Screen = { test?: EmailTest; denied?: string[] } & Record<string, unknown>;

function open(current: EmailConfiguration, { test: last, denied = [], ...calls }: Screen = {}) {
  const email = {
    get: async () => ok(current),
    getTest: async () => ok({ ...(last && { test: last }), suggestedEmail: "ada@example.com" }),
    save: vi.fn(async () => ok(current.server)),
    remove: vi.fn(async () => ok(empty)),
    sendTest: vi.fn(async () => failed(429)),
    ...calls,
  };

  const sdk = { email, accountSettings: { get: async () => failed(500) } };

  const Access = denied.length > 0 ? DecidedUi : AllowedUi;

  render(
    <IntlTestProvider>
      <Access denied={denied}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <DialogProvider>
              <EmailView />
              <DialogOutlet />
            </DialogProvider>
          </SDKProvider>
        </QueryClientProvider>
      </Access>
    </IntlTestProvider>,
  );

  return email;
}

const field = (name: string) => page.getByRole("textbox", { name, exact: true });
const port = () => page.getByRole("spinbutton", { name: "Port" });
const password = () => page.getByLabelText("Password", { exact: true });
const save = () => page.getByRole("button", { name: "Save", exact: true });
const send = () => page.getByRole("button", { name: "Send test email" });

describe("mail server form", () => {
  test(
    "starts with STARTTLS on port 587 and follows the transport until the port is typed",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001"] } },
    async () => {
      open(configuration(empty));

      await expect.element(port()).toHaveValue(587);
      await userEvent.click(page.getByRole("combobox"));
      await userEvent.click(page.getByRole("option", { name: "TLS", exact: true }));
      await expect.element(port()).toHaveValue(465);

      await userEvent.fill(port(), "2525");
      await userEvent.click(page.getByRole("combobox"));
      await userEvent.click(page.getByRole("option", { name: "STARTTLS", exact: true }));
      await expect.element(port()).toHaveValue(2525);
    },
  );

  test(
    "asks for the password again for another destination and clears it after a failed save",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001", "EMAIL-BR-0005"] } },
    async () => {
      const email = open(configuration(saved), { save: vi.fn(async () => failed(500)) });

      await expect.element(page.getByText("Password set")).toBeVisible();
      await userEvent.fill(field("Host"), "other.example.com");
      await userEvent.click(save());

      expect(email.save).not.toHaveBeenCalled();

      await userEvent.fill(password(), "new secret");
      await userEvent.click(save());
      await expect.element(page.getByText(/could not be saved.*password field was cleared/)).toBeVisible();
      await expect.element(password()).toHaveValue("");
      await expect.element(field("Host")).toHaveValue("other.example.com");

      expect(email.save).toHaveBeenCalledWith(
        expect.objectContaining({ version: 3, host: "other.example.com", password: "new secret" }),
      );
    },
  );

  test(
    "keeps the entered values of a stale page and loads the saved ones on request",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001", "EMAIL-FR-0001"] } },
    async () => {
      open(configuration(saved), { save: vi.fn(async () => failed(409)) });

      await userEvent.fill(field("Sender name"), "Mine");
      await userEvent.click(save());
      await expect.element(page.getByRole("button", { name: "Reload" })).toBeVisible();
      await expect.element(field("Sender name")).toHaveValue("Mine");

      await userEvent.click(page.getByRole("button", { name: "Reload" }));
      await expect.element(field("Sender name")).toHaveValue("Taskmigo");
    },
  );

  test(
    "never keeps the saved password when a replacement was cleared by a failed save",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001"] } },
    async () => {
      const email = open(configuration(saved), { save: vi.fn(async () => failed(500)) });

      await userEvent.click(page.getByRole("button", { name: "Replace" }));
      await userEvent.fill(password(), "new secret");
      await userEvent.click(save());
      await expect.element(password()).toHaveValue("");
      await userEvent.click(save());

      expect(email.save).toHaveBeenCalledTimes(1);

      await userEvent.click(page.getByRole("button", { name: "Keep the saved password" }));
      await expect.element(page.getByText("Password set")).toBeVisible();
    },
  );

  test(
    "names every field that is wrong and moves to the first",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001"] } },
    async () => {
      const email = open(configuration(saved));

      await userEvent.fill(field("Sender name"), "");
      await userEvent.fill(field("Reply-to address (optional)"), "not an address");
      await userEvent.click(save());
      await expect.element(page.getByText("Enter a sender name.")).toBeVisible();
      await expect.element(page.getByText("Enter one email address.")).toBeVisible();
      await expect.element(field("Sender name")).toHaveFocus();

      expect(email.save).not.toHaveBeenCalled();
    },
  );

  test(
    "says that someone else changed the server when a removal is refused for that",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001", "EMAIL-FR-0002"] } },
    async () => {
      open(configuration(saved), { remove: vi.fn(async () => failed(409)) });

      await userEvent.click(page.getByRole("button", { name: "Remove" }));

      await userEvent.click(
        page.getByRole("dialog").or(page.getByRole("alertdialog")).getByRole("button", { name: "Remove" }),
      );

      await expect.element(page.getByRole("button", { name: "Reload" })).toBeVisible();
    },
  );

  test(
    "offers no action that the user may not take",
    { ...tags, meta: { requirement: ["EMAIL-UI-0001", "EMAIL-BR-0001"] } },
    async () => {
      open(configuration(saved, { permissions: { change: false, remove: false, test: false } }));

      await expect.element(field("Host")).toHaveAttribute("readonly");
      await expect.element(save()).not.toBeInTheDocument();
      await expect.element(send()).not.toBeInTheDocument();
      await expect.element(page.getByRole("button", { name: /Remove/ })).not.toBeInTheDocument();
    },
  );
});

describe("test email", () => {
  test(
    "cannot be sent before the entered settings are saved",
    { ...tags, meta: { requirement: ["EMAIL-UI-0002"] } },
    async () => {
      open(configuration(saved));

      await expect.element(send()).toBeEnabled();
      await userEvent.fill(field("Sender name"), "Changed");
      await expect.element(send()).toBeDisabled();
    },
  );

  test(
    "says when too many tests were sent and keeps the address",
    { ...tags, meta: { requirement: ["EMAIL-UI-0002", "EMAIL-FR-0003"] } },
    async () => {
      const email = open(configuration(saved));
      const address = page.getByRole("textbox", { name: "Send a test email to" });

      await expect.element(address).toHaveValue("ada@example.com");
      await userEvent.click(send());
      await expect.element(page.getByRole("alert")).toBeVisible();
      await expect.element(address).toHaveValue("ada@example.com");

      expect(email.sendTest).toHaveBeenCalledWith(
        expect.objectContaining({ version: 3, recipientEmail: "ada@example.com" }),
      );
    },
  );

  test(
    "explains a failed test without showing its reason code",
    { ...tags, meta: { requirement: ["EMAIL-UI-0002"] } },
    async () => {
      open(configuration(saved), {
        test: {
          id: "d1",
          recipientEmail: "ada@example.com",
          state: "FAILED",
          reason: "authentication_failed",
          requestedAt: "2027-01-01T00:00:00Z",
          earlierConfiguration: true,
        },
      });

      await expect.element(page.getByText("To ada@example.com")).toBeVisible();
      await expect.element(page.getByText("authentication_failed")).not.toBeInTheDocument();
      await expect.element(page.getByRole("status").last()).toBeVisible();
    },
  );
});
