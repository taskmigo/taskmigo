import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Label } from "../label";
import { MultiSelect } from "./MultiSelect";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const options = [
  { value: "web", label: "Web application" },
  { value: "mobile", label: "Mobile application" },
  { value: "api", label: "Public API" },
];

function Field({ initial, onChange }: { initial: string[]; onChange: (value: string[]) => void }) {
  const [value, setValue] = useState(initial);

  return (
    <>
      <Label htmlFor="components">Components</Label>
      <MultiSelect
        id="components"
        options={options}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    </>
  );
}

function renderField(initial: string[] = []) {
  const onChange = vi.fn<(value: string[]) => void>();
  const { container } = render(<Field initial={initial} onChange={onChange} />);

  return { container, onChange };
}

test(
  "the keyboard filters, selects and removes options, and each change reports the selected values",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const { onChange } = renderField(["api"]);
    const input = page.getByLabelText("Components");
    await input.click();
    await userEvent.keyboard("mob{ArrowDown}{Enter}{Escape}{Escape}");
    await expect.element(page.getByRole("button", { name: "Remove Mobile application" })).toBeVisible();
    expect(onChange).toHaveBeenLastCalledWith(["api", "mobile"]);

    await input.click();
    await userEvent.keyboard("{Backspace}");

    await expect
      .element(page.getByRole("button", { name: "Remove Mobile application", exact: false }))
      .not.toBeInTheDocument();

    expect(onChange).toHaveBeenLastCalledWith(["api"]);
  },
);

test("a chip's own button removes its option", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const { onChange } = renderField(["web", "api"]);
  await page.getByRole("button", { name: "Remove Web application" }).click();
  expect(onChange).toHaveBeenLastCalledWith(["api"]);
});

test.each(["light", "dark"])(
  "closed and open fields pass WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    const runOnly = { type: "tag" as const, values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] };
    try {
      const { container } = renderField(["web"]);
      const closed = await axe.run(container, { runOnly });
      expect(closed.violations.map(({ id }) => id)).toEqual([]);

      await page.getByLabelText("Components").click();
      await expect.element(page.getByRole("option", { name: "Public API" })).toBeVisible();
      const open = await axe.run(page.getByRole("listbox").element(), { runOnly });
      expect(open.violations.map(({ id }) => id)).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);
