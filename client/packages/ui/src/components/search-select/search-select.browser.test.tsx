import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Label } from "../label";
import { SearchSelect } from "./SearchSelect";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const options = [
  { value: "hcm", label: "Ho Chi Minh City", hint: "Saigon" },
  { value: "tokyo", label: "Tokyo", hint: "" },
  { value: "berlin", label: "Berlin", hint: "" },
];

const changed = vi.fn<(value: string) => void>();

function Field({ notice, cities = options }: { notice?: string; cities?: typeof options }) {
  const [value, setValue] = useState("tokyo");

  return (
    <>
      <Label htmlFor="city">City</Label>
      <SearchSelect
        id="city"
        value={value}
        options={cities}
        matches={({ label, hint }, search) => (label + hint).toLowerCase().includes(search.toLowerCase())}
        searchLabel="Search cities"
        notice={notice}
        onValueChange={(next) => {
          changed(next);
          setValue(next);
        }}
      >
        {options.find((option) => option.value === value)?.label}
      </SearchSelect>
    </>
  );
}

function open(notice?: string, cities = options) {
  return render(<Field cities={cities} {...(notice !== undefined && { notice })} />);
}

const field = page.getByRole("combobox", { name: "City" });

test(
  "the keyboard searches beyond the label and chooses one option",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0057:kpXzH1u2"] } },
  async () => {
    open();
    await field.click();
    await expect.element(page.getByRole("option", { name: "Tokyo" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("saig");
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
    await userEvent.keyboard("{Enter}");

    await expect.element(field).toHaveTextContent("Ho Chi Minh City");
    expect(changed.mock.calls).toEqual([["hcm"]]);
  },
);

test(
  "leaving, or choosing the same option again, changes nothing",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0057:kpXzH1u2"] } },
  async () => {
    open();
    await field.click();
    await userEvent.keyboard("ber{Escape}");
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();

    await field.click();
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(3);
    await page.getByRole("option", { name: "Tokyo" }).click();

    await expect.element(field).toHaveTextContent("Tokyo");
    expect(changed).not.toHaveBeenCalled();
  },
);

test(
  "Enter after typing on the closed field chooses the first match",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0059:lpPjEEpl"] } },
  async () => {
    open();
    (field.element() as HTMLElement).focus();
    await userEvent.keyboard("ber{Enter}");

    await expect.element(field).toHaveTextContent("Berlin");
    expect(changed.mock.calls).toEqual([["berlin"]]);
  },
);

test(
  "Enter while the options load keeps the search, and works once they are there",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0059:lpPjEEpl"] } },
  async () => {
    const { rerender } = open("Loading cities…", []);
    await field.click();
    await userEvent.keyboard("ber{Enter}");
    await expect.element(page.getByText("Loading cities…")).toBeVisible();

    rerender(<Field />);
    await expect.element(page.getByRole("option", { name: "Berlin" })).toHaveAttribute("data-highlighted");
    await userEvent.keyboard("{Enter}");

    await expect.element(field).toHaveTextContent("Berlin");
  },
);

test(
  "a long list that loads late opens at the choice",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0060:K7memGfC"] } },
  async () => {
    const many = [
      ...Array.from({ length: 60 }, (_, index) => ({ value: `${index}`, label: `Place ${index}`, hint: "" })),
      ...options,
    ];

    const { rerender } = open("Loading cities…", []);
    await field.click();
    rerender(<Field cities={many} />);

    await expect.element(page.getByRole("option", { name: "Tokyo" })).toBeInViewport();
  },
);

test(
  "typing on the closed field starts the search and chooses nothing by itself",
  {
    tags: [Features.General, Features.UiKit, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0057:kpXzH1u2", "WORKSPACE-TC-0058:UVwfqBN0"] },
  },
  async () => {
    open();
    (field.element() as HTMLElement).focus();
    await userEvent.keyboard("ber");

    await expect.element(page.getByRole("combobox", { name: "Search cities" })).toHaveValue("ber");
    await expect.poll(() => page.getByRole("option").all()).toHaveLength(1);
    expect(changed).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    expect(changed).not.toHaveBeenCalled();
  },
);

test(
  "a notice replaces the options, and a search without a match says so",
  { tags: [Features.General, Features.UiKit, Browsers.Fine] },
  async () => {
    const { rerender } = open("Loading cities…");
    await field.click();
    await expect.element(page.getByText("Loading cities…")).toBeVisible();
    await expect.element(page.getByRole("option", { name: "Tokyo", exact: false })).not.toBeInTheDocument();

    rerender(<Field />);
    await userEvent.keyboard("zzz");
    await expect.element(page.getByText("No matching options.")).toBeVisible();
  },
);

test.each(["light", "dark"])(
  "closed and open fields pass WCAG checks in %s theme",
  { tags: [Features.General, Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    const runOnly = { type: "tag" as const, values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] };
    try {
      const { container } = open();
      const closed = await axe.run(container, { runOnly });
      expect(closed.violations.map(({ id }) => id)).toEqual([]);

      await field.click();
      await expect.element(page.getByRole("option", { name: "Berlin" })).toBeVisible();
      const opened = await axe.run(page.getByRole("dialog").element(), { runOnly });
      expect(opened.violations.map(({ id }) => id)).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);
