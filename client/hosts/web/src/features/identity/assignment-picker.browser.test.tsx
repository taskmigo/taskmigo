import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope, useDialogs } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AssignmentPicker, type Choice } from "./AssignmentPicker.tsx";

afterEach(cleanup);

const catalog = Array.from({ length: 12 }, (_, index) => ({
  id: "id-" + index,
  displayName: (index === 11 ? "Special " : "Group ") + index,
  code: "code-" + index,
  // Group 3 already contains Group 2, which contains Group 1.
  children: index === 3 ? [{ id: "id-2", children: [{ id: "id-1" }] }] : [],
}));

function Opener({
  selected,
  excludeId,
  onPicked,
}: {
  selected: readonly Choice[];
  excludeId: string | undefined;
  onPicked: (choices: Choice[] | undefined) => void;
}) {
  const { open } = useDialogs();
  const pick = async () => onPicked(await open(AssignmentPicker, { kind: "groups", selected, excludeId }));

  return (
    <button type="button" onClick={() => void pick()}>
      Pick
    </button>
  );
}

async function open(selected: Choice[] = [], excludeId?: string) {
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
  const picked = vi.fn();

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk}>
          <DialogScope>
            <Opener selected={selected} excludeId={excludeId} onPicked={picked} />
          </DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  await userEvent.click(page.getByRole("button", { name: "Pick" }));

  return { picked, list };
}

test("selection survives searching and paging, and a new search returns to page 1", async () => {
  const { picked } = await open();

  await userEvent.click(page.getByRole("checkbox", { name: /Group 0/ }));
  await userEvent.click(page.getByRole("button", { name: "Go to next page" }));
  await expect.element(page.getByText("Page 2 of 2")).toBeVisible();
  await userEvent.click(page.getByRole("checkbox", { name: /Special 11/ }));
  await expect.element(page.getByText("2 selected")).toBeVisible();

  await userEvent.fill(page.getByRole("textbox", { name: "Search groups" }), "Group 1");
  await expect.element(page.getByText("Page 1 of 1")).toBeVisible();
  await expect.element(page.getByText("2 selected")).toBeVisible();

  await userEvent.click(page.getByRole("button", { name: "Done" }));

  expect(picked).toHaveBeenCalledWith([
    expect.objectContaining({ id: "id-0" }),
    expect.objectContaining({ id: "id-11" }),
  ]);
});

test("Cancel discards the draft", async () => {
  const { picked } = await open([{ id: "id-1", displayName: "Group 1", code: "code-1" }]);

  await userEvent.click(page.getByRole("checkbox", { name: /Group 2/ }));
  await expect.element(page.getByText("2 selected")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Cancel" }));

  expect(picked.mock.calls).toEqual([[undefined]]);
});

test(
  "a Group cannot be put inside itself or a Group it is already in",
  { meta: { requirement: ["GROUP-UI-0002"] } },
  async () => {
    await open([], "id-1");

    await expect.element(page.getByRole("checkbox", { name: /Group 0/ })).toBeEnabled();
    await expect.element(page.getByRole("checkbox", { name: /Group 1/ })).toBeDisabled();
    await expect.element(page.getByRole("checkbox", { name: /Group 3/ })).toBeDisabled();
  },
);
