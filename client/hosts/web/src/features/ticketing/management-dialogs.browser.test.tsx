import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { FieldDetails, RegisteredField } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketFieldProperties } from "./ticket-fields/TicketFieldProperties.tsx";
import { useTicketFields } from "./ticket-fields/ticket-field-queries.ts";
import { TicketTemplateEditor } from "./ticket-types/TicketTemplateEditor.tsx";
import { draftFromRegistry, type TemplateDraftField } from "./ticket-types/ticket-template-management-model.ts";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const button = (name: string) => page.getByRole("button", { name, exact: true });

const field = (key: string): RegisteredField => ({
  id: key,
  key,
  labels: { en: key.charAt(0).toUpperCase() + key.slice(1) },
  dataType: "STRING",
  status: "ACTIVE",
  publishedOptions: [],
});

const severity: FieldDetails = { ...field("severity"), operators: [], sortable: true, nullable: true };

function show(content: ReactNode, sdk: object) {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={sdk as never}>
          <DialogScope>{content}</DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

test("archiving asks first, and Cancel sends nothing", async () => {
  const archive = vi.fn();
  show(<TicketFieldProperties saved={severity} />, { ticketFields: { archive } });
  await userEvent.click(button("Archive ticket field"));
  const question = page.getByRole("alertdialog");
  await expect.element(question).toHaveTextContent(/irreversible/i);
  await userEvent.click(question.getByRole("button", { name: "Cancel" }));

  await expect.element(question).not.toBeInTheDocument();
  await expect.element(button("Archive ticket field")).toHaveFocus();
  expect(archive).not.toHaveBeenCalled();
});

test("a refused archive stays in the question until the next try", async () => {
  const archive = vi
    .fn(async () => ({ ok: true, value: { ...severity, status: "ARCHIVED" } }))
    .mockResolvedValueOnce({ ok: false, status: 403 } as never);

  show(<TicketFieldProperties saved={severity} />, { language: {}, ticketFields: { archive } });
  await userEvent.click(button("Archive ticket field"));
  const question = page.getByRole("alertdialog");
  await userEvent.click(question.getByRole("button", { name: "Archive field" }));
  await expect.element(question.getByRole("alert")).toBeVisible();

  await userEvent.click(question.getByRole("button", { name: "Archive field" }));
  await expect.element(question).not.toBeInTheDocument();
  expect(archive).toHaveBeenCalledTimes(2);
});

const editor = page.getByRole("dialog", { name: "Translations" });
const translation = editor.getByRole("textbox", { name: "English Severity" });

test("cancelled translations are dropped", async () => {
  show(<TicketFieldProperties saved={severity} />, {});
  await userEvent.click(button("Manage translations"));
  await userEvent.fill(translation, "Mức độ");
  await userEvent.click(editor.getByRole("button", { name: "Cancel" }));
  await expect.element(editor).not.toBeInTheDocument();
  await expect.element(button("Save changes")).toBeDisabled();

  await userEvent.click(button("Manage translations"));
  await expect.element(translation).toHaveValue("");
});

test("Done brings the translations to the form", async () => {
  show(<TicketFieldProperties saved={severity} />, {});
  await userEvent.click(button("Manage translations"));
  await userEvent.fill(translation, "Mức độ");
  await userEvent.click(editor.getByRole("button", { name: "Done" }));
  await expect.element(editor).not.toBeInTheDocument();
  await expect.element(button("Save changes")).toBeEnabled();
});

function TemplateDraft({ initial = [] }: { initial?: TemplateDraftField[] }) {
  const [fields, setFields] = useState(initial);

  return <TicketTemplateEditor fields={fields} registry={useTicketFields()} disabled={false} onChange={setFields} />;
}

const picker = page.getByRole("dialog", { name: "Add fields" });

test("a cancelled choice of fields is dropped", async () => {
  await page.viewport(1440, 900);
  show(<TemplateDraft />, { ticketFields: { list: async () => ok([field("severity")]) } });
  await userEvent.click(button("Add field"));
  await userEvent.click(picker.getByRole("checkbox", { name: /Severity/ }));
  await userEvent.click(picker.getByRole("button", { name: "Cancel" }));
  await expect.element(picker).not.toBeInTheDocument();
  await expect.element(button("Edit Severity")).not.toBeInTheDocument();

  await userEvent.click(button("Add field"));
  await expect.element(picker.getByRole("checkbox", { name: /Severity/ })).not.toBeChecked();
});

test("added fields join the Template, and the first one opens for editing", async () => {
  await page.viewport(1440, 900);
  show(<TemplateDraft />, { ticketFields: { list: async () => ok([field("severity"), field("priority")]) } });
  await userEvent.click(button("Add field"));
  await userEvent.click(picker.getByRole("checkbox", { name: /Severity/ }));
  await userEvent.click(picker.getByRole("checkbox", { name: /Priority/ }));
  await userEvent.click(picker.getByRole("button", { name: "Add 2 fields" }));

  await expect.element(button("Edit Priority")).toBeVisible();
  await expect.element(page.getByRole("region", { name: "Field properties" }).getByText(/severity/)).toBeVisible();
});

test("on a compact screen Escape closes the translations and keeps the field inspector below", async () => {
  await page.viewport(834, 1194);
  const initial = [draftFromRegistry(field("severity"))];
  show(<TemplateDraft initial={initial} />, { ticketFields: { list: async () => ok([field("severity")]) } });

  await userEvent.click(button("Edit Severity"));
  // Exists once the layout has followed the new size, which would close what was open before.
  const inspector = page.getByRole("dialog", { name: "Field properties" });
  await expect.element(inspector).toBeVisible();
  await userEvent.click(button("Manage translations"));
  await expect.poll(() => editor.element().contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Escape}");

  await expect.element(editor).not.toBeInTheDocument();
  await expect.element(inspector).toBeVisible();
});
