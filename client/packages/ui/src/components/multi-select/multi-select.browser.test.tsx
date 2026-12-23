import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Label } from "../../entries/label";
import { MultiSelect } from "./MultiSelect";

afterEach(cleanup);

const options = [
  { value: "web", label: "Web application" },
  { value: "mobile", label: "Mobile application" },
  { value: "api", label: "Public API" },
];

function renderField(defaultValue: string[] = []) {
  const { container } = render(
    <form>
      <Label htmlFor="components">Components</Label>
      <MultiSelect id="components" name="components" options={options} defaultValue={defaultValue} />
    </form>,
  );

  const form = container.querySelector("form");
  if (!form) {
    throw new Error("Expected a form");
  }

  return { container, submitted: () => new FormData(form).getAll("components") };
}

test("the keyboard filters, selects and removes options, and the form submits one entry per option", async () => {
  const { submitted } = renderField(["api"]);
  const input = page.getByLabelText("Components");
  await input.click();
  await userEvent.keyboard("mob{ArrowDown}{Enter}{Escape}{Escape}");
  await expect.element(page.getByRole("button", { name: "Remove Mobile application" })).toBeVisible();
  expect(submitted()).toEqual(["api", "mobile"]);

  await input.click();
  await userEvent.keyboard("{Backspace}");
  await expect.element(page.getByRole("button", { name: "Remove Mobile application" })).not.toBeInTheDocument();
  expect(submitted()).toEqual(["api"]);
});

test("a chip's own button removes its option", async () => {
  const { submitted } = renderField(["web", "api"]);
  await page.getByRole("button", { name: "Remove Web application" }).click();
  expect(submitted()).toEqual(["api"]);
});

test.each(["light", "dark"])("closed and open fields pass WCAG checks in %s theme", async (theme) => {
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
});
