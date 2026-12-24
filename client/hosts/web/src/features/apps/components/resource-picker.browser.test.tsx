import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import type { Choice } from "./RelationList.tsx";
import { ResourcePicker } from "./ResourcePicker.tsx";

afterEach(cleanup);

const catalog = Array.from({ length: 12 }, (_, index) => ({
  id: "id-" + index,
  displayName: (index === 11 ? "Special " : "Group ") + index,
  code: "code-" + index,
}));

const content = {
  operation: "groups.list",
  title: "Add groups",
  description: "Choose groups",
  selectedLabel: "Selected groups",
  searchLabel: "Search groups",
  empty: "No groups found",
};

function open(selected: Choice[] = []) {
  const list = vi.fn(async (input: { page: number; pageSize: number; search?: string }) => {
    const matches = catalog.filter(
      (item) => !input.search || item.displayName.includes(input.search) || item.code.includes(input.search),
    );

    const start = (input.page - 1) * input.pageSize;

    return {
      ok: true,
      value: {
        success: true,
        data: matches.slice(start, start + input.pageSize),
        meta: {
          pagination: {
            offset: {
              currentPage: input.page,
              pageSize: input.pageSize,
              totalItems: matches.length,
              totalPages: Math.max(1, Math.ceil(matches.length / input.pageSize)),
            },
          },
        },
      },
    };
  });

  const sdk = { groups: { list }, roles: { list } } as never;
  const onDone = vi.fn();
  const onOpenChange = vi.fn();

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk}>
          <ResourcePicker content={content} selected={selected} open onOpenChange={onOpenChange} onDone={onDone} />
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return { onDone, onOpenChange, list };
}

test("selection survives searching and paging, and a new search returns to page 1", async () => {
  const { onDone } = open();

  await userEvent.click(page.getByRole("checkbox", { name: /Group 0/ }));
  await userEvent.click(page.getByRole("button", { name: "Go to next page" }));
  await expect.element(page.getByText("Page 2 of 2")).toBeVisible();
  await userEvent.click(page.getByRole("checkbox", { name: /Special 11/ }));
  await expect.element(page.getByText("2 selected")).toBeVisible();

  await userEvent.fill(page.getByRole("textbox", { name: "Search groups" }), "Group 1");
  await expect.element(page.getByText("Page 1 of 1")).toBeVisible();
  await expect.element(page.getByText("2 selected")).toBeVisible();

  await userEvent.click(page.getByRole("button", { name: "Done" }));

  expect(onDone).toHaveBeenCalledWith([
    expect.objectContaining({ id: "id-0" }),
    expect.objectContaining({ id: "id-11" }),
  ]);
});

test("Cancel discards the draft", async () => {
  const { onDone, onOpenChange } = open([{ id: "id-1", displayName: "Group 1", code: "code-1" }]);

  await userEvent.click(page.getByRole("checkbox", { name: /Group 2/ }));
  await expect.element(page.getByText("2 selected")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Cancel" }));

  expect(onDone).not.toHaveBeenCalled();
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
