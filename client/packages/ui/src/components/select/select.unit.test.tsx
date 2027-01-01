// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Select, SelectItem, SelectTrigger, SelectValue } from "./index";
import { SelectContent } from "./SelectContent";
import { Features } from "../../../../../test/tags";

afterEach(cleanup);

function renderOpen(alignItemWithTrigger?: boolean): (value: "true" | "false") => boolean {
  render(
    <Select open value="a">
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={alignItemWithTrigger}>
        <SelectItem value="a">Alpha</SelectItem>
      </SelectContent>
    </Select>,
  );

  screen.getByRole("listbox");

  return (value) => document.querySelector(`[data-align-trigger="${value}"]`) !== null;
}

test("opens below the trigger instead of overlaying it by default", { tags: [Features.UiKit] }, () => {
  const isAligned = renderOpen();

  expect(isAligned("false")).toBe(true);
  expect(isAligned("true")).toBe(false);
});

test("lets a caller opt back into aligning the selected item with the trigger", { tags: [Features.UiKit] }, () => {
  const isAligned = renderOpen(true);

  expect(isAligned("true")).toBe(true);
});
