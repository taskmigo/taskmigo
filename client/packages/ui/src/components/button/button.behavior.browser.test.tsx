import type { SubmitEvent } from "react";

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Button } from "./index";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

test("forwards native props and submits the form exactly once", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const submit = vi.fn((event: SubmitEvent<HTMLFormElement>) => event.preventDefault());
  const click = vi.fn();

  const { container } = render(
    <form id="example-form" onSubmit={submit}>
      <Button id="save" name="operation" value="save" type="submit" onClick={click} data-testid="save">
        Save
      </Button>
    </form>,
  );

  const save = page.getByRole("button", { name: "Save" });
  const element = container.querySelector("button");

  expect(element?.id).toBe("save");
  expect(element?.name).toBe("operation");
  expect(element?.value).toBe("save");
  expect(element?.form?.id).toBe("example-form");
  await save.click();
  expect(click).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledTimes(1);
});

test(
  "pending state prevents activation and allows retry after failure",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const click = vi.fn();

    const { rerender } = render(
      <Button disabled onClick={click}>
        Saving
      </Button>,
    );

    await expect.element(page.getByRole("button", { name: "Saving" })).toBeDisabled();
    await userEvent.tab();
    await userEvent.keyboard("{Enter} ");
    expect(click).not.toHaveBeenCalled();
    rerender(<Button onClick={click}>Retry</Button>);
    await page.getByRole("button", { name: "Retry" }).click();
    expect(click).toHaveBeenCalledTimes(1);
  },
);

test("a click outside the visible button does not activate it", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const click = vi.fn();

  render(
    <div style={{ display: "inline-flex", padding: 16 }} data-testid="outside">
      <Button onClick={click}>Save</Button>
    </div>,
  );

  await page.getByTestId("outside").click({ position: { x: 4, y: 4 } });
  expect(click).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Save" }).click();
  expect(click).toHaveBeenCalledTimes(1);
});
