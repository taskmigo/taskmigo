import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { FieldDetails, RegisteredField } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketFieldProperties } from "./ticket-fields/TicketFieldProperties.tsx";
import { useTicketFields } from "./ticket-fields/ticket-field-queries.ts";
import { TicketTemplateEditor } from "./ticket-types/TicketTemplateEditor.tsx";
import {
  draftFromRegistry,
  publishedOption,
  type TemplateDraftField,
} from "./ticket-types/ticket-template-management-model.ts";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const button = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });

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
      <AllowedUi>
        <QueryClientProvider client={new QueryClient()}>
          <SDKProvider sdk={sdk as never}>
            <DialogScope>{content}</DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

test(
  "archiving asks first, and Cancel sends nothing",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    const archive = vi.fn();
    show(<TicketFieldProperties saved={severity} />, { ticketFields: { archive } });
    await userEvent.click(button("Archive ticket field"));
    const question = page.getByRole("alertdialog");
    await expect.element(question).toMatchTextContent(/irreversible/i);
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));

    await expect.element(question).not.toBeInTheDocument();
    await expect.element(button("Archive ticket field")).toHaveFocus();
    expect(archive).not.toHaveBeenCalled();
  },
);

test(
  "a refused archive stays in the question until the next try",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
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
  },
);

const editor = page.getByRole("dialog", { name: "Translations" });
const translation = editor.getByRole("textbox", { name: "English Severity" });

test(
  "cancelled translations are dropped",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    show(<TicketFieldProperties saved={severity} />, {});
    await userEvent.click(button("Manage translations"));
    await userEvent.fill(translation, "Mức độ");
    await userEvent.click(editor.getByRole("button", { name: "Cancel" }));
    await expect.element(editor).not.toBeInTheDocument();
    await expect.element(button("Save changes")).toBeDisabled();

    await userEvent.click(button("Manage translations"));
    await expect.element(translation).toHaveValue("");
  },
);

test(
  "Done brings the translations to the form",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    show(<TicketFieldProperties saved={severity} />, {});
    await userEvent.click(button("Manage translations"));
    await userEvent.fill(translation, "Mức độ");
    await userEvent.click(editor.getByRole("button", { name: "Done" }));
    await expect.element(editor).not.toBeInTheDocument();
    await expect.element(button("Manage translations")).toHaveFocus();
    await expect.element(page.getByText(/^1 of \d+ languages started$/)).toBeVisible();
    await expect.element(button("Save changes")).toBeEnabled();
  },
);

function TemplateDraft({ initial = [] }: { initial?: TemplateDraftField[] }) {
  const [fields, setFields] = useState(initial);

  return <TicketTemplateEditor fields={fields} registry={useTicketFields()} disabled={false} onChange={setFields} />;
}

const picker = page.getByRole("dialog", { name: "Add fields" });

test(
  "a cancelled choice of fields is dropped",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    await page.viewport(1440, 900);
    show(<TemplateDraft />, { ticketFields: { list: async () => ok([field("severity")]) } });
    await userEvent.click(button("Add field"));
    await userEvent.click(picker.getByRole("checkbox", { name: /Severity/ }));
    await userEvent.click(picker.getByRole("button", { name: "Cancel" }));
    await expect.element(picker).not.toBeInTheDocument();
    await expect.element(button("Edit Severity", { exact: false })).not.toBeInTheDocument();

    await userEvent.click(button("Add field"));
    await expect.element(picker.getByRole("checkbox", { name: /Severity/ })).not.toBeChecked();
  },
);

test(
  "added fields join the Template, and the first one opens for editing",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    await page.viewport(1440, 900);
    show(<TemplateDraft />, { ticketFields: { list: async () => ok([field("severity"), field("priority")]) } });
    await userEvent.click(button("Add field"));
    await userEvent.click(picker.getByRole("checkbox", { name: /Severity/ }));
    await userEvent.click(picker.getByRole("checkbox", { name: /Priority/ }));
    await userEvent.click(picker.getByRole("button", { name: "Add 2 fields" }));

    await expect.element(button("Edit Priority")).toBeVisible();
    await expect.element(page.getByRole("region", { name: "Field properties" }).getByText(/severity/)).toBeVisible();
  },
);

