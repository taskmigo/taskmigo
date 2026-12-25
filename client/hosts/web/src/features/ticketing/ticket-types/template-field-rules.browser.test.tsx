import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TemplateFieldRules } from "./TemplateFieldRules.tsx";
import { draftFromRegistry } from "./ticket-template-management-model.ts";

afterEach(cleanup);

function Rules() {
  const [field, setField] = useState(
    draftFromRegistry({
      id: "field-1",
      key: "estimate",
      labels: { en: "Estimate" },
      dataType: "NUMBER",
      status: "ACTIVE",
      publishedOptions: [],
    }),
  );

  return <TemplateFieldRules field={field} published={[]} disabled={false} onChange={setField} />;
}

test(
  "a limit with too many digits is explained until it is shortened",
  { meta: { requirement: ["TICKET-FIELD-BR-0002"], issue: ["taskmigo/taskmigo#680"] } },
  async () => {
    render(
      <IntlTestProvider>
        <DialogScope>
          <Rules />
        </DialogScope>
      </IntlTestProvider>,
    );

    const maximum = page.getByRole("textbox", { name: "Maximum" });

    await userEvent.fill(maximum, "12345678901234567890");

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("A limit has too many digits to be saved exactly. Use up to 15 digits.");

    await expect.element(maximum).toHaveValue("12345678901234567890");

    await userEvent.fill(maximum, "123456789012345");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);