const fieldMeta = { meta: { requirement: ["TICKET-FIELD-UI-0001"] } };

test(
  "a search hides chosen fields without dropping them, and archived fields are not offered",
  { ...fieldMeta, tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    await page.viewport(1440, 900);
    const registry = [field("severity"), field("priority"), { ...field("legacy"), status: "ARCHIVED" }];
    show(<TemplateDraft />, { ticketFields: { list: async () => ok(registry) } });
    await userEvent.click(button("Add field"));
    await expect.element(picker.getByRole("checkbox", { name: /Priority/ })).toBeVisible();
    await expect.element(picker.getByRole("checkbox", { name: /Legacy/ })).not.toBeInTheDocument();
    const search = picker.getByRole("searchbox", { name: "Search by name or key" });
    await userEvent.fill(search, "sev");
    await userEvent.click(picker.getByRole("checkbox", { name: /Severity/ }));

    await userEvent.fill(search, "prio");
    await expect.element(picker.getByRole("checkbox", { name: /Severity/ })).not.toBeInTheDocument();
    await userEvent.click(picker.getByRole("button", { name: "Add 1 field" }));

    await expect.element(button("Edit Severity")).toBeVisible();
    await expect.element(button("Edit Priority", { exact: false })).not.toBeInTheDocument();
  },
);

const option = (key: string, en: string) => ({ key, labels: { en } });
const high = option("high", "High");

const priority: RegisteredField = {
  ...field("priority"),
  dataType: "ENUM",
  publishedOptions: [high, option("critical", "Critical")],
};

async function editPriority() {
  await page.viewport(1440, 900);
  const initial = [{ ...draftFromRegistry(priority), options: [publishedOption(high)] }];
  show(<TemplateDraft initial={initial} />, { ticketFields: { list: async () => ok([priority]) } });
  await userEvent.click(button("Edit Priority"));
}

test(
  "a published option keeps its key, and a key published earlier returns only as the same option",
  { ...fieldMeta, tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine] },
  async () => {
    await editPriority();
    await expect.element(page.getByLabelText("Key of option 1")).toHaveAttribute("readonly");
    await userEvent.click(button("Add option"));
    const key = page.getByLabelText("Key of option 2");
    await userEvent.fill(key, "critical");
    await expect.element(page.getByLabelText("English label of option 2")).toHaveValue("");

    await userEvent.click(button("Reuse option"));

    await expect.element(page.getByLabelText("English label of option 2")).toHaveValue("Critical");
    await expect.element(key).toHaveValue("critical");
    await expect.element(key).toHaveAttribute("readonly");
    await expect.element(button("Reuse option", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a language without a translation says that it falls back to English, also for options",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-UI-0002"] },
  },
  async () => {
    await editPriority();
    await userEvent.click(button("Manage translations"));
    const label = editor.getByRole("textbox", { name: "English Priority" });
    const highLabel = editor.getByRole("textbox", { name: "high High" });
    await expect.element(highLabel).toHaveAttribute("placeholder", "High");
    await expect.element(highLabel).toHaveAccessibleDescription("Using English fallback");

    await userEvent.fill(label, "Độ ưu tiên");

    await expect.element(label).not.toHaveAccessibleDescription();
    await expect.element(editor.getByText("1/2 translated").first()).toBeInTheDocument();
    await userEvent.fill(highLabel, "Cao");
    await expect.element(editor.getByText("2/2 translated").first()).toBeInTheDocument();
  },
);

const translationsMeta = (testcase: string) => ({ requirement: ["TICKET-FIELD-UI-0002"], testcase: [testcase] });

test(
  "with taps on a phone, the languages open as their own step, and choosing one or going back keeps every text",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: translationsMeta("TICKET-ADMINISTRATION-TC-0010:UZzM8NUV"),
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    try {
      show(<TicketFieldProperties saved={severity} />, {});
      const languages = page.getByRole("list", { name: "Languages" });
      const change = editor.getByRole("button", { name: /^Select language, currently / });
      await userEvent.click(button("Manage translations"));
      await userEvent.fill(translation, "Mức độ");

      await userEvent.click(change);
      await expect.element(languages).toBeVisible();
      await expect.element(translation).not.toBeInTheDocument();
      await userEvent.click(languages.getByRole("button", { name: /^日本語/ }));
      await expect.element(translation).toHaveValue("");
      await userEvent.fill(translation, "重大度");

      await userEvent.click(change);
      await userEvent.click(page.getByRole("button", { name: "Back to translations" }));
      await expect.element(translation).toHaveValue("重大度");

      await userEvent.click(change);
      await userEvent.click(languages.getByRole("button", { name: /^Tiếng Việt/ }));
      await expect.element(translation).toHaveValue("Mức độ");
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test.each(["Cancel", "Done", "Close"])(
  "on a compact screen, %s closes the translations and returns to the sheet of the Field",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: translationsMeta("TICKET-ADMINISTRATION-TC-0011:LtBCj5Y1"),
  },
  async (control) => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    try {
      const initial = [draftFromRegistry(field("severity"))];
      show(<TemplateDraft initial={initial} />, { ticketFields: { list: async () => ok([field("severity")]) } });
      const inspector = page.getByRole("dialog", { name: "Field properties" });
      await userEvent.click(button("Edit Severity"));
      await expect.element(inspector).toBeVisible();
      await userEvent.click(button("Manage translations"));
      await expect.element(editor).toBeVisible();

      await userEvent.click(editor.getByRole("button", { name: control }));

      await expect.element(editor).not.toBeInTheDocument();
      await expect.element(inspector).toBeVisible();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test(
  "a press outside the translations does not close them and keeps what was entered",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Fine],
    meta: translationsMeta("TICKET-ADMINISTRATION-TC-0012:UDbfXDfv"),
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(1440, 900);

    try {
      show(<TicketFieldProperties saved={severity} />, {});
      await userEvent.click(button("Manage translations"));
      await userEvent.fill(translation, "Mức độ");

      // The panel stands at the right, so this point is on the page behind it.
      await userEvent.click(document.querySelector('[data-slot="sheet-overlay"]')!, { position: { x: 10, y: 10 } });

      await expect.element(translation).toHaveValue("Mức độ");
      await userEvent.click(editor.getByRole("button", { name: "Done" }));
      await expect.element(editor).not.toBeInTheDocument();
      await expect.element(page.getByText(/^1 of \d+ languages started$/)).toBeVisible();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test(
  "on a compact screen Escape closes the translations and keeps the field inspector below",
  { tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch] },
  async () => {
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
  },
);

test(
  "on a phone, a refused label still marks its field after the sheet is closed and is there when it opens again",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: {
      requirement: ["TICKET-FIELD-FR-0007", "GENERAL-FR-0006"],
      testcase: ["TICKET-FIELDS-TC-0001:2c-DAPiJ"],
    },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    try {
      const initial = [draftFromRegistry(field("severity"))];
      show(<TemplateDraft initial={initial} />, { ticketFields: { list: async () => ok([field("severity")]) } });

      // One character more than a label may have.
      const typed = "a".repeat(201);
      const sheet = page.getByRole("dialog", { name: "Field properties" });
      const label = sheet.getByRole("textbox", { name: /^Field label/ });
      await userEvent.click(button("Edit Severity"));
      await userEvent.fill(label, typed);
      await userEvent.click(sheet.getByRole("button", { name: "Done" }));
      await expect.element(sheet).not.toBeInTheDocument();

      const marked = button(`Edit ${typed}`);
      await expect.element(marked).toMatchTextContent("Enter an English label of 1 to 200 characters.");
      await userEvent.click(marked);
      await expect.element(label).toHaveValue(typed);
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);
